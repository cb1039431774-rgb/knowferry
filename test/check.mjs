// Windows 24.x. Never pass a real sync directory. No cloud client or extra dependency required.
import {fork} from 'node:child_process'
import {mkdtempSync,mkdirSync,readdirSync,readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {once} from 'node:events'
import {setTimeout as sleep} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

export async function profile(root,share,tool=''){
  const home=mkdtempSync(join(root,'okb-'))
  const task=fork(fileURLToPath(new URL('profile.mjs',import.meta.url)),[],{
    windowsHide:true,execArgv:[],env:{...process.env,USERPROFILE:home,OKB_FIXTURE:home,OKB_SHARE:share,OKB_TOOL:tool}})
  const [{url}]=await Promise.race([once(task,'message'),once(task,'exit').then(()=>{throw Error('profile exited')})])
  const {origin,hash}=new URL(url)
  const query=async(action='state',body,expect=200)=>{
    const response=await fetch(origin+'/api/'+action,{method:body?'POST':'GET',headers:{
      'x-window':hash.slice(1),'x-studio':'local','content-type':'application/json',origin},body:JSON.stringify(body)})
    const data=await response.json()
    assert.equal(response.status,expect,data.error??'unexpected status')
    return data
  }
  const stop=async()=>{
    try{if((await query()).enabled)await query('rollback',{})}finally{task.disconnect()}
  }
  return {url,query,stop,home}
}
export async function until(read,ok,ms=85000){
  for(const end=Date.now()+ms;Date.now()<end;){
    const result=await read()
    if(ok(result))return result
    if(result.error)throw Error(result.error)
    await sleep(500)
  }
  throw Error('Timeout waiting for automatic application')
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const dir=mkdtempSync(join(tmpdir(),'okb-check-')),share=join(dir,'同步 folder')
  mkdirSync(share)
  const a=await profile(dir,share),b=await profile(dir,share)
  try{
    assert.equal((await a.query()).installed,false)
    assert.equal((await fetch(new URL('/api/state',a.url))).status,403)
    await a.query('setup',{path:a.home,mode:'create'},409)
    const one=await a.query('setup',{path:share,mode:'create'})
    assert(one.running&&one.startup)
    const {code}=await a.query('pair',{})
    await b.query('setup',{path:share,mode:'create'},409)
    await b.query('setup',{path:share,mode:'join',code:code.replace(/^./,code[0]==='a'?'b':'a')},409)
    assert.equal((await b.query()).installed,false)
    const two=await b.query('setup',{path:share,mode:'join',code})
    assert(two.running&&two.startup)
    const content='A fictional diary about an island.'
    await a.query('save',{kind:'memory',id:'diary',content,previous:null})
    await a.query('verify',{})
    await until(b.query,x=>x.items.some(i=>i.content===content))
    await until(a.query,x=>x.devices.length===2&&x.proof.includes('回执'))
    for(const file of readdirSync(join(share,'OpenKnowledge-Beta'))){
      const data=readFileSync(join(share,'OpenKnowledge-Beta',file))
      assert(!data.includes(content)&&!data.includes(code))
    }
    await b.query('pause',{})
    await b.query('save',{kind:'memory',id:'diary',content:'Local branch',previous:content})
    await a.query('save',{kind:'memory',id:'diary',content:'Other branch',previous:content})
    await b.query('resume',{})
    const conflict=(await until(b.query,x=>x.conflicts.length)).conflicts[0]
    assert.equal(conflict.versions.length,2)
    const {key,heads}=conflict
    await b.query('resolve',{key,heads,id:conflict.versions.find(v=>v.value.content==='Other branch').id})
    assert.equal((await b.query()).conflicts.length,0)
    assert((await b.query()).items.some(x=>x.content==='Other branch'))
    assert((await b.query('skill',{})).skill)
    const rolled=await b.query('rollback',{})
    assert(!rolled.enabled&&!rolled.startup&&!rolled.skill&&!rolled.running)
    assert(existsSync(join(b.home,'AppData/Local/OpenKnowledge-Beta/data/library.json')))
    console.log('PASS: isolated Windows installs, pairing, automatic exchange, conflict choice, skill and rollback. One computer only.')
  }finally{await Promise.all([a.stop(),b.stop()])}
}

import {spawn} from 'node:child_process'
import {renameSync,unlinkSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {setTimeout as sleep} from 'node:timers/promises'
import {paths,context,runningMode,json} from './engine/profile.mjs'
import {stat,need,fresh} from './engine/safe.mjs'
import {operate,cycle,noteFailure,running} from './engine/service.mjs'

async function work(p){
  if(!runningMode(p))return
  const nonce=randomUUID()
  const owner=await operate(p,()=>{
    if(running(p)||!runningMode(p))return false
    if(stat(p.lease))renameSync(p.lease,p.lease+'.stale-'+randomUUID())
    fresh(p.lease,Buffer.from(JSON.stringify({pid:process.pid,nonce})))
    return true
  })
  if(!owner)return
  try{
    let c
    while(runningMode(p)&&json(p.lease)?.nonce===nonce){
      try{
        c??=context(p)
        await operate(p,()=>{
          if(!runningMode(p))return
          try{cycle(c)}catch(e){noteFailure(c,e)}
        })
      }catch(e){noteFailure(p,e)}
      for(let i=0;i<60&&runningMode(p);i++)await sleep(250)
    }
  }finally{if(json(p.lease)?.nonce===nonce)unlinkSync(p.lease)}
}
export async function start(p){
  if(!runningMode(p)||running(p))return
  const worker=spawn(process.execPath,[p.launcher,'run'],{cwd:p.base,detached:true,
    windowsHide:true,stdio:'ignore',env:{SystemRoot:process.env.SystemRoot,windir:process.env.SystemRoot,
      USERPROFILE:p.home,TEMP:process.env.TEMP,TMP:process.env.TMP}})
  worker.unref()
  for(let i=0;i<80&&!running(p);i++)await sleep(125)
  need(running(p),'后台未能启动。请保留资料，点击“恢复同步”。')
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const p=paths()
  need(p.launcher===fileURLToPath(import.meta.url))
  if(process.argv[2]==='watch')await start(p)
  if(process.argv[2]==='run')await work(p)
}

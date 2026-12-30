import {join} from 'node:path'
import {randomBytes} from 'node:crypto'
import {isDeepStrictEqual as equal} from 'node:util'
import {setTimeout as sleep} from 'node:timers/promises'
import {sync,listConflicts} from './peer.mjs'
import {need,stat,read,keep,sha,directory} from './safe.mjs'
import {json,hasSkill,flags,runningMode} from './profile.mjs'
import {loginStatus} from './login.mjs'
import {alive,lock,tick,receipt,calls,update} from './catalog.mjs'
import {book,resolveTool,probe,digest,undo,existing,decision} from './portable.mjs'

const item=/^(agent|memory|skill)\/[a-z][a-z0-9-]{0,39}$/
const ping=/^ping\/([a-f0-9]{16})$/
const pong=/^pong\/([a-f0-9]{16})\/([a-f0-9]{16})$/
const privateData=/(?:password|passwd|bearer|api[_ -]?key|access[_ -]?token|private[_ -]?key|密钥|密码|令牌|凭据|sk-[\w-]{12}|gh[pousr]_|github_pat_|[a-z]:[\\/]|\\\\|\/(?:home|Users)\/|[\w.+-]+@[\w.-]+\.\w+|\d{11}|[A-Za-z0-9_-]{40,})/i
const time=()=>new Date().toISOString()
const hidden=c=>join(c.stateDir,'checks.json')
const record=c=>join(c.base,'last-call.json')
export function valid(key,v){
  if(!v || typeof v.content!=='string' || Object.keys(v).join()!=='content')return false
  if(item.test(key))return v.content.trim().length>0 && v.content.length<=4000 &&
    v.content.isWellFormed()&&!/[\u0000-\u0008\u000b-\u001f]/.test(v.content)&&!privateData.test(v.content)
  return (ping.test(key)||pong.test(key))&&/^[a-f0-9]{32}$/.test(v.content)
}
function data(c){
  const values=json(c.library), tests=json(hidden(c),{})
  need(values && Object.keys(values).every(k=>item.test(k)&&valid(k,values[k])) &&
    Object.keys(tests).every(k=>(ping.test(k)||pong.test(k))&&valid(k,tests[k])),
    '本机资料格式异常，已停止写入。请保留原件及备份。')
  return new Map(Object.entries({...values,...tests}))
}
function store(c,k,v,prior){
  need(valid(k,v),'请检查编号和正文。请勿填写账号、凭据或本机路径。')
  const lib=item.test(k), path=lib?c.library:hidden(c)
  const current=json(path,{})
  need(equal(current[k],prior),'资料刚刚有变化，请刷新后再操作。')
  if(equal(current[k],v))return
  if(lib){
    const backup=read(path)
    keep(join(c.stateDir,'backups',sha(backup)+'.json'),backup)
  }
  current[k]=v
  need(Object.keys(current).length<=600,'本版单库最多 600 条，请保留现有资料。')
  update(path,current)
  need(equal(json(path)[k],v),'本机写入后未能核对，已保留历史。')
}
export function saveItem(c,{kind,id,content,previous}){
  const k=kind+'/'+id
  need(item.test(k),'请使用小写字母开头的编号。')
  store(c,k,{content},previous===null?undefined:{content:previous})
}
export function requestProof(c){
  const k='ping/'+c.device
  store(c,k,{content:randomBytes(16).toString('hex')},data(c).get(k))
}
function respond(c,local){
  for(const [key,v] of local){
    const from=ping.exec(key)?.[1]
    if(!from||from===c.device)continue
    const reply='pong/'+from+'/'+c.device
    if(!equal(local.get(reply),v)){
      store(c,reply,v,local.get(reply))
      local.set(reply,v)
    }
  }
}
function proof(c){
  const test=json(hidden(c),{}), request=test['ping/'+c.device]?.content
  if(!request)return '尚未发起本机核对。'
  const ack=Object.keys(test).filter(k=>pong.test(k)&&k.split('/')[1]===c.device&&
    k.split('/')[2]!==c.device&&test[k].content===request)
  return ack.length?'已收到配对端读回回执 · '+ack.map(k=>k.split('/')[2]).join('、')+
    '。仍需现场确认是不同电脑。':'等待另一端应用核对记录并自动回传。'
}
function inventory(c){
  const out=tick(c)
  const remote=calls(c).filter(x=>x.fromHere&&!x.local&&x.action==='restored').map(x=>x.device)
  return {...out,remote}
}
export function cycle(c,choice){
  c.check()
  const local=data(c)
  respond(c,local)
  let before
  if(choice){
    const {key,heads,id}=choice
    const match=listConflicts(c).find(x=>x.key===key&&equal(heads,x.heads))
    const selected=match?.versions.find(x=>x.id===id)
    need(item.test(key)&&selected&&local.has(key),'冲突版本已变化，请重新查看。')
    before=local.get(key)
    need(match.versions.some(x=>equal(x.value,before)),'本机有新改动，请等待重新核对。')
    local.set(key,selected.value)
  }
  const result=sync({...c,local,validate:valid,resolve:choice,apply(k,v){
    store(c,k,v,local.get(k))
    return true
  }})
  if(choice&&result.resolved)store(c,choice.key,local.get(choice.key),before)
  const {report,remote}=inventory(c)
  // A confirmed local folder copy is not a remote acknowledgement. Record the exact
  // revision checked so subsequent offline edits cannot inherit an older result.
  const revisions=!result.offline&&!result.blocked?Object.entries(json(c.library)).map(([k,v])=>digest([k,v])):[]
  const beat={...result,at:time(),remote,issues:report.issues,revisions}
  if(result.offline)beat.issues.push('同步目录不可用，未确认投递。')
  update(c.beat,beat)
  need(!choice||result.resolved,'已出现新版本，未采用本次选择。请刷新冲突列表。')
  return beat
}
export function noteFailure(c,e){
  update(c.beat,{at:time(),error:message(e)})
}
export function message(e){
  return !e.code&&/[\u4e00-\u9fa5]/.test(e.message)?e.message:
    '本机检查未完成。请检查目录可用性、文件权限、配对及可用磁盘空间。'
}
export function restore(c,chooseFile){
  c.check()
  const r=book.get('7zr')
  need(decision(r)==='automatic','本系统不适用该工具版本。')
  let {available}=inventory(c)
  if(!existing(c,r).files&&!available.has(digest(r))){
    const path=chooseFile()
    need(path,'已取消选择。请从官方取得 7zr 26.06，或等待配对电脑提供该版本。')
    const file=r.files[0],b=read(path,128*1024*1024)
    need(b.length===file.bytes&&sha(b)===file.sha256,'文件与已核准的 7zr 26.06 不符，未导入。')
    c.check()
    keep(join(c.base,'sources',r.id,r.version,r.entry),b)
    available=inventory(c).available
  }
  const {used,created}=resolveTool(c,r.id,available)
  let checks
  try{checks=probe(c,r,used).checks}catch(e){undo(created);throw e}
  const action=used.at(-1).action
  const file=receipt(c,r,action,action==='restored'?available.get(digest(r)):null,checks)
  update(record(c),{at:time(),action,file})
}
export async function operate(p,fn){
  directory(p.base,true)
  for(let i=0;i<60;i++){
    const result=lock(p.operation,()=>({value:fn()}))
    if(result)return result.value
    await sleep(125)
  }
  throw Error('另一个本机操作还在进行，请稍后再试。')
}
export function running(p){
  const lease=json(p.lease)
  return !!lease&&alive(lease.pid)
}
const reasons={authorization:'需本人授权或登录，仅记录插件版本',review:'待审核 · 无匹配安装配方',
  available:'待安装 · 已收到配对端的已审核供给',incompatible:'版本不兼容，请检查运行环境',
  changed:'版本指纹有差异，待核对',purchase:'需确认许可',login:'需登录'}
function catalogView(c,report,items,tasks){
  const labels=new Map(json(join(c.base,'pending-local.json'),[]).map(x=>[x.id,x.name]))
  const label=id=>labels.get(id)||id
  for(const row of report?.items??[]){
    const local=row.devices.some(d=>d.id===c.device)
    const kind=row.kind==='plugin'?'plugin':'tool'
    items.push({kind,id:label(row.id),version:row.version,status:local?
      (row.devices.length>1?'两端均有记录':'本机清单已登记'):'仅见对端清单'})
  }
  for(const [key,list] of Object.entries(report?.prompts??{})){
    for(const k of list){
      const [,id,v]=k.split('/')
      tasks.push({id:label(id)+' · '+v,reason:reasons[key],action:key==='available'?'restore':undefined})
    }
  }
  const r=book.get('7zr')
  let ready=false
  try{ready=!!existing(c,r).files}catch{tasks.push({id:'7zr',reason:'本机内容已修改，已停止恢复'})}
  if(!ready&&!tasks.some(x=>x.id.startsWith('7zr')))tasks.unshift({id:'7zr · '+r.version,
    reason:'待安装 · 可选择官方下载的文件或等待配对端提供',action:'restore'})
  const last=json(record(c))
  return (ready?'已检测到核准副本。':'当前未核实本机副本。')+(last?
    '上次'+(last.action==='restored'?'从配对端恢复':'复用本机文件')+'并核验成功 · '+new Date(last.at).toLocaleString('zh-CN'):'尚无调用回执。')
}
export function state(c){
  const mode=flags(c),beat=json(c.beat,{}),report=json(join(c.central,'catalog.json'))
  const conflicts=stat(join(c.stateDir,'peer-index.bin'))?listConflicts(c).filter(x=>item.test(x.key)):[]
  const issues=[...(beat.issues??[])],items=[],tasks=[]
  const active=running(c)
  if(beat.conflicts>conflicts.length)issues.push('有核对数据分支，请检查是否有重复设备配置。')
  if(runningMode(c)&&(!active||!beat.at||Date.now()-Date.parse(beat.at)>60000))issues.push('后台尚未启动或心跳超时，请检查登录项并恢复同步。')
  if(beat.blocked)issues.push('有资料被拦截或尚未完整到达，已保留历史。')
  for(const [k,v] of data(c)){
    if(!item.test(k))continue
    const [kind,id]=k.split('/')
    items.push({kind,id,content:v.content,version:sha(v.content).slice(0,8),
      status:conflicts.some(x=>x.key===k)?'保留多个版本':mode.paused?'本机保留 · 已暂停':
        beat.revisions?.includes(digest([k,v]))?'本地同步目录已核对':'待核对'})
  }
  let tool=catalogView(c,report,items,tasks)
  if(beat.remote?.length)tool+=' 已收到对端恢复核验回执 · '+beat.remote.join('、')
  return {installed:true,...mode,running:active,startup:loginStatus(c.launcher),path:c.path,
    at:beat.at??null,error:beat.error??'',issues,items,tasks,tool,skill:hasSkill(c),proof:proof(c),
    sent:beat.sent??0,received:beat.received??0,applied:beat.applied??0,blocked:beat.blocked??0,
    devices:report?.devices??[],conflicts}
}

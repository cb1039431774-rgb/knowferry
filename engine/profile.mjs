import {join,dirname,relative,resolve,isAbsolute,sep,parse} from 'node:path'
import {homedir} from 'node:os'
import {mkdirSync,renameSync,readdirSync} from 'node:fs'
import {randomBytes,randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {directory,stat,need,read,sha,fresh,verifyTree} from './safe.mjs'
import {keysFor,win} from './windows.mjs'
import {open,seal} from './wire.mjs'
import {enable,disable,loginStatus} from './login.mjs'
import {update} from './catalog.mjs'

export const source=dirname(dirname(fileURLToPath(import.meta.url)))
export const files=['Start.cmd','panel.mjs','worker.mjs','skill/SKILL.md','web/app.css','web/app.mjs','web/index.html',
  'engine/catalog.mjs','engine/discover.mjs','engine/login.mjs','engine/peer.mjs','engine/portable.mjs',
  'engine/profile.mjs','engine/recipes.json','engine/safe.mjs','engine/service.mjs','engine/windows.mjs','engine/wire.mjs']
export const name='OpenKnowledge-Beta'
const inside=(p,t)=>{
  const r=relative(p,t)
  return !isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+sep)
}
export function paths(){
  const home=homedir(), base=join(home,'AppData','Local',name), app=join(base,'app')
  return {home,base,app,launcher:join(app,'worker.mjs'),flags:join(base,'mode.json'),config:join(base,'profile.json'),
    secret:join(base,'device.dpapi'),skill:join(home,'.agents','skills','open-knowledge-beta'),
    stateDir:join(base,'data'),central:join(base,'catalog'),active:join(base,'active'),
    lease:join(base,'worker.json'),operation:join(base,'operation.lock'),beat:join(base,'heartbeat.json')}
}
export const json=(p,d=null)=>stat(p)?JSON.parse(read(p,16*1024*1024)):d
export const flags=p=>json(p.flags,{enabled:false,paused:true})
export const runningMode=p=>{const f=flags(p);return f.enabled&&!f.paused}
export const skillFile=p=>join(p.skill,'SKILL.md')
export const skillBytes=p=>read(join(p.app,'skill','SKILL.md'))
export function hasSkill(p){
  try{
    const marker=json(join(p.base,'skill-owned.json'))
    return !!marker&&!!stat(skillFile(p))&&marker.sha256===sha(read(skillFile(p)))&&read(skillFile(p)).equals(skillBytes(p))
  }catch{return false}
}
export function installSkill(p){
  if(hasSkill(p))return
  need(!stat(p.skill),'已有同名 Skill，未覆盖。请先核对本机内容。')
  directory(dirname(p.skill),true)
  mkdirSync(p.skill)
  const bytes=skillBytes(p)
  fresh(skillFile(p),bytes)
  update(join(p.base,'skill-owned.json'),{sha256:sha(bytes)})
}
export function rollback(p){
  update(p.flags,{enabled:false,paused:true})
  disable(p.launcher)
  if(stat(p.active))renameSync(directory(p.active),join(p.base,'disabled-tools-'+randomUUID()))
  if(stat(p.skill)&&stat(join(p.base,'skill-owned.json'))){
    need(hasSkill(p)&&readdirSync(directory(p.skill)).length===1,'已停用。Skill 有本地修改，已保留原件，请手动核对。')
    renameSync(p.skill,join(p.base,'disabled-skill-'+randomUUID()))
    renameSync(join(p.base,'skill-owned.json'),join(p.base,'disabled-skill-'+randomUUID()+'.json'))
  }
}
export function validateFolder(path,p){
  need(typeof path==='string'&&/^[a-z]:[\\/]/i.test(path)&&path.length<=175&&
    path.slice(3).split(/[\\/]/).every(x=>!/[<>:"|?*\u0000-\u001f]|[. ]$/.test(x)),
    '请选择有效的本地文件夹，暂不支持网络路径、路径别名或过长的目录。')
  const root=resolve(path)
  need(root!==parse(root).root&&stat(root)?.isDirectory(),'请选择已有的本地同步文件夹，不能直接选盘符。')
  directory(root)
  const container=join(root,name)
  need(!root.toLowerCase().endsWith('\\'+name.toLowerCase()),'请选 Beta 子目录的上一级。')
  for(const local of [p.base,join(p.home,'.codex'),join(p.home,'.agents'),source]){
    need(!inside(root,local)&&!inside(local,root),'请选单独的同步文件夹，与程序、本机资料和 Codex 目录分开。')
  }
  return {root,container}
}
function validateMarker(container,keys,id){
  try{
    const marker=open(read(join(container,'space.bin'),4096),keys.reader)
    need(marker.format==='open-knowledge/1'&&typeof marker.id==='string'&&(!id||id===marker.id))
    return marker.id
  }catch{throw Error('空间校验失败。请核对配对码、目录及 space.bin 是否已完整同步。')}
}
function copyProgram(p){
  const manifest=new Map(files.map(f=>[f,read(join(source,f))]))
  if(!stat(p.app)){
    const dir=join(p.base,'install-'+randomUUID())
    for(const [file,bytes] of manifest)fresh(join(dir,file),bytes)
    verifyTree(dir,manifest)
    renameSync(dir,p.app)
  }
  verifyTree(p.app,manifest)
}
export function setup(p,{path,mode,code},checkLogin){
  need(!stat(p.config)&&['create','join'].includes(mode),'本机已配置，请回到面板刷新。')
  const {root,container}=validateFolder(path,p)
  const init=mode==='create'
  const seed=init?randomBytes(32):Buffer.from(String(code??'').trim(),'base64url')
  need(seed.length===32&&(init||seed.toString('base64url')===code.trim()),'请输入首台电脑显示的完整配对码。')
  const keys=keysFor(seed)
  need(!init||!stat(container),'已有 Beta 子目录。请加入已有空间，或选择其他空目录。')
  const id=init?randomUUID():validateMarker(container,keys)
  need(!stat(p.secret)&&!stat(p.stateDir),'发现未完成的旧安装，请保留现场，勿重新初始化。')
  checkLogin()
  const wrapped=win('protect',seed)
  need(win('recover',wrapped).equals(seed),'Windows 用户保护回读失败。')
  copyProgram(p)
  directory(join(p.home,'AppData','Roaming','Microsoft','Windows','Start Menu','Programs','Startup'),true)
  need(!loginStatus(p.launcher),'发现未完成的登录项，请保留现场。')
  enable(p.launcher)
  try{
    fresh(p.secret,wrapped)
    if(init){
      mkdirSync(container)
      fresh(join(container,'space.bin'),seal({format:'open-knowledge/1',id},keys))
      validateMarker(container,keys,id)
    }
    const initial=init?{'agent/atlas':{content:'我叫 Atlas，是虚构的旅行笔记整理助手。我按日期整理地点与观察。'}}:{}
    fresh(join(p.stateDir,'library.json'),Buffer.from(JSON.stringify(initial,null,2)))
    fresh(p.config,Buffer.from(JSON.stringify({path:root,id,device:randomBytes(8).toString('hex')})))
    update(p.flags,{enabled:true,paused:false})
  }catch(e){
    disable(p.launcher)
    if(!stat(p.config)){
      for(const part of [p.secret,p.stateDir])if(stat(part))renameSync(part,part+'.prior-'+randomUUID())
    }
    throw e
  }finally{seed.fill(0)}
}
export function context(p){
  const config=json(p.config)
  need(config&&/^[a-f0-9]{16}$/.test(config.device),'本机登记损坏，请保留备份。')
  const bytes=read(p.secret,8192), seed=win('recover',bytes)
  const keys=keysFor(seed)
  seed.fill(0)
  const cloudDir=join(config.path,name)
  return {...p,...config,cloudDir,share:cloudDir,keys,library:join(p.stateDir,'library.json'),
    seal:payload=>seal(payload,keys),open:raw=>open(raw,keys.reader),
    check(){
      need(read(p.secret).equals(bytes)&&JSON.stringify(json(p.config))===JSON.stringify(config),'本机登记变化，请重新打开。')
      validateFolder(config.path,p)
      validateMarker(cloudDir,keys,config.id)
    }}
}
export function resume(p,checkLogin){
  checkLogin()
  if(!loginStatus(p.launcher))enable(p.launcher)
  update(p.flags,{enabled:true,paused:false})
}

// Only the Beta per-user shortcut. Worker lifetime is owned by the caller.
import {homedir} from 'node:os'
import {join,resolve,relative,isAbsolute,sep} from 'node:path'
import {renameSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {read,stat,directory,fresh,sha,need} from './safe.mjs'

const conflict='Beta 登录入口或登记已改动，保留现场，未覆盖。'
const cap=131072
function paths(launcher){
  const home=homedir(), root=join(home,'AppData','Local','OpenKnowledge-Beta')
  need(process.platform==='win32' && typeof launcher==='string' &&
    launcher===resolve(launcher) && /^[A-Za-z]:\\/.test(launcher) &&
    !/[":%\r\n]/.test(launcher.slice(2)) && launcher.endsWith('.mjs'),conflict)
  const rel=relative(root,launcher)
  need(!isAbsolute(rel) && !rel.startsWith('..'+sep),conflict)
  const startup=join(home,'AppData','Roaming','Microsoft','Windows','Start Menu','Programs','Startup')
  directory(root)
  directory(startup)
  return {root,startup,launcher,link:join(startup,'OpenKnowledge-Beta.lnk')}
}

// Generate a link off the Startup path. The only file installed in Startup is
// an exclusive byte-for-byte copy of the verified link. No shell interpolation.
function shortcut(p){
  const file=join(p.root,'login-'+randomUUID()+'.lnk')
  need(!stat(file),conflict)
  const command=[
    "$ErrorActionPreference='Stop'",
    "$shell=New-Object -ComObject WScript.Shell",
    "if (Test-Path -LiteralPath $env:OKB_TMP) {exit 2}",
    "$l=$shell.CreateShortcut($env:OKB_TMP)",
    "$l.TargetPath=$env:OKB_NODE",
    "$l.Arguments=$env:OKB_ARGS",
    "$l.WorkingDirectory=$env:OKB_ROOT",
    "$l.Description='KnowFerry Beta 1'",
    "$l.WindowStyle=7",
    "$l.Save()",
    "$v=$shell.CreateShortcut($env:OKB_TMP)",
    "if ($v.TargetPath -ne $env:OKB_NODE -or $v.Arguments -cne $env:OKB_ARGS -or $v.WorkingDirectory -ne $env:OKB_ROOT -or $v.WindowStyle -ne 7) {exit 3}"
  ].join('; ')
  const system=process.env.SystemRoot
  const r=spawnSync(join(system,'System32','WindowsPowerShell','v1.0','powershell.exe'),
    ['-NoProfile','-NonInteractive','-Command',command],{
      cwd:p.root,windowsHide:true,timeout:15000,stdio:'ignore',
      env:{SystemRoot:system,windir:system,OKB_START:p.startup,OKB_ROOT:p.root,
        OKB_NODE:process.execPath,OKB_TMP:file,OKB_ARGS:'"'+p.launcher+'" watch'}
    })
  need(r.status===0,'Beta 未能生成并核验本用户的登录入口。')
  const bytes=read(file,cap)
  need(bytes.length>0,conflict)
  return bytes
}

function receipt(p,bytes){
  const id=sha(bytes)
  return {path:join(p.root,'login-'+id+'.json'),
    body:Buffer.from(JSON.stringify({version:1,id,launcher:p.launcher,node:process.execPath}))}
}
function verify(p,bytes,current=true){
  const {path,body}=receipt(p,bytes)
  need(stat(path),conflict)
  const data=read(path,8192)
  if(current)need(data.equals(body),conflict)
  else{
    // A runtime upgrade must not make it impossible to retire an old link.
    const saved=JSON.parse(data)
    need(saved.version===1 && saved.launcher===p.launcher && saved.id===sha(bytes),conflict)
  }
  need(read(p.link,cap).equals(bytes),conflict)
  return true
}
export function loginStatus(launcher){
  try{
    const p=paths(launcher)
    return !!stat(p.link) && !!stat(launcher)?.isFile() && verify(p,read(p.link,cap))
  }catch{return false}
}
export function enable(launcher){
  const p=paths(launcher)
  need(read(launcher,8*1024*1024).length>0,conflict)
  if(stat(p.link))return verify(p,read(p.link,cap))
  const bytes=shortcut(p),{path,body}=receipt(p,bytes)
  if(!stat(path))fresh(path,body)
  need(read(path,8192).equals(body) && !stat(p.link),conflict)
  fresh(p.link,bytes)
  return verify(p,bytes)
}
export function disable(launcher){
  const p=paths(launcher)
  if(!stat(p.link))return true
  const bytes=read(p.link,cap)
  const backup=join(p.root,'disabled-login-'+randomUUID()+'.lnk')
  need(!stat(backup),conflict)
  verify(p,bytes,false)
  renameSync(p.link,backup)
  need(read(backup,cap).equals(bytes) && !stat(p.link),conflict)
  return true
}

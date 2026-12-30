import {spawnSync} from 'node:child_process'
import {join,relative} from 'node:path'
import {homedir} from 'node:os'
import {need} from './safe.mjs'
import {createPrivateKey,createPublicKey,hkdfSync} from 'node:crypto'

// Fixed commands only. Neither secrets nor selected paths are put on the command line.
const commands={
  protect:"Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd()); [Console]::Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect($b,$null,'CurrentUser')))",
  recover:"Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd()); [Console]::Write([Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Unprotect($b,$null,'CurrentUser')))",
  startup:"[Console]::Write([Environment]::GetFolderPath('Startup'))",
  folder:"Add-Type -AssemblyName System.Windows.Forms; $f=New-Object Windows.Forms.FolderBrowserDialog; $f.Description='选择本机同步目录 / Select a local sync folder'; if($f.ShowDialog() -eq 'OK'){[Console]::Write($f.SelectedPath)}",
  file:"Add-Type -AssemblyName System.Windows.Forms; $f=New-Object Windows.Forms.OpenFileDialog; $f.Title='选择官方 7zr 26.06 文件'; $f.Filter='7zr.exe|7zr.exe|EXE|*.exe'; if($f.ShowDialog() -eq 'OK'){[Console]::Write($f.FileName)}"
}
export function win(op,input=Buffer.alloc(0)){
  need(Object.hasOwn(commands,op))
  const ps=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const run=spawnSync(ps,['-NoLogo','-NoProfile','-NonInteractive','-STA','-Command',
    "$ErrorActionPreference='Stop'; [Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); "+commands[op]],
    {windowsHide:true,input:input.toString('base64'),timeout:['file','folder'].includes(op)?180000:15000})
  need(run.status===0,'无法使用 Windows 本机功能。请检查当前登录用户、PowerShell 或对话框超时。')
  const out=run.stdout.toString('utf8').trim()
  if(!['protect','recover'].includes(op))return out
  const bytes=Buffer.from(out,'base64')
  need(bytes.length>0 && bytes.toString('base64')===out)
  return bytes
}
export function checkStartup(){
  const expected=join(homedir(),'AppData','Roaming','Microsoft','Windows','Start Menu','Programs','Startup')
  need(!relative(expected,win('startup')),'登录目录已重定向，未创建自启项。')
}
// V2 key derivation with a separate application domain and no embedded production trust anchor.
export function keysFor(seed){
  need(Buffer.isBuffer(seed)&&seed.length===32)
  const derive=purpose=>Buffer.from(hkdfSync('sha256',seed,Buffer.from('OpenKnowledge Beta 1'),Buffer.from(purpose),32))
  const pkcs=Buffer.concat([Buffer.from('302e020100300506032b657004220420','hex'),derive('peer signing')])
  const priv=createPrivateKey({key:pkcs,format:'der',type:'pkcs8'})
  const pub=createPublicKey(priv).export({format:'der',type:'spki'})
  return {signing:pkcs.toString('base64'),reader:{publicKey:pub.toString('base64'),secret:derive('events').toString('base64')}}
}

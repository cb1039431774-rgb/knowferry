import {lstatSync, mkdirSync, realpathSync, readFileSync, writeFileSync, readdirSync} from 'node:fs'
import {resolve, dirname, join, relative} from 'node:path'
import {createHash} from 'node:crypto'


export const sha = b => createHash('sha256').update(b).digest('hex')
export const stat = p => lstatSync(p, {throwIfNoEntry:false})

export function need(ok,why='路径或内容异常，保留现场'){if(!ok)throw Error(why)}
export function directory(p,create=false) {
  need(p===resolve(p) && !p.startsWith('\\\\'))
  if(dirname(p)!==p) directory(dirname(p),create)
  if(create && !stat(p)) mkdirSync(p,{mode:0o700})
  need(stat(p)?.isDirectory() && !relative(p,realpathSync.native(p)))
  return p
}
export function read(p,max=9*1024*1024){
  directory(dirname(p))
  const s=stat(p)
  need(s?.isFile() && s.nlink===1 && s.size<=max)
  const b=readFileSync(p)
  need(b.length===s.size)
  return b
}
export function fresh(p,b) {
  directory(dirname(p),true)
  writeFileSync(p,b,{flag:'wx',mode:0o600,flush:true})
}
export function keep(p,b){
  if(!stat(p))fresh(p,b)
  need(read(p,Math.max(b.length,1)).equals(b),'同名文件不符，未覆盖')
}
export function nameOK(path) {
  return typeof path==='string' && path.length<235 && path.split('/').every(n=>
    /^[a-zA-Z0-9_.@+-]+$/.test(n) && !n.endsWith('.') && !/^(?:com\d|lpt\d|nul|aux|con|prn)(?:\.|$)/i.test(n))
}
// Exact tree checks include unexpected files and empty folders, not only the CLI.
export function verifyTree(root,files,extra=new Set()){
  directory(root)
  let total=0
  const folders=new Set()
  for(const k of files.keys()) {
    need(nameOK(k))
    for(let i=k.indexOf('/');i>0;i=k.indexOf('/',i+1))folders.add(k.slice(0,i))
  }
  function walk(p,prefix){
    for(const e of readdirSync(p,{withFileTypes:true})){
      const k=prefix+e.name, full=join(p,e.name)
      if(extra.has(k))continue
      if(e.isDirectory()){
        need(folders.has(k))
        walk(directory(full),k+'/')
      }else{
        const b=files.get(k)
        need(e.isFile() && b && stat(full)?.nlink===1 && stat(full)?.size===b.length && readFileSync(full).equals(b),'运行目录有改动，已停止调用')
        total++
      }
    }
  }
  walk(root,'')
  need(total===files.size,'组件不完整，请保留现场')
}

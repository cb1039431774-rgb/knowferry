// Only observe the directory layout, not plugin code, credentials, CLI arguments or settings.
import {join} from 'node:path'
import {homedir} from 'node:os'
import {readdirSync} from 'node:fs'
import {directory,stat,sha,need} from './safe.mjs'

const numeric = v => /^\d{1,5}(?:\.\d{1,6}){0,3}$/.test(v)
const hex = text => sha(text).slice(0,16)
export function safeRow(x){
  return x && Object.keys(x).sort().join(',')==='id,kind,stamp,version' &&
    Object.values(x).every(v=>typeof v==='string') &&
    (x.kind==='runtime' && x.id==='node' ||
      ['plugin','tool'].includes(x.kind) && /^unknown-[a-f0-9]{16}$/.test(x.id)) &&
    (numeric(x.version)||x.version==='unknown') && /^[a-f0-9]{16}$/.test(x.stamp)
}
export function discover(){
  const home=homedir(), rows=new Map(), pending=[]
  function list(p){
    if(!stat(p))return []
    const entries=readdirSync(directory(p),{withFileTypes:true})
    need(entries.length<=4096,'目录过大，本轮清单未更新')
    return entries
  }
  function add(kind,name,v,signal){
    const id=kind==='runtime'?'node':'unknown-'+hex(kind+'/'+name.toLowerCase())
    const version=numeric(v)?v:'unknown'
    const stamp=hex(JSON.stringify([id,version,signal]))
    const key=kind+'/'+id+'/'+version
    if(!rows.has(key)&&kind!=='runtime'&&/^[\p{L}\p{N}_.@ -]{1,75}$/u.test(name))
      pending.push({id,name})
    rows.set(key,{kind,id,version,stamp})
    need(rows.size<=1800,'组件数量过多，清单未更新')
  }
  add('runtime','node',process.versions.node,process.arch)
  const plugins=join(home,'.codex','plugins','cache')
  for(const source of list(plugins).filter(x=>x.isDirectory())){
    const market=join(plugins,source.name)
    for(const plugin of list(market).filter(x=>x.isDirectory())){
      const folder=join(market,plugin.name)
      for(const version of list(folder).filter(x=>x.isDirectory())){
        const dir=directory(join(folder,version.name))
        const file=join(dir,'.codex-plugin','plugin.json')
        if(!stat(file)?.isFile())continue
        directory(join(dir,'.codex-plugin'))
        add('plugin',plugin.name+'@'+source.name,version.name,stat(file).size)
      }
    }
  }
  for(const folder of [join(home,'bin'),join(home,'.local','bin')]){
    for(const exe of list(folder).filter(x=>x.isFile() && /\.exe$/i.test(x.name))){
      const s=stat(join(folder,exe.name))
      if(s?.isFile() && s.nlink===1)add('tool',exe.name,'unknown',[s.size,Math.trunc(s.mtimeMs)])
    }
  }
  return {items:[...rows.values()],pending}
}

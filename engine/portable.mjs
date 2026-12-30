import {join,dirname} from 'node:path'
import {mkdirSync,renameSync,readdirSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {directory,stat,read,sha,need,nameOK,verifyTree,fresh} from './safe.mjs'
import recipes from './recipes.json' with {type:'json'}

const identifier=/^[a-z0-9][a-z0-9_.-]{0,62}$/
const hash=/^[0-9a-f]{64}$/
const banned=/(^|\/)(?:\.env|\.npmrc|config\.toml|credentials?|secrets?|tokens?|auth|cookies?|history|\.git)(\.|\/|$)|\.(pem|key|pfx|db|sqlite)$/i
const blockSize=4*1024*1024
export const digest=v=>sha(JSON.stringify(v))
export function registry(list){
  const map=new Map()
  for(const r of list){
    need(identifier.test(r.id) && nameOK(r.id) && !map.has(r.id) && /^\d{1,5}(\.\d{1,6}){0,3}$/.test(r.version))
    need(['tool','runtime','plugin','mcp'].includes(r.kind) && r.license && r.source.startsWith('https://'))
    need(r.files.length>0 && r.files.length<=1024 && r.files.some(f=>f.name===r.entry))
    const names=new Set()
    for(const f of r.files){
      need(nameOK(f.name) && !banned.test(f.name) && !names.has(f.name.toLowerCase()) && hash.test(f.sha256))
      need(Number.isSafeInteger(f.bytes) && f.bytes>0 && f.bytes<=128*1024*1024)
      names.add(f.name.toLowerCase())
    }
    need(r.roots.every(n=>nameOK(n) && !n.includes('/')))
    need(r.needs.every(n=>identifier.test(n)) && Array.isArray(r.architectures))
    map.set(r.id,r)
  }
  for(const r of map.values())order(map,r.id)
  return map
}
export function order(book,id,trail=[],found=new Set()){
  const r=book.get(id)
  need(r && !trail.includes(id),'没有已核准的配方或依赖有环')
  if(!found.has(id)){
    for(const dep of r.needs)order(book,dep,[...trail,id],found)
    found.add(id)
  }
  return [...found].map(k=>book.get(k))
}
export const book=registry(recipes)
export function decision(r){
  if(!r || r.reviewer!=='portable-v1' || !r.authorized)return 'authorization'
  if(['login','purchase','authorization','incompatible'].includes(r.mode))return r.mode
  if(r.mode!=='portable')return 'review'
  if(r.platform!==process.platform || !r.architectures.includes(process.arch))return 'incompatible'
  return 'automatic'
}
const dest=(ctx,r)=>join(ctx.active,'installed',r.id,r.version+'-'+digest(r).slice(0,16))
function check(b,f){
  need(b.length===f.bytes && sha(b)===f.sha256,'组件不匹配，原件已保留')
  return b
}
function validate(root,r,strict){
  const files=new Map()
  for(const f of r.files)files.set(f.name,check(read(join(root,f.name),f.bytes),f))
  if(strict)verifyTree(root,files)
  return files
}
// Never include unlisted source files. Only use a self-contained directory as an executable root.
export function existing(ctx,r){
  const installed=dest(ctx,r)
  const sources=[join(ctx.base,'sources',r.id,r.version),...r.roots.map(n=>n==='bin'?join(ctx.home,'bin'):join(ctx.programs,n))]
  let changed=false
  if(stat(installed)){
    const files=validate(installed,r,true)
    return {path:installed,files,origin:'installed'}
  }
  for(const p of sources){
    if(!stat(join(p,r.entry)))continue
    try{
      const files=validate(p,r,false)
      let isolated=false
      try{verifyTree(p,files);isolated=true}catch{}
      return {path:p,files,origin:'source',isolated}
    }catch{changed=true}
  }
  return {changed}
}
export function rowOf(r){return {kind:r.kind,id:r.id,version:r.version,stamp:digest(r).slice(0,16)}}
export function parts(r){
  return r.files.flatMap((f,i)=>Array.from({length:Math.ceil(f.bytes/blockSize)},(_,n)=>({f,i,n,key:digest(r)+'-'+i+'-'+n+'.stpart'})))
}
function decodePart(ctx,r,part,raw){
  const x=ctx.open(raw)
  need(x.tag==='tool-part/22' && x.recipe===digest(r) && x.i===part.i && x.n===part.n && typeof x.data==='string')
  const b=Buffer.from(x.data,'base64')
  need(b.toString('base64')===x.data && b.length===Math.min(blockSize,part.f.bytes-part.n*blockSize))
  return b
}
export function offer(ctx,r,present){
  need(decision(r)==='automatic' && present.origin==='source')
  for(const part of parts(r)){
    const p=join(ctx.share,part.key),b=check(present.files.get(part.f.name),part.f)
    const slice=b.subarray(part.n*blockSize,(part.n+1)*blockSize)
    if(!stat(p)){
      const raw=ctx.seal({tag:'tool-part/22',recipe:digest(r),i:part.i,n:part.n,data:slice.toString('base64')})
      try{fresh(p,raw)}catch(e){if(e.code!=='EEXIST')throw e}
    }
    need(decodePart(ctx,r,part,read(p)).equals(slice),'同步目录中有不符的组件，未覆盖')
  }
}
function fetch(ctx,r){
  const chunks=r.files.map(()=>[])
  for(const part of parts(r)){
    const path=join(ctx.share,part.key)
    need(stat(path),'组件还在同步，未安装')
    chunks[part.i].push(decodePart(ctx,r,part,read(path)))
  }
  return new Map(r.files.map((f,i)=>[f.name,check(Buffer.concat(chunks[i]),f)]))
}
export function resolveTool(ctx,id,offers,map=book){
  const chain=order(map,id),ready=[],used=[]
  for(const r of chain){
    const policy=decision(r)
    need(policy==='automatic','不能自动恢复，需处理 '+policy)
    const source=existing(ctx,r)
    if(source.changed)throw Error('检测到未核准的新版本，请保留并登记')
    const remote=!source.files
    if(remote)need(offers.has(digest(r)),'未收到对应的有效供给记录')
    ready.push({r,source,remote,files:remote?fetch(ctx,r):source.files})
  }
  const created=[]
  try{
    for(const {r,source,remote,files} of ready){
      let root=source.path,action='reused'
      if(remote || (source.origin==='source' && !source.isolated)){
        const end=dest(ctx,r),p=join(directory(dirname(end),true),'new-'+randomUUID())
        mkdirSync(p)
        for(const [name,b] of files)fresh(join(p,name),b)
        verifyTree(p,files)
        need(!stat(end));renameSync(p,end)
        created.push(end)
        root=end;action=remote?'restored':'local-copy'
      }
      verifyTree(root,files)
      used.push({id:r.id,version:r.version,action,entry:join(root,r.entry)})
    }
    return {used,created}
  }catch(e){undo(created);throw e}
}
export function undo(created){
  for(const p of [...created].reverse())if(stat(p))renameSync(directory(p),join(dirname(p),'rollback-'+randomUUID()))
}
export const sample=Buffer.from('Studio Tools 2.2 | portable acceptance | 2026\n')
export function probe(ctx,r,used){
  need(decision(r)==='automatic' && r.probe?.length>0 && used.at(-1).id===r.id)
  const cwd=join(directory(join(ctx.base,'checks'),true),randomUUID())
  mkdirSync(cwd)
  fresh(join(cwd,'sample.txt'),sample)
  const env={SystemRoot:process.env.SystemRoot,windir:process.env.SystemRoot,TEMP:cwd,TMP:cwd,
    PATH:[join(process.env.SystemRoot,'System32'),...used.slice(0,-1).map(x=>dirname(x.entry))].join(';')}
  const file=used.at(-1).entry,checks=[]
  for(const step of r.probe){
    check(read(file,128*1024*1024),r.files.find(f=>f.name===r.entry))
    const proc=spawnSync(file,step.args,{env,cwd,windowsHide:true,timeout:30000,maxBuffer:1024*1024,shell:false})
    need(proc.status===0 && (step.expect==='$sample'?proc.stdout.equals(sample):proc.stdout.toString().includes(step.expect)),'固定调用或结果核验失败')
    checks.push({exit:0,stdout:sha(proc.stdout)})
  }
  need(read(join(cwd,'sample.txt')).equals(sample))
  fresh(join(cwd,'proof.json'),Buffer.from(JSON.stringify({checks,entry:r.id,version:r.version,source:sha(sample)},null,2)))
  return {cwd,checks}
}

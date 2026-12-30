import {join,dirname} from 'node:path'
import {renameSync,readdirSync,unlinkSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {sha,stat,directory,need,read,keep,fresh} from './safe.mjs'
import {discover,safeRow} from './discover.mjs'
import {digest,decision,book,existing,rowOf,offer,sample} from './portable.mjs'
import {isDeepStrictEqual as equal} from 'node:util'

const name=/^[a-f0-9]{64}\.stinv22$/
const device=/^[a-f0-9]{16}$/
const hash=/^[a-f0-9]{64}$/
const about=(v,keys)=>v && Object.keys(v).sort().join(',')===keys
const data=x=>Buffer.from(JSON.stringify(x,null,2)+'\n')
export function update(p,x){
  const b=data(x),prior=stat(p)?read(p,16*1024*1024):null
  if(prior?.equals(b))return false
  if(!prior)fresh(p,b)
  else{
    const tmp=join(dirname(p),randomUUID()+'.tmp')
    fresh(tmp,b)
    need(read(p,16*1024*1024).equals(prior),'本机状态变化，未覆盖')
    renameSync(tmp,p)
  }
  return true
}
export function alive(n){
  need(Number.isSafeInteger(n)&&n>0)
  try{process.kill(n,0);return true}catch(e){return e.code!=='ESRCH'}
}
export function lock(path,fn){
  const token=data({pid:process.pid,nonce:randomUUID()})
  if(stat(path)){
    const prior=read(path,4096)
    if(alive(JSON.parse(prior).pid))return null
    need(read(path).equals(prior))
    renameSync(path,path+'.stale-'+randomUUID())
  }
  try{fresh(path,token)}catch(e){if(e.code==='EEXIST')return null;throw e}
  try{return fn()}finally{if(read(path).equals(token))unlinkSync(path)}
}
export function eligible(row){
  return safeRow(row) || (book.has(row?.id) && equal(row,rowOf(book.get(row.id))))
}
const rowKey=r=>[r.kind,r.id,r.version].join('/')
function validEvent(r){
  need(about(r,'at,device,items,offers,parent,seq,tag') && r.tag==='inventory/22' && device.test(r.device) && typeof r.device==='string')
  need(Number.isSafeInteger(r.seq) && r.seq>0 && (r.seq===1?r.parent===null:typeof r.parent==='string'&&hash.test(r.parent)))
  need(typeof r.at==='string' && new Date(r.at).toISOString()===r.at)
  need(Array.isArray(r.items) && r.items.length && r.items.length<=2000 && r.items.every(eligible))
  need(new Set(r.items.map(rowKey)).size===r.items.length)
  need(Array.isArray(r.offers) && r.offers.length<=book.size && r.offers.every(h=>[...book.values()].some(
    recipe=>decision(recipe)==='automatic' && digest(recipe)===h && r.items.some(x=>equal(x,rowOf(recipe))))))
  return r
}
function history(ctx){
  const local=directory(join(ctx.central,'history'),true),events=new Map(),issues=[]
  const list=new Set([...readdirSync(local),...readdirSync(directory(ctx.share))].filter(f=>name.test(f)))
  for(const file of list){
    const store=join(local,file),remote=join(ctx.share,file)
    try{
      const raw=read(stat(store)?store:remote,1048576),key=sha(raw)
      need(file===key+'.stinv22')
      const r=validEvent(ctx.open(raw))
      if(!stat(store))keep(store,raw)
      if(!stat(remote)&&r.device===ctx.device)keep(remote,raw)
      if(stat(remote)&&!read(remote,1048576).equals(raw))issues.push('同步副本不匹配')
      events.set(key,{...r,key})
    }catch{issues.push('有无效或未完整同步的记录')}
  }
  const heads=new Map(),groups=Map.groupBy([...events.values()],e=>e.device)
  for(const [id,group] of groups){
    const sorted=group.sort((a,b)=>a.seq-b.seq)
    if(!sorted.every((e,i)=>e.seq===i+1 && e.parent===(sorted[i-1]?.key??null))){
      need(id!==ctx.device,'本机目录历史存在缺口或分支，保留双方，暂停写入')
      issues.push('对端目录存在历史缺口或分支，待同步完成或人工核对')
    }else heads.set(id,sorted.at(-1))
  }
  return {heads,issues}
}
export function diff(rows,other,offers){
  const found=new Map(rows.map(r=>[rowKey(r),r.stamp])),result={login:[],purchase:[],authorization:[],incompatible:[],review:[],available:[],changed:[]}
  for(const x of other){
    const k=rowKey(x)
    if(found.has(k)){
      if(x.devices?.some(d=>d.stamp!==found.get(k)))result.changed.push(k)
      continue
    }
    const r=book.get(x.id)
    let reason='review'
    if(r && rowKey(rowOf(r))===k && (x.stamp===rowOf(r).stamp || x.devices?.some(d=>d.stamp===rowOf(r).stamp))){
      const mode=decision(r)
      reason=mode==='automatic'?(offers.has(digest(r))?'available':'review'):mode
    }else if(['codex'].includes(x.id))reason='login'
    
    else if(['mcp','plugin'].includes(x.kind))reason='authorization'
    else if(x.kind==='runtime' && rows.some(y=>y.id===x.id && y.version!==x.version))reason='incompatible'


    result[reason].push(k)
  }
  return result
}
export function tick(ctx,scan=discover){
  const {heads,issues}=history(ctx)
  const {items,pending}=scan()
  const offers=[]
  need(items.every(safeRow))
  for(const r of book.values()){
    if(decision(r)!=='automatic')continue
    try{
      const current=existing(ctx,r)
      if(current.changed){issues.push(r.id+' 有不同版本或不完整，请重新核对');continue}
      if(!current.files)continue
      items.push(rowOf(r))
      if(current.origin==='source'){offer(ctx,r,current);offers.push(digest(r))}
    }catch{issues.push(r.id+' 版本或材料异常，未替换')}
  }
  const rows=[...new Map(items.map(x=>[rowKey(x),x])).values()].sort((a,b)=>rowKey(a).localeCompare(rowKey(b),'en'))
  const last=heads.get(ctx.device)
  const changed=!equal(last?.items,rows)||!equal(last?.offers,offers)
  if(changed){
    const r=validEvent({tag:'inventory/22',device:ctx.device,seq:(last?.seq??0)+1,parent:last?.key??null,
      at:new Date().toISOString(),items:rows,offers})
    const raw=ctx.seal(r),key=sha(raw),file=key+'.stinv22'
    keep(join(ctx.central,'history',file),raw)
    keep(join(ctx.share,file),raw)
    need(equal(ctx.open(read(join(ctx.share,file))),r))
    heads.set(ctx.device,{...r,key})
  }
  const all=new Map(),available=new Map(),devices=[]
  for(const [id,e] of [...heads].sort(([a],[b])=>a.localeCompare(b))){
    const local=id===ctx.device
    devices.push({local,id,seq:e.seq,at:e.at,rows:e.items.length,head:e.key})
    if(!local)for(const h of e.offers)available.set(h,e)
    for(const row of e.items){
      const k=rowKey(row)
      if(!all.has(k))all.set(k,{kind:row.kind,id:row.id,version:row.version,devices:[]})
      all.get(k).devices.push({id,stamp:row.stamp})
    }
  }
  const merged=[...all.values()].sort((a,b)=>rowKey(a).localeCompare(rowKey(b),'en'))
  const report={schema:'tools-catalog/22',devices,items:merged,prompts:diff(rows,merged,available),issues:[...new Set(issues)]}
  // The operations catalog is distinct from reviewed knowledge. Opaque labels stay on this PC.
  update(join(ctx.base,'pending-local.json'),pending)
  update(join(ctx.central,'catalog.json'),report)
  return {changed,report,available,head:heads.get(ctx.device)}
}
export function receipt(ctx,r,action,remote,checks){
  need(checks.length===r.probe.length && checks.every(x=>x.exit===0))
  const claim={tag:'call/22',device:ctx.device,recipe:digest(r),action,from:remote?.key??null,
    source:sha(sample),exits:checks.map(x=>x.exit),result:checks.at(-1).stdout}
  need(r.probe.at(-1).expect!=='$sample'||claim.source===claim.result)
  const file=digest(claim)+'.stcall22',target=join(ctx.share,file)
  if(!stat(target))fresh(target,ctx.seal(claim))
  need(equal(ctx.open(read(target)),claim))
  return file
}
export function calls(ctx){
  const success=[]
  for(const file of readdirSync(directory(ctx.share)).filter(f=>/^[0-9a-f]{64}\.stcall22$/.test(f))){
    try{
      const x=ctx.open(read(join(ctx.share,file),8192))
      need(about(x,'action,device,exits,from,recipe,result,source,tag') && x.tag==='call/22' && file===digest(x)+'.stcall22')
      const r=[...book.values()].find(r=>digest(r)===x.recipe)
      need(r && device.test(x.device) && typeof x.device==='string' && ['reused','local-copy','restored'].includes(x.action))
      need(x.source===sha(sample)&&x.exits.length===r.probe.length && x.exits.every(n=>n===0) && typeof x.result==='string' && hash.test(x.result))
      if(r.probe.at(-1).expect==='$sample')need(x.result===x.source)
      if(x.from!==null){
        need(typeof x.from==='string' && hash.test(x.from))
        const b=read(join(ctx.share,x.from+'.stinv22'))
        need(sha(b)===x.from)
        const e=validEvent(ctx.open(b))
        need(e.device!==x.device && e.offers.includes(x.recipe))
        x.fromHere=e.device===ctx.device
      }else need(x.action!=='restored')
      success.push({...x,local:x.device===ctx.device,id:r.id})
    }catch{/* Invalid claims never count as an acceptance. */}
  }
  return success
}

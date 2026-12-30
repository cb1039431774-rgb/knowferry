import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {lstatSync,readFileSync,realpathSync} from 'node:fs'
import {join,dirname,resolve} from 'node:path'
import {spawn} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import {win,checkStartup} from './engine/windows.mjs'
import {paths,setup,context,flags,runningMode,resume,rollback,installSkill} from './engine/profile.mjs'
import {message,noteFailure,state,cycle,requestProof,saveItem,restore,running,operate} from './engine/service.mjs'
import {stat,need,read} from './engine/safe.mjs'
import {loginStatus} from './engine/login.mjs'
import {update} from './engine/catalog.mjs'
import {start} from './worker.mjs'

const script=fileURLToPath(import.meta.url),root=dirname(script);

const guard=(test,message,status=503)=>{if(!test)throw Object.assign(Error(message),{visible:true,status})};
function site(){
  const web=join(root,'web');
  guard(realpathSync(web)===web&&lstatSync(web).isDirectory(),'界面目录异常。');
  return new Map([['/','index.html','text/html'],['/app.css','app.css','text/css'],['/app.mjs','app.mjs','text/javascript']].map(([url,file,type])=>{
    const p=join(web,file),s=lstatSync(p);
    guard(s.isFile()&&s.nlink===1&&s.size<400000,'管理台文件异常。');
    return [url,{type,bytes:readFileSync(p)}];
  }));
}
async function requestData(req){
  guard(req.headers['content-type']?.split(';')[0]==='application/json','只接受 JSON 请求。',415);
  let size=0;const parts=[];
  for await(const chunk of req){
    size+=chunk.length;guard(size<=49152,'提交超出大小限制。',413);parts.push(chunk);
  }
  try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts)))}
  catch{guard(false,'无法读取表单，请检查输入。',400)}
}
const actions=new Set(['choose','setup','pair','pause','resume','rollback','restore','save','resolve','verify','skill'])
export async function serve({checkLogin=checkStartup,pick=win}={}){
  const p=paths()
  let c,wrapped,last=Date.now()
  function load(){
    const bytes=read(p.secret,8192)
    if(!c||!wrapped.equals(bytes)){
      c=context(p)
      wrapped=bytes
    }
    return c
  }
  // Disabling startup must not require decrypting the key or parsing damaged notes.
  function snapshot(){
    try{
      if(stat(p.config))return state(load())
      if(!stat(p.secret)&&!stat(p.stateDir)&&!stat(p.flags)&&!loginStatus(p.launcher))return {installed:false}
    }catch{/* Read only lifecycle indicators below. Never reset a damaged library. */}
    let mode={enabled:null,paused:null},active=null
    try{mode=flags(p)}catch{}
    try{active=running(p)}catch{}
    return {installed:true,degraded:true,enabled:mode.enabled,paused:mode.paused,running:active,
      startup:loginStatus(p.launcher),at:null,path:'目录信息不可用',issues:[],
      error:'无法读取本机配对或资料。请保留本机目录和备份。可用“安全回退”停用后台及匹配的登录项。',
      items:[],tasks:[],devices:[],conflicts:[],proof:'无法读取核对记录。',tool:'无法读取工具记录。'}
  }
  async function change(action,input){
    const current=snapshot()
    if(current.degraded)need(action==='rollback','本机资料异常，仅允许安全回退。')
    if(action==='rollback')need(current.installed,'本机尚未安装。')
    if(action==='choose')return {path:pick('folder')}
    if(action==='pair'){
      need(stat(p.config),'请先完成安装。')
      return {code:win('recover',read(p.secret,8192)).toString('base64url')}
    }
    await operate(p,()=>{
      if(action==='setup')return setup(p,input,checkLogin)
      if(action==='rollback')return rollback(p)
      need(stat(p.config),'请先完成安装。')
      if(action==='resume')return resume(p,checkLogin)
      need(flags(p).enabled,'已回退，请先恢复同步。')
      if(action==='pause')return update(p.flags,{enabled:true,paused:true})
      if(action==='skill')return installSkill(p)
      const ctx=load()
      if(action==='save'){
        saveItem(ctx,input)
        return
      }
      need(runningMode(p),'当前已暂停，请先恢复同步。')
      if(action==='verify')return requestProof(ctx)
      if(action==='restore')return restore(ctx,()=>pick('file'))
      if(action==='resolve')return cycle(ctx,input)
    })
    if(['setup','resume'].includes(action))await start(p)
    if(['pause','rollback'].includes(action)){
      for(let i=0;i<80&&running(p);i++)await sleep(125)
      need(!running(p),'已停止收发，后台退出尚未确认。')
    }
    if(['save','verify','restore'].includes(action)&&runningMode(p)){
      await operate(p,()=>{if(runningMode(p))try{cycle(load())}catch(e){noteFailure(p,e)}})
    }
    return snapshot()
  }
  const key=randomBytes(32).toString('hex'),assets=site();
  const server=createServer({requestTimeout:16000,headersTimeout:10000},async(req,res)=>{
    const host='127.0.0.1:'+server.address().port,origin='http://'+host;
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    const json=(code,value)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value))};
    try{
      guard(req.headers.host===host&&(!req.headers.origin||req.headers.origin===origin),'来源不匹配。',403);
      if(req.method==='GET'&&assets.has(req.url)){
        const {type,bytes}=assets.get(req.url);
        res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});res.end(bytes);return;
      }
      guard(req.headers['x-window']===key,'当前窗口已失效，请重新打开知识库。',403);
      last=Date.now()
      if(req.method==='GET'&&req.url==='/api/state')return json(200,snapshot())
      const action=req.url.slice(5)
      guard(req.method==='POST'&&req.url.startsWith('/api/')&&actions.has(action),'没有此操作。',404)
      guard(req.headers.origin===origin&&req.headers['x-studio']==='local','请在本机面板中操作。',403)
      const body=await requestData(req)
      guard(body&&typeof body==='object'&&!Array.isArray(body),'请检查输入。',400)
      json(200,await change(action,body))
    }catch(e){
      json(e.visible?e.status:409,{error:e.visible?e.message:message(e)})
    }
  })
  server.maxHeadersCount=48
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)})
  const clock=setInterval(()=>{if(Date.now()-last>15*60*1000)server.close()},30000)
  server.on('close',()=>clearInterval(clock))
  return {server,url:'http://127.0.0.1:'+server.address().port+'/#'+key}
}
if(process.argv[1]&&resolve(process.argv[1])===script){
  const {url}=await serve()
  spawn(join(process.env.SystemRoot,'explorer.exe'),[url],{windowsHide:true,stdio:'ignore'}).unref()
}

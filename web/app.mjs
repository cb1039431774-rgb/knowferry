// Keep only the local window credential for reloads. Pairing codes never enter storage.
const $ = id => document.getElementById(id)
const all = s => [...document.querySelectorAll(s)]
const label = (id,t) => { $(id).textContent=t }
const show = (id,v) => { $(id).hidden=!v }
const stamp = t => t && Number.isFinite(Date.parse(t)) ? new Date(t).toLocaleString('zh-CN',{hour12:false}) : '暂无记录'
const pageKey = (()=>{
  const slot='open-knowledge.window',raw=location.hash.slice(1),valid=v=>/^[0-9a-f]{64}$/.test(v)
  if(raw)history.replaceState(null,'',location.pathname)
  try{
    if(valid(raw))sessionStorage.setItem(slot,raw)
    const key=raw||sessionStorage.getItem(slot)
    return valid(key)?key:''
  }catch{return valid(raw)?raw:''}
})()
function node(tag,text='',css=''){
  const e=document.createElement(tag)
  e.textContent=text
  e.className=css
  return e
}
function button(text,onClick,needsRunning=false){
  const b=node('button',text)
  b.type='button'
  b.onclick=onClick
  if(needsRunning)b.dataset.active='true'
  return b
}
function message(id,text=''){
  label(id,text)
  show(id,!!text)
}
const tabs=all('[data-tab]'),categories=all('[data-kind]')
const kinds=new Map(categories.map(b=>[b.dataset.kind,b.textContent]))
let data,online=false,loading=false,sending=false,epoch=0,hideCode
let tab='items',kind='agent',previous=null,lastView=''
const active=()=>data?.enabled&&!data.paused&&data.running
const stopped=()=>data?.enabled===false&&data.running===false&&data.startup===false
function controls(){
  const locked=sending||!online
  document.body.toggleAttribute('data-busy',sending)
  $('steps').disabled=locked
  $('refresh').disabled=sending||loading
  for(const b of all('#dashboard button, dialog button, #content')){
    b.disabled=locked
  }
  for(const b of all('[data-close]'))b.disabled=sending
  $('skill').disabled=locked||!data?.enabled||data.skill
  $('rollback').disabled=locked||!data?.enabled
  $('newEntry').disabled=locked||!data?.enabled
  for(const b of all('#verify,#restore,[data-active]'))b.disabled=locked||!active()
  if(data?.degraded){
    for(const b of all('#dashboard button'))b.disabled=true
    $('rollback').disabled=locked||stopped()
  }
  if(sending)label('status','本机处理中…')
  else label('status',online?'已连接本机':'本机未连接')
  $('status').dataset.ok=String(online&&!sending)
}
function mode(){
  const joining=$('join').checked
  show('joining',joining)
  $('code').disabled=!joining
  $('code').required=joining
  if(!joining)$('code').value=''
  label('install',joining?'安装并配对':'安装并新建知识库')
  label('pathHint',joining?
    '请选择另一台电脑使用的同一同步目录。等 OpenKnowledge-Beta 子目录同步到本机后，选择它的上一级。':
    '程序会在这里新建 OpenKnowledge-Beta 子目录。请使用你自己的同步空间。')
}
function edit(row){
  previous=row?.content??null
  $('kind').value=kind
  $('id').value=row?.id??''
  $('content').value=previous??''
  $('id').disabled=$('kind').disabled=!!row
  label('editTitle',(row?'编辑':'新增')+kinds.get(kind))
  message('editError')
  $('editor').showModal()
  $(row?'content':'id').focus()
}
function itemRow(row){
  const line=node('div','','row'),description=node('div')
  description.append(node('b',row.id))
  if(row.version)description.append(node('small',' · '+row.version))
  description.append(node('div'),node('span',row.status,'badge'))
  line.append(description)
  if(typeof row.content==='string'){
    const b=button('查看 / 编辑',()=>edit(row))
    b.dataset.item=row.id
    line.append(b)
  }
  return line
}
function taskRow(row){
  const line=node('div','','row'),description=node('div')
  description.append(node('b',row.id),node('p',row.reason))
  line.append(description)
  if(row.action==='restore')line.append(button('恢复并核验',restore,true))
  return line
}
function conflictRow(row){
  const article=node('article')
  article.append(node('h3',row.key))
  for(const version of row.versions){
    const section=node('div','','version')
    section.append(node('small','设备 '+version.deviceId+' · 版本 '+version.id.slice(0,12)),
      node('p',version.value.content),
      button('采用这个版本',()=>ask('采用这个版本',
        '将把所选内容作为《'+row.key+'》的合并结果同步到配对设备。请先核对正文。\n\n'+version.value.content,
        'resolve',{key:row.key,heads:row.heads,id:version.id}),true))
    article.append(section)
  }
  return article
}
function library(){
  const current=(b,on)=>on?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current')
  for(const b of tabs){
    const name=b.dataset.tab,count=data[name].length
    current(b,name===tab)
    b.firstElementChild.textContent=count
    b.classList.toggle('has-items',name!=='items'&&!!count)
  }
  for(const b of categories)current(b,b.dataset.kind===kind)
  const items=tab==='items',editable=['agent','memory','skill'].includes(kind)
  const query=$('search').value.trim().toLowerCase()
  const rows=items?data.items.filter(x=>x.kind===kind&&[x.id,x.version,x.status].join(' ').toLowerCase().includes(query)):data[tab]
  const key=JSON.stringify([tab,kind,query,rows])
  if(key===lastView)return
  lastView=key
  show('toolbar',items)
  show('newEntry',editable)
  label('hint',items?(editable?'资料仅存入这个知识库，不会自动改写 Codex 配置或安装 Skill。':
    '目录只显示已发现的元数据。安装、登录或授权情况请在原软件中核对。'):
    tab==='tasks'?'只有已核准的版本可恢复。其他项目请先核实来源和权限。':
    '冲突各方都已保留。核对内容后再选择要同步的版本。')
  const list=$('list'),scroll=list.scrollTop
  list.replaceChildren(...rows.map(items?itemRow:tab==='tasks'?taskRow:conflictRow))
  if(!rows.length){
    const box=node('div','','empty')
    box.append(node('h3',items?(query?'没有匹配的资料':'暂无'+kinds.get(kind)):tab==='tasks'?'暂无工具待办':'暂无冲突记录'))
    if(items&&editable&&!query)box.append(node('p','点“新增资料”可创建第一条记录。'))
    list.append(box)
  }
  list.scrollTop=scroll
}
function accept(next){
  if(typeof next?.installed!=='boolean'||(next.installed&&
    !['devices','items','conflicts','tasks','issues'].every(key=>Array.isArray(next[key]))))throw Error()
  data=next
  if(!online)message('fault')
  online=true
  show('setup',!data.installed)
  show('dashboard',data.installed)
  if(!data.installed)return
  $('code').value=''
  for(const selector of ['.layout','#pause','#pair','.overview dl']){
    document.querySelector(selector).hidden=!!data.degraded
  }
  if(data.degraded){
    hideSecret()
    $('issues').replaceChildren(node('div',data.error))
    show('issues',true)
    label('activity',stopped()?'已回退 · 本机资料保留':'资料读取异常')
    $('activity').dataset.ok='false'
    label('stamp','故障模式 · 仅可停用本机')
    label('startup',data.startup?'登录项仍在':'未检测到匹配的登录项')
    label('folder',data.running===null?'后台状态未知':data.running?'后台进程仍在运行':'未检测到后台进程')
    return
  }
  const issues=[...new Set([data.error,...data.issues].filter(Boolean))]
  if(data.conflicts.length)issues.push('有 '+data.conflicts.length+' 项冲突待核对，请打开“冲突”。')
  if(data.blocked)issues.push('本轮有 '+data.blocked+' 项未通过核验，请保留原件。')
  if(data.enabled&&!data.startup)issues.push('未检测到有效的登录启动项。')
  const state=!data.enabled?'已回退':data.paused?'同步已暂停':!data.running?'后台未运行':
    !data.at?'等待首次检查':issues.length?'有待处理事项':'后台运行中'
  if(data.enabled&&!data.paused&&!data.running)issues.push('如长时间没有更新，请点击“恢复同步”。')
  $('issues').replaceChildren(...issues.map(x=>node('div',x)))
  show('issues',issues.length)
  label('activity',state)
  $('activity').dataset.ok=String(active()&&!!data.at&&!issues.length)
  label('stamp','本机最近检查　'+stamp(data.at))
  label('pause',active()?'暂停同步':'恢复同步')
  label('startup',data.startup?'已设置登录启动':'未设置登录启动')
  label('folder',data.path)
  for(const key of ['sent','received','applied','blocked'])label(key,data.at&&Number.isInteger(data[key])?data[key]:'—')
  label('deviceCount',data.devices.length)
  $('devices').replaceChildren(...data.devices.map(d=>{
    const line=node('li')
    line.append(node('b',d.local?'本机':'配对设备'),node('span',' · '+d.id),node('small',stamp(d.at)))
    return line
  }))
  label('proof',data.proof)
  label('skillHint',data.skill?'本机已有接入 Skill。请在新的 Codex 会话中使用。':'将本机知识库接入 Codex。保留已有的同名文件。')
  label('skill',data.skill?'接入 Skill 已安装':'安装接入 Skill')
  label('tool',data.tool)
  library()
}
async function request(path,body){
  const headers={'X-Window':pageKey}
  const init={headers,cache:'no-store',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(body?240000:15000)}
  if(body){
    headers['X-Studio']='local'
    headers['Content-Type']='application/json'
    init.method='POST'
    init.body=JSON.stringify(body)
  }
  const response=await fetch('/api/'+path,init)
  const result=await response.json()
  if(!response.ok)throw Object.assign(Error(result.error||'请求未完成，请刷新核对。'),{status:response.status})
  return result
}
function offline(error){
  online=false
  const reason=error?.status?error.message:'无法连接本机面板，请双击 Start.cmd 重新打开。'
  message('fault',reason+(data?' 当前保留上次读取的内容，请重新核对操作结果。':''))
  if($('editor').open)message('editError',reason+' 请先保留当前输入。')
  hideSecret()
  $('confirmation').close()
}
async function refresh(){
  if(sending||loading||document.querySelector('dialog[open]'))return
  const serial=++epoch
  loading=true
  controls()
  try{
    if(!pageKey)throw Error()
    const next=await request('state')
    if(serial===epoch)accept(next)
  }catch(e){if(serial===epoch)offline(e)}
  finally{if(serial===epoch){loading=false;controls()}}
}
function hideSecret(){
  clearTimeout(hideCode)
  label('pairCode','')
  $('secret').close()
}
const notices={
  setup:'已读取安装状态。可通过“查看配对码”接入另一台电脑。',
  save:'资料已保存在本机。请在另一台电脑核对收到的内容。',
  resolve:'请检查冲突列表及配对电脑上的合并结果。',
  verify:'请在“已接入设备”中查看本次核对进度。'
}
async function post(action,body={}){
  if(sending||!online)return
  epoch++
  loading=false
  sending=true
  controls()
  message('notice')
  message('fault')
  message('editError')
  try{
    const next=await request(action,body)
    if(action==='choose'){
      if(next.path)$('path').value=next.path
    }else if(action==='pair'){
      if(!next.code)throw Error()
      label('pairCode',next.code)
      $('secret').showModal()
      hideCode=setTimeout(hideSecret,60000)
    }else{
      if(action==='save'){kind=body.kind;$('search').value=''}
      accept(next)
      if(action==='save')$('editor').close()
      if(notices[action])message('notice',notices[action])
      if(action==='restore')$('tool').scrollIntoView({block:'center'})
      if(action==='setup')window.scrollTo(0,0)
    }
  }catch(e){
    if(!e.status||e.status===403)offline(e)
    else if($('editor').open)message('editError',e.message)
    else{
      message('fault',e.message)
      $('fault').scrollIntoView({block:'center'})
    }
  }finally{sending=false;controls()}
}
function ask(title,text,action,body={}){
  label('confirmTitle',title)
  label('confirmText',text)
  label('confirm',title)
  $('confirm').classList.toggle('danger',action==='rollback')
  $('confirm').onclick=()=>{
    $('confirmation').close()
    post(action,body)
  }
  $('confirmation').showModal()
}
function restore(){
  ask('恢复并核验','仅使用核准的 7zr 26.06。程序将优先复用本机文件，也可从配对设备恢复。缺少来源时会弹出选文件窗口。校验通过后执行固定的压缩和解压测试。','restore')
}
for(const b of all('[data-close]'))b.onclick=()=>b.closest('dialog').close()
$('secret').onclose=hideSecret
$('editor').oncancel=e=>{if(sending)e.preventDefault()}
$('editor').onclose=()=>{previous=null;$('draft').reset()}
$('refresh').onclick=()=>{message('fault');message('notice');refresh()}
$('join').onchange=$('create').onchange=mode
$('choose').onclick=()=>post('choose')
$('wizard').onsubmit=e=>{
  e.preventDefault()
  const joining=$('join').checked
  post('setup',{path:$('path').value.trim(),mode:joining?'join':'create',code:joining?$('code').value.trim():''})
}
$('pair').onclick=()=>post('pair')
$('pause').onclick=()=>active()?
  ask('暂停同步','本机将停止自动收发，其他电脑可继续使用。稍后可在这里恢复同步。','pause'):
  ask('恢复同步','重新启用本机后台同步和登录启动。请确认同步目录仍由你控制。','resume')
$('rollback').onclick=()=>ask('安全回退','将停用本机后台，移走匹配的登录项，隔离恢复的工具和接入 Skill。保留本机资料、历史和同步目录中的文件。','rollback')
$('verify').onclick=()=>ask('发起双机核对','向配对设备发出随机核对请求。收到应答后，还需在另一台实体电脑上核对资料。','verify')
$('skill').onclick=()=>ask('安装接入 Skill','将写入当前用户的 .agents/skills/open-knowledge-beta 目录，不会覆盖已有文件。','skill')
$('restore').onclick=restore
$('newEntry').onclick=()=>edit()
$('kind').onchange=()=>label('editTitle','新增'+kinds.get($('kind').value))
$('draft').onsubmit=e=>{
  e.preventDefault()
  const content=$('content').value
  if(!content.trim()){message('editError','请输入正文。');return}
  post('save',{kind:$('kind').value,id:$('id').value,content,previous})
}
function filter(){
  $('list').scrollTop=0
  library()
  controls()
}
for(const b of tabs)b.onclick=()=>{tab=b.dataset.tab;filter()}
for(const b of categories)b.onclick=()=>{kind=b.dataset.kind;$('search').value='';filter()}
$('search').oninput=filter
window.addEventListener('pagehide',()=>{$('code').value='';hideSecret()})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
mode()
refresh()
setInterval(()=>{if(!document.hidden)refresh()},6000)

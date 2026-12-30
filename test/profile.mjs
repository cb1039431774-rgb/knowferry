// Isolated integration fixture. Only a disposable user directory can host its shortcut.
import {mkdirSync,statSync,writeFileSync} from 'node:fs'
import {join,resolve,relative,dirname} from 'node:path'
import {homedir} from 'node:os'
import assert from 'node:assert/strict'
import {serve} from '../panel.mjs'
import {paths} from '../engine/profile.mjs'
const home=homedir()
assert(process.send && process.env.OKB_FIXTURE && home===resolve(process.env.OKB_FIXTURE))
assert(/^okb-[a-zA-Z0-9_-]+$/.test(home.split(/[\\/]/).at(-1)))
assert(!statSync(paths().base,{throwIfNoEntry:false}))
const mock=j=>join(home,...j.split('/'))
for(const f of ['.codex/plugins/cache/demo/sunrise/1.0/.codex-plugin/plugin.json','bin/archive.exe']){
  const file=mock(f)
  mkdirSync(dirname(file),{recursive:true})
  writeFileSync(file,'{}',{flag:'wx'})
}
const {server,url}=await serve({
  checkLogin:()=>assert(!relative(home,paths().home)),
  pick:kind=>kind==='folder'?process.env.OKB_SHARE:process.env.OKB_TOOL
})
process.send({url})
process.on('disconnect',()=>{server.closeAllConnections();server.close()})

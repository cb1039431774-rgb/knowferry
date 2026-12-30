// Personal V2. A version's ID is the SHA-256 of its immutable, signed ciphertext.
// Parents are per item. Wall clocks never decide which content wins.
import {
  lstatSync, mkdirSync, readFileSync, readdirSync,
  realpathSync, renameSync, unlinkSync, writeFileSync
} from 'node:fs';
import { isAbsolute, join, parse, relative, resolve, sep } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { isDeepStrictEqual as equal } from 'node:util';
import { open, seal } from './wire.mjs';

const packet = /^([0-9a-f]{64})\.stp2$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const sha = data => createHash('sha256').update(data).digest('hex');
const requireOk = (ok, message = '同步状态不完整，请保留原件并检查本机备份。') => {
  if (!ok) throw new Error(message);
};
const stat = path => lstatSync(path, {throwIfNoEntry:false});
const maxBytes = 8 * 1024 * 1024 + 128;
const keyOK = key => typeof key === 'string' && key.length > 0 && key.length <= 1024 &&
  key.isWellFormed() && !/[\p{Cc}\p{Cf}]/u.test(key);

// Never use a knowledge key or an unchecked directory entry as a file name.
function root(path) {
  requireOk(typeof path === 'string' && isAbsolute(path) && !/^[\\/]{2}/.test(path));
  const top = parse(path).root;
  const parts = path.slice(top.length).split(sep === '\\' ? /[\\/]/ : /\//).filter(Boolean);
  requireOk(parts.length && parts.every(p => !/[:\0]|[. ]$/.test(p)));
  return resolve(path);
}
function directory(path, create = false) {
  let current = parse(path).root;
  for (const part of path.slice(current.length).split(sep)) {
    current = join(current,part);
    if (!stat(current)) {
      if (!create) return false;
      try { mkdirSync(current,{mode:0o700}); }
      catch (e) { if (e.code !== 'EEXIST') throw e; }
    }
    const s = stat(current);
    requireOk(s?.isDirectory() && !s.isSymbolicLink() &&
      relative(realpathSync.native(current),current) === '', '拒绝链接或路径别名。');
  }
  return true;
}
function inside(parent, target) {
  const r = relative(parent,target);
  return !isAbsolute(r) && r !== '..' && !r.startsWith('..' + sep);
}
function read(path, limit=maxBytes) {
  const s = stat(path);
  requireOk(s?.isFile() && s.nlink === 1 && s.size <= limit);
  const bytes = readFileSync(path);
  requireOk(bytes.length === s.size);
  return bytes;
}
const exclusive = {flag:'wx',mode:0o600,flush:true};
function save(path, bytes) {
  const tmp = path + '.' + randomUUID() + '.tmp';
  writeFileSync(tmp, bytes, exclusive);
  renameSync(tmp, path);
}
function locked(dir, fn) {
  const path = join(dir,'peer.lock');
  const busy = '正在同步或锁文件异常，请勿并发修改。';
  if (stat(path)) {
    const old = JSON.parse(read(path,256));
    requireOk(Number.isSafeInteger(old.pid) && old.pid > 0 && uuid.test(old.nonce),busy);
    let dead = false;
    try { process.kill(old.pid,0); } catch (e) { dead = e.code === 'ESRCH'; }
    requireOk(dead,busy);
    // Only one process may reclaim this exact dead owner's lock.
    const claim = join(dir, 'peer-' + old.nonce + '.claim');
    writeFileSync(claim,'',exclusive);
    try {
      requireOk(equal(old,JSON.parse(read(path,256))),busy);
      unlinkSync(path);
    } finally { unlinkSync(claim); }
  }
  writeFileSync(path,JSON.stringify({pid:process.pid,nonce:randomUUID()}),exclusive);
  try { return fn(); } finally { unlinkSync(path); }
}

function state(dir, keys, init) {
  const file = join(dir,'peer-index.bin'), history = join(dir,'peer-history');
  if (!stat(file)) {
    requireOk(init && !stat(history),'缺少本机索引，禁止重建已有历史。');
    save(file,seal({tag:'personal-index-v2',deviceId:randomUUID(),bases:[],conflicts:[],ids:[]},keys));
  }
  const index = open(read(file),keys.reader);
  requireOk(index.tag === 'personal-index-v2' && uuid.test(index.deviceId));
  requireOk(directory(history,init && !index.ids.length));
  return {file,history,index};
}
const eventPath = (dir,id) => join(dir,id + '.stp2');
function decode(bytes,id,keys) {
  requireOk(sha(bytes) === id);
  const event = open(bytes,keys.reader);
  const {tag,deviceId,key,value,parents} = event;
  requireOk(tag === 'personal-item-v2' && keyOK(key) && uuid.test(deviceId) &&
    value !== undefined && Object.keys(event).length === 5 &&
    Array.isArray(parents) && parents.every(p => typeof p === 'string' && /^[0-9a-f]{64}$/.test(p)) &&
    new Set(parents).size === parents.length && !parents.includes(id));
  return event;
}
function idsIn(dir) {
  const ids = readdirSync(dir).flatMap(name => packet.exec(name)?.slice(1) ?? []);
  requireOk(ids.length <= 16384,'版本文件数量超出本机单次处理上限。');
  return ids;
}

// Explicit, local inspection only. The periodic status never contains item names or values.
export function listConflicts({stateDir,keys}) {
  const dir = root(stateDir);
  requireOk(directory(dir));
  const {history,index} = state(dir,keys,false);
  return index.conflicts.map(([key,heads]) => ({
    key,heads,versions:heads.map(id => {
      const e = decode(read(eventPath(history,id)),id,keys);
      requireOk(e.key === key);
      return {id,deviceId:e.deviceId,value:e.value};
    })
  }));
}

// local is a pre-screened Map. apply must compare against the scanned original
// under the asset's own write lock, return true only after durable verification.
export function sync({stateDir,cloudDir,keys,local,validate,apply,resolve:choice}) {
  const dir = root(stateDir), cloud = root(cloudDir);
  requireOk(local instanceof Map && typeof validate === 'function' && typeof apply === 'function');
  requireOk(!inside(dir,cloud) && !inside(cloud,dir),'云端与本机状态目录不可重合或嵌套。');
  directory(dir,true);
  return locked(dir,() => {
    const {file,history,index} = state(dir,keys,true);
    const result = {deviceId:index.deviceId,sent:0,applied:0,conflicts:0,blocked:0,
      received:0,offline:false,resolved:false};
    const events = new Map(), groups = new Map(), denied = new Set(), seen = new Set();
    const bases = new Map(index.bases), conflicts = new Map(index.conflicts);
    const allowed = (key,value) => {
      try { return keyOK(key) && validate(key,value) === true; } catch { return false; }
    };
    function put(id,event) {
      events.set(id,event);
      if (!groups.has(event.key)) groups.set(event.key,new Set());
      groups.get(event.key).add(id);
    }
    // Damaged local history must never silently turn an old cloud snapshot into a new baseline.
    for (const id of idsIn(history)) {
      const e = decode(read(eventPath(history,id)),id,keys);
      put(id,e);
      if (!allowed(e.key,e.value)) denied.add(e.key);
    }
    requireOk(index.ids.every(id => events.has(id)));
    for (const [key,heads] of bases) {
      requireOk(heads.length && heads.every(id => events.get(id)?.key === key));
    }
    result.offline = !directory(cloud);
    if (!result.offline) {
      for (const id of idsIn(cloud)) {
        let bytes, event;
        try {
          bytes = read(eventPath(cloud,id));
          if (events.has(id)) { requireOk(sha(bytes) === id); seen.add(id); continue; }
          event = decode(bytes,id,keys);
        } catch { result.blocked++; continue; }
        if (!allowed(event.key,event.value)) { denied.add(event.key); continue; }
        save(eventPath(history,id),bytes);
        put(id,event);
        seen.add(id);
        result.received++;
      }
    }
    for (const [key,value] of local) {
      if (!allowed(key,value)) denied.add(key);
      else if (!groups.has(key)) groups.set(key,new Set());
    }
    const upload = new Set();
    for (const [key,ids] of groups) {
      if (denied.has(key)) continue;
      const tips = new Set(ids);
      for (const id of ids) {
        for (const parent of events.get(id).parents) {
          if (!ids.has(parent)) denied.add(key); // delayed or invalid ancestor
          tips.delete(parent);
        }
      }
      if (denied.has(key)) continue;
      let heads = [...tips].sort();
      const base = bases.get(key) ?? [];
      const value = local.get(key);
      const same = id => equal(events.get(id).value,value);
      const resolving = choice?.key === key;
      if (resolving && (!local.has(key) || !Array.isArray(choice.heads) ||
          !equal(heads,[...choice.heads].sort()) || !equal(heads,conflicts.get(key)))) {
        // Show the current alternatives immediately, but do not publish a stale decision.
        if (heads.some(id => !equal(events.get(id).value,events.get(heads[0]).value))) {
          conflicts.set(key,heads);
        } else conflicts.delete(key);
        denied.add(key);
        continue;
      }
      if (local.has(key)) {
        const matches = heads.filter(same);
        if (!resolving && matches.length) bases.set(key,matches);
        else if (resolving || !base.length || !base.every(same)) {
          // An old local snapshot reappearing is a separate branch, not an update
          // that may silently overwrite the current version elsewhere.
          const parents = resolving ? heads : [...ids].some(same) ? [] : base;
          const event = {tag:'personal-item-v2',deviceId:index.deviceId,key,value,parents};
          let bytes;
          try { bytes = seal(event,keys); } catch { denied.add(key); continue; }
          const id = sha(bytes);
          save(eventPath(history,id),bytes);
          put(id,event);
          heads = [...heads.filter(h => !parents.includes(h)),id].sort();
          bases.set(key,[id]);
          if (resolving) result.resolved = true;
        }
      }
      requireOk(heads.length > 0);
      const next = events.get(heads[0]).value;
      const conflict = heads.some(id => !equal(events.get(id).value,next));
      if (conflict) conflicts.set(key,heads);
      else conflicts.delete(key);
      if (!local.has(key) && base.length) {
        // A previously managed item disappeared, was excluded, or was forgotten.
        // Do not resurrect it, erase it elsewhere, or republish its history.
        denied.add(key);
        continue;
      }
      if (!conflict) {
        if (!local.has(key) || !equal(value,next)) {
          let ok = false;
          try { ok = apply(key,structuredClone(next)) === true; } catch {}
          if (!ok) { denied.add(key); continue; }
          result.applied++;
        }
        bases.set(key,heads);
      }
      for (const id of ids) if (!seen.has(id)) upload.add(id);
    }
    if (choice && !result.resolved) denied.add(choice.key);
    const updated = {...index,bases:[...bases],conflicts:[...conflicts],ids:[...events.keys()].sort()};
    if (!equal(index,updated)) save(file,seal(updated,keys));
    result.conflicts = conflicts.size;
    result.blocked += denied.size;
    // Commit the local baseline before writing to the sync folder. The local
    // encrypted history doubles as a durable outbox if cloud files disappear.
    if (!result.offline && upload.size) {
      result.offline = !directory(cloud);
      if (!result.offline) for (const id of upload) {
        const dest = eventPath(cloud,id);
        try {
          const bytes = read(eventPath(history,id));
          requireOk(sha(bytes) === id);
          writeFileSync(dest,bytes,exclusive);
          requireOk(sha(read(dest)) === id);
          result.sent++;
        } catch (e) {
          if (e.code === 'EEXIST') {
            try { if (sha(read(dest)) === id) continue; } catch {}
          }
          result.blocked++;
        }
      }
    }
    return result;
  });
}

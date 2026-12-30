// 固定二进制协议。签名覆盖头、密文与认证标签。包内不存放任何密钥。
// [STUDIO-BD-V1][明文长度 uint32 BE][随机 nonce 12][密文][GCM 标签 16][Ed25519 签名 64]
import {
  createCipheriv, createDecipheriv, createPrivateKey, createPublicKey,
  generateKeyPairSync, randomBytes, sign, verify
} from 'node:crypto';

const magic = Buffer.from('STUDIO-BD-V1', 'ascii');
const limit = 8 * 1024 * 1024;
const nonceAt = magic.length + 4, headerSize = nonceAt + 12;
const tagSize = 16, signatureSize = 64, overhead = headerSize + tagSize + signatureSize;
const pubFormat = {format:'der', type:'spki'};
const privFormat = {format:'der', type:'pkcs8'};

function requireValid(ok) {
  if (!ok) throw new Error();
}
function object(x) {
  return x !== null && typeof x === 'object' &&
    (Object.getPrototypeOf(x) === Object.prototype || Object.getPrototypeOf(x) === null);
}
function shape(x, names) {
  requireValid(object(x) && Reflect.ownKeys(x).length === names.length);
  for (const name of names) {
    const d = Object.getOwnPropertyDescriptor(x, name);
    requireValid(d?.enumerable && Object.hasOwn(d, 'value'));
  }
}
function fromBase64(s, size) {
  requireValid(typeof s === 'string' && s.length === Math.ceil(size / 3) * 4);
  const b = Buffer.from(s, 'base64');
  requireValid(b.length === size && b.toString('base64') === s);
  return b;
}
function publicPart(reader) {
  shape(reader, ['publicKey','secret']);
  const der = fromBase64(reader.publicKey, 44);
  const key = createPublicKey({...pubFormat, key:der});
  requireValid(key.asymmetricKeyType === 'ed25519' && key.export(pubFormat).equals(der));
  return key;
}

// 在调用 JSON.stringify 前拒绝静默丢字段、稀疏数组、循环引用和非 JSON 对象。
// 先按字符串和结构的最小字节数限制遍历；编码后再严格核对 UTF-8 总长度。
function serialize(root) {
  requireValid(object(root) && !Array.isArray(root));
  const path = new Set();
  let left = limit;
  function visit(x) {
    requireValid(--left >= 0);
    if (x === null || typeof x === 'boolean' || Number.isFinite(x)) return;
    if (typeof x === 'string') {
      left -= x.length;
      requireValid(left >= 0 && x.isWellFormed());
      return;
    }
    const array = Array.isArray(x);
    requireValid(array ? Object.getPrototypeOf(x) === Array.prototype : object(x));
    requireValid(!path.has(x) && path.size < 64);
    path.add(x);
    let index = 0;
    for (const k of Reflect.ownKeys(x)) {
      if (array && k === 'length') continue;
      requireValid(typeof k === 'string' && k.isWellFormed());
      if (array) requireValid(k === String(index++));
      else {
        requireValid(k !== '__proto__' && k !== 'constructor' && k !== 'prototype');
        left -= k.length;
      }
      const d = Object.getOwnPropertyDescriptor(x, k);
      requireValid(d.enumerable && Object.hasOwn(d, 'value'));
      visit(d.value);
    }
    if (array) requireValid(index === x.length);
    path.delete(x);
  }
  visit(root);
  const text = JSON.stringify(root);
  requireValid(Buffer.byteLength(text, 'utf8') <= limit);
  return text;
}

export function makeKeys() {
  let signing, secret;
  try {
    const pair = generateKeyPairSync('ed25519');
    signing = pair.privateKey.export(privFormat);
    secret = randomBytes(32);
    return {
      signing:signing.toString('base64'),
      reader:{publicKey:pair.publicKey.export(pubFormat).toString('base64'), secret:secret.toString('base64')}
    };
  } catch {
    throw new Error('未能生成本机同步配置。');
  } finally {
    signing?.fill(0);
    secret?.fill(0);
  }
}

export function seal(payload, keys) {
  let der, secret, clear;
  try {
    shape(keys, ['signing','reader']);
    const pub = publicPart(keys.reader);
    der = fromBase64(keys.signing, 48);
    const signing = createPrivateKey({...privFormat, key:der});
    requireValid(signing.asymmetricKeyType === 'ed25519' && createPublicKey(signing).equals(pub));
    secret = fromBase64(keys.reader.secret, 32);
    clear = Buffer.from(serialize(payload), 'utf8');
    const nonce = randomBytes(12), header = Buffer.alloc(headerSize);
    magic.copy(header);
    header.writeUInt32BE(clear.length, magic.length);
    nonce.copy(header, nonceAt);
    const cipher = createCipheriv('aes-256-gcm', secret, nonce, {authTagLength:tagSize});
    cipher.setAAD(header);
    const signed = Buffer.concat([header, cipher.update(clear), cipher.final(), cipher.getAuthTag()]);
    const signature = sign(null, signed, signing);
    requireValid(signature.length === signatureSize && signed.length === headerSize + clear.length + tagSize);
    return Buffer.concat([signed, signature]);
  } catch {
    throw new Error('无法生成同步包，请检查本机配置和资料格式。');
  } finally {
    der?.fill(0);
    secret?.fill(0);
    clear?.fill(0);
  }
}

export function open(buffer, reader) {
  let secret, clear;
  try {
    requireValid(Buffer.isBuffer(buffer) && buffer.length >= overhead + 2 && buffer.length <= overhead + limit);
    const bytes = Buffer.from(buffer);
    requireValid(bytes.subarray(0, magic.length).equals(magic));
    const size = bytes.readUInt32BE(magic.length);
    requireValid(size >= 2 && size <= limit && bytes.length === size + overhead);
    const tagAt = headerSize + size, sigAt = tagAt + tagSize;
    const pub = publicPart(reader);
    requireValid(verify(null, bytes.subarray(0, sigAt), pub, bytes.subarray(sigAt)));

    // 仅对签名已通过的完整包解密。GCM 认证完成前不解释任何明文。
    secret = fromBase64(reader.secret, 32);
    const cipher = createDecipheriv('aes-256-gcm', secret, bytes.subarray(nonceAt, headerSize), {authTagLength:tagSize});
    cipher.setAAD(bytes.subarray(0, headerSize));
    cipher.setAuthTag(bytes.subarray(tagAt, sigAt));
    clear = cipher.update(bytes.subarray(headerSize, tagAt));
    requireValid(cipher.final().length === 0 && clear.length === size);
    const text = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true}).decode(clear);
    const payload = JSON.parse(text);
    requireValid(serialize(payload) === text);
    return payload;
  } catch {
    throw new Error('同步包格式、签名或解密核验失败，未接收资料。');
  } finally {
    secret?.fill(0);
    clear?.fill(0);
  }
}

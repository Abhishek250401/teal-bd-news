// Locks and opens the data files. AES-256-GCM, key from the team password (PBKDF2-SHA256).
import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync, gunzipSync } from 'node:zlib';
const S = globalThis.crypto.subtle, ITER = 600000;
const b64 = u => Buffer.from(u).toString('base64'), un = s => new Uint8Array(Buffer.from(s, 'base64'));
const keys = new Map();
export const newSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)));
async function key(pw, salt, iter) {
  const id = pw + salt + iter;
  if (!keys.has(id)) {
    const k = await S.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
    keys.set(id, await S.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: un(salt), iterations: iter }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']));
  }
  return keys.get(id);
}
export async function open(path, pw) {
  const f = JSON.parse(await readFile(path, 'utf8'));
  const d = await S.decrypt({ name: 'AES-GCM', iv: un(f.iv) }, await key(pw, f.salt, f.iter), un(f.ct));
  return { data: JSON.parse(new TextDecoder().decode(f.z ? gunzipSync(new Uint8Array(d)) : d)), salt: f.salt };
}
export async function save(path, data, pw, salt) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await S.encrypt({ name: 'AES-GCM', iv }, await key(pw, salt, ITER), gzipSync(JSON.stringify(data), { level: 9 }));
  await writeFile(path, JSON.stringify({ v: 1, z: 1, iter: ITER, salt, iv: b64(iv), ct: b64(new Uint8Array(ct)) }));
}

#!/usr/bin/env node
/* 결제 증빙 이미지를 잠가서 files/ev/ 에 올려요. 초대 링크로 연결된 휴대폰(OpenAI 키가 풀린 휴대폰)에서만 열려요.
     node tools/seal-evidence.mjs <초대코드 또는 앱 설정의 EVKEY-…> <목록.json>
   목록.json = [{ "src": "작게 줄인 이미지 경로", "t": "제목", "g": "묶음" }, ...]
   잠금 키 = SHA-256("sapporo-evidence-v1:" + OpenAI 키). 키 원문과 이미지 원본은 저장소에 올리지 않아요. */
import { webcrypto as crypto } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
const [code, listPath] = process.argv.slice(2);
const norm = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
let raw;
if (/^EVKEY-[0-9a-f]{64}$/i.test(code)) raw = Uint8Array.from(Buffer.from(code.slice(6), 'hex'));
else {
const src = readFileSync(new URL('../ai-key.js', import.meta.url), 'utf8');
const B = JSON.parse(/AI_SEALED = (\{.*\});/.exec(src)[1]);
const u = s => Uint8Array.from(Buffer.from(s, 'base64'));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(norm(code)), 'PBKDF2', false, ['deriveKey']);
const k0 = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: u(B.salt), iterations: B.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
const apiKey = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u(B.iv) }, k0, u(B.ct)));
raw = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sapporo-evidence-v1:' + apiKey));
}
const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
const list = JSON.parse(readFileSync(listPath, 'utf8'));
const out = new URL('../files/ev/', import.meta.url);
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const items = [];
for (const [i, it] of list.entries()) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, readFileSync(it.src)));
  const f = 'e' + String(i + 1).padStart(2, '0') + '.bin';
  writeFileSync(new URL(f, out), ct);
  items.push({ f, t: it.t, g: it.g, iv: Buffer.from(iv).toString('base64') });
}
writeFileSync(new URL('../files/ev/index.json', import.meta.url), JSON.stringify({ v: 1, items }));
console.log('잠근 증빙', items.length, '개');

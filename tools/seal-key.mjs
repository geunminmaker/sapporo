#!/usr/bin/env node
/* OpenAI API 키를 초대 코드로 잠가 ai-key.js 를 만들어요. 키를 바꿀 때 다시 실행하세요.
     OPENAI_API_KEY=sk-... node tools/seal-key.mjs            (초대 코드를 새로 만듦)
     OPENAI_API_KEY=sk-... node tools/seal-key.mjs ABCD-EFGH-…  (기존 초대 코드 그대로 사용)
   키 원문은 어디에도 저장하지 않아요. 초대 코드는 저장소에 올리지 말고 가족에게만 보내세요. */
import { webcrypto as crypto } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const key = (process.env.OPENAI_API_KEY || '').trim();
if (!/^sk-/.test(key)) { console.error('OPENAI_API_KEY 환경 변수에 키를 넣어 주세요.'); process.exit(1); }
const ABC = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
const norm = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
let code = process.argv[2];
if (!code) { const r = crypto.getRandomValues(new Uint8Array(20)); code = Array.from(r, (b, i) => ABC[b % ABC.length] + (i % 5 === 4 && i < 19 ? '-' : '')).join(''); }
const iter = 600000, salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(norm(code)), 'PBKDF2', false, ['deriveKey']);
const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(key)));
const b64 = u => Buffer.from(u).toString('base64');
writeFileSync(new URL('../ai-key.js', import.meta.url), '/* 초대 코드로만 풀리는 암호문이에요 (AES-256-GCM, PBKDF2 60만 회). 키 원문이 아니에요. tools/seal-key.mjs 로 만들어요. */\nwindow.AI_SEALED = ' + JSON.stringify({ v: 1, iter, salt: b64(salt), iv: b64(iv), ct: b64(ct) }) + ';\n');
console.log('ai-key.js 를 만들었어요.\n초대 코드: ' + code + '\n초대 링크: https://<앱 주소>/#k=' + code);

// Cofre de acessos: criptografia no navegador (AES-GCM 256, chave derivada da senha mestra com PBKDF2).
// A senha mestra nunca sai do navegador nem é salva. Sem ela, os acessos não podem ser lidos.
import { sb } from './db.js';

const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const CHECK = 'cofre-ok-v1';
let KEY = null;

async function derive(pass, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encWith(key, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text));
  const out = new Uint8Array(12 + ct.byteLength); out.set(iv); out.set(new Uint8Array(ct), 12);
  return b64(out);
}
async function decWith(key, data) {
  const raw = unb64(data);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12));
  return dec.decode(pt);
}

export async function vaultMeta() {
  const { data, error } = await sb.from('app_settings').select('value').eq('key', 'cofre').maybeSingle();
  if (error) throw new Error(error.message);
  return data?.value || null;
}
export const isUnlocked = () => !!KEY;
export const lock = () => { KEY = null; };

export async function createVault(pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await derive(pass, salt);
  const value = { salt: b64(salt), check: await encWith(key, CHECK) };
  const { error } = await sb.from('app_settings').insert({ key: 'cofre', value });
  if (error) throw new Error(error.message);
  KEY = key;
}
export async function unlock(pass) {
  const meta = await vaultMeta();
  if (!meta) throw new Error('Cofre ainda não criado.');
  const key = await derive(pass, unb64(meta.salt));
  try { if ((await decWith(key, meta.check)) !== CHECK) throw 0; } catch { throw new Error('Senha mestra incorreta.'); }
  KEY = key;
}
export async function seal(text) { if (!text) return null; if (!KEY) throw new Error('Cofre bloqueado.'); return encWith(KEY, text); }
export async function open(data) { if (!data) return ''; if (!KEY) throw new Error('Cofre bloqueado.'); return decWith(KEY, data); }

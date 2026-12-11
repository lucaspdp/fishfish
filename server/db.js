// Persistência simples em arquivo JSON com escrita atômica e debounce.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export class DB {
  constructor(file) {
    this.file = file;
    this.data = { users: {} };
    this.timer = null;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (fs.existsSync(file)) {
      try { this.data = JSON.parse(fs.readFileSync(file, 'utf8')); }
      catch (e) {
        const bak = `${file}.corrompido-${Date.now()}`;
        fs.copyFileSync(file, bak);
        console.error(`[db] arquivo ilegível, cópia salva em ${bak}:`, e.message);
      }
    }
    // sem protótipo: nomes como "constructor" ou "__proto__" são só chaves comuns
    this.data.users = Object.assign(Object.create(null), this.data.users || {});
  }
  get users() { return this.data.users; }
  key(name) { return name.trim().toLowerCase(); }
  find(name) { const k = this.key(String(name)); return Object.hasOwn(this.data.users, k) ? this.data.users[k] : undefined; }
  touch() { if (!this.timer) this.timer = setTimeout(() => this.flush(), 3000); }
  flush() {
    clearTimeout(this.timer); this.timer = null;
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data));
    fs.renameSync(tmp, this.file);
  }
}

export function hashPassword(pass, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(pass, salt, 32).toString('hex');
  return { salt, hash };
}
export function checkPassword(pass, salt, hash) {
  const h = crypto.scryptSync(pass, salt, 32);
  const ref = Buffer.from(hash, 'hex');
  return h.length === ref.length && crypto.timingSafeEqual(h, ref);
}
export function newToken() { return crypto.randomBytes(24).toString('hex'); }
export function hashToken(t) { return crypto.createHash('sha256').update(t).digest('hex'); }

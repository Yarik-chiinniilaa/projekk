import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rental-'));
const PORT = 3999;
const base = `http://127.0.0.1:${PORT}/api`;
let server;

before(async () => {
  server = spawn(process.execPath, ['server/index.js'], {
    cwd: root,
    env: { ...process.env, PORT, DB_FILE: path.join(tmp, 'test.db'), UPLOADS_DIR: path.join(tmp, 'uploads'), SESSION_SECRET: 'test', MANAGER_EMAIL: 'manager@rental.ua', MANAGER_PASSWORD: 'manager123' },
  });
  for (let i = 0; i < 50; i += 1) {
    try { await fetch(`${base}/auth/me`); return; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error('сервер не запустився');
});
after(async () => {
  await new Promise((r) => { server.once('exit', r); server.kill(); });
  fs.rmSync(tmp, { recursive: true, force: true });
});

async function call(url, { method = 'GET', body, cookie } = {}) {
  const res = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', ...(cookie && { cookie }) }, body: body && JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null, cookie: res.headers.get('set-cookie')?.split(';')[0] };
}
const client = { full_name: 'Тест Клієнт', email: 'client@test.ua', phone: '+380500000000', password: 'password1' };
const loginManager = async () => (await call('/auth/login', { method: 'POST', body: { email: 'manager@rental.ua', password: 'manager123', area: 'manager' } })).cookie;

test('реєстрація створює клієнта й сесію', async () => {
  const r = await call('/auth/register', { method: 'POST', body: client });
  assert.equal(r.status, 201);
  assert.equal(r.data.role, 'client');
  assert.equal(r.data.password_hash, undefined);
  assert.ok(r.cookie);
});
test('повторна реєстрація з тим самим email відхиляється', async () => {
  assert.equal((await call('/auth/register', { method: 'POST', body: client })).status, 400);
});
test('короткий пароль відхиляється', async () => {
  const r = await call('/auth/register', { method: 'POST', body: { ...client, email: 'a@test.ua', password: '123' } });
  assert.equal(r.status, 400);
});
test('неправильний пароль не дає увійти', async () => {
  const r = await call('/auth/login', { method: 'POST', body: { email: client.email, password: 'wrong-password' } });
  assert.equal(r.status, 401);
});
test('менеджерські операції недоступні гостю та клієнту', async () => {
  assert.equal((await call('/manager/apartments')).status, 401);
  const { cookie } = await call('/auth/login', { method: 'POST', body: { email: client.email, password: client.password } });
  assert.equal((await call('/manager/apartments', { cookie })).status, 403);
});
test('менеджер додає, змінює й видаляє об’єкт', async () => {
  const cookie = await loginManager();
  const body = { address: 'вул. Тестова, 1, Полтава', property_type: 'apartment', rooms: 2, area: 45, floor: 3, price_per_month: 9000, status: 'available' };
  const created = await call('/manager/apartments', { method: 'POST', body, cookie });
  assert.equal(created.status, 201);
  const { id } = created.data;
  assert.equal((await call('/catalog?city=Полтава&rooms=2&max_price=9500')).data.some((a) => a.id === id), true);
  assert.equal((await call('/catalog?max_price=5000')).data.some((a) => a.id === id), false);
  const updated = await call(`/manager/apartments/${id}`, { method: 'PUT', body: { ...body, price_per_month: 9500 }, cookie });
  assert.equal(updated.data.price_per_month, 9500);
  assert.equal((await call(`/manager/apartments/${id}`, { method: 'DELETE', cookie })).status, 204);
  assert.equal((await call(`/catalog/${id}`)).status, 404);
});
test('некоректне число у фільтрі відхиляється', async () => {
  assert.equal((await call('/catalog?min_price=abc')).status, 400);
});
test('після багатьох невдалих спроб вхід блокується', async () => {
  const body = { email: 'brute@test.ua', password: 'wrong-password' };
  for (let i = 0; i < 10; i += 1) await call('/auth/login', { method: 'POST', body });
  assert.equal((await call('/auth/login', { method: 'POST', body })).status, 429);
});

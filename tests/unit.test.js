import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.SESSION_SECRET = 'test-secret';
const { ENTITIES, coerce, parseBody, constraintMessage } = await import('../server/entities.js');
const { hashPassword, verifyPassword, setSession, sessionUserId } = await import('../server/auth.js');
const { checkOlxUrl, parseOlx } = await import('../server/olx.js');
const { matchCity } = await import('../server/geo.js');

const apartment = { address: 'вул. Тестова, 1, Полтава', property_type: 'apartment', rooms: '2', area: '45.5', floor: '3', price_per_month: '9000', status: 'available' };
const field = (name) => ENTITIES.apartments.fields.find((f) => f.name === name);

test('parseBody перетворює рядки на числа', () => {
  const row = parseBody(ENTITIES.apartments, apartment);
  assert.equal(row.rooms, 2);
  assert.equal(row.area, 45.5);
});
test('parseBody вимагає обов’язкові поля', () => {
  assert.throws(() => parseBody(ENTITIES.apartments, { ...apartment, address: '' }), /Заповніть поле «Адреса»/);
});
test('parseBody вимагає хоча б одну ціну', () => {
  assert.throws(() => parseBody(ENTITIES.apartments, { ...apartment, price_per_month: '' }), /Вкажіть ціну/);
});
test('parseBody відхиляє значення, менші за мінімальні', () => {
  assert.throws(() => parseBody(ENTITIES.apartments, { ...apartment, rooms: '0' }), /не може бути меншим/);
});
test('coerce відхиляє нечислову площу', () => {
  assert.throws(() => coerce(field('area'), 'abc'), /має бути числом/);
});
test('coerce приймає лише http і https посилання', () => {
  assert.throws(() => coerce(field('olx_url'), 'javascript:alert(1)'), /посиланням/);
});
test('constraintMessage пояснює дубль адреси', () => {
  assert.match(constraintMessage(new Error('UNIQUE constraint failed: apartments.address')), /вже існує/);
});
test('пароль зберігається як хеш і перевіряється', () => {
  const stored = hashPassword('secret123');
  assert.ok(!stored.includes('secret123'));
  assert.equal(verifyPassword('secret123', stored), true);
  assert.equal(verifyPassword('secret124', stored), false);
});
test('cookie сесії розпізнається, а підроблений — ні', () => {
  let cookie;
  setSession({ setHeader: (_n, v) => { cookie = v; } }, 5);
  const pair = cookie.split(';')[0];
  assert.equal(sessionUserId({ headers: { cookie: pair } }), 5);
  assert.equal(sessionUserId({ headers: { cookie: `${pair}x` } }), null);
});
test('імпорт дозволено лише з olx.ua', () => {
  assert.equal(checkOlxUrl('https://www.olx.ua/d/test').hostname, 'www.olx.ua');
  assert.throws(() => checkOlxUrl('https://example.com/'), /Підтримуються лише/);
});
test('parseOlx дістає площу, поверх і кімнати', () => {
  const { found } = parseOlx('<p>Загальна площа: 38 м²</p> <p>Поверх: 5</p> <p>Кількість кімнат: 1</p>');
  assert.deepEqual([found.area, found.floor, found.rooms], [38, 5, 1]);
});
test('matchCity знаходить місто за латинською назвою', () => {
  assert.equal(matchCity('Poltava', ['Київ', 'Полтава']), 'Полтава');
});

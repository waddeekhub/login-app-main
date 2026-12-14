process.env.DB_PATH = ':memory:';
const test = require('node:test');
const assert = require('node:assert');
const app = require('../src/app');

test('register, login, profile, logout', async (t) => {
  const server = app.listen(0);
  t.after(() => server.close());
  await new Promise((r) => server.once('listening', r));
  const base = `http://localhost:${server.address().port}`;

  const call = (path, data, cookie = '') => fetch(base + path, {
    method: data ? 'POST' : 'GET',
    body: data && new URLSearchParams(data),
    headers: { cookie },
    redirect: 'manual',
  });
  const user = { username: 'somsak', password: 'password123' };

  assert.equal((await call('/register', user)).status, 200);
  assert.equal((await call('/register', user)).status, 409);
  assert.equal((await call('/register', { username: 'a', password: '1' })).status, 400);
  assert.equal((await call('/login', { ...user, password: 'wrong-pass' })).status, 401);
  assert.equal((await call('/profile')).status, 302);

  const login = await call('/login', user);
  assert.equal(login.status, 302);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('/profile', null, cookie)).status, 200);

  await call('/logout', {}, cookie);
  assert.equal((await call('/profile', null, cookie)).status, 302);
});
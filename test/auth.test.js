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
    body: data && JSON.stringify(data),
    headers: { cookie, 'content-type': 'application/json' },
    redirect: 'manual',
  });
  for (const file of ['/', '/login.html', '/register.html', '/profile.html', '/css/style.css', '/js/api.js']) {
    assert.equal((await call(file)).status, 200, file);
  }

  const user = { username: 'somsak', password: 'password123' };

  assert.equal((await call('/api/register', user)).status, 201);
  assert.equal((await call('/api/register', user)).status, 409);
  assert.equal((await call('/api/register', { username: 'a', password: '1' })).status, 400);
  assert.equal((await call('/api/login', { ...user, password: 'wrong-pass' })).status, 401);
  assert.equal((await call('/api/profile')).status, 401);

  const login = await call('/api/login', user);
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('/api/profile', null, cookie)).status, 200);

  await call('/api/logout', {}, cookie);
  assert.equal((await call('/api/profile', null, cookie)).status, 401);
});

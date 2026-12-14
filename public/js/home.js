async function init() {
  const { data } = await api('/api/me');
  document.querySelector('#guest').hidden = Boolean(data.user);
  document.querySelector('#member').hidden = !data.user;
  if (data.user) document.querySelector('#username').textContent = data.user.username;
}

document.querySelector('#logout').addEventListener('click', async () => {
  await api('/api/logout', { method: 'POST' });
  init();
});

init();

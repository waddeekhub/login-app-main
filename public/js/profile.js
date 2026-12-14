async function init() {
  const { status, data } = await api('/api/profile');
  if (status === 401) return location.replace('/login.html');
  if (!data.user) return showMessage('ເກີດຂໍ້ຜິດພາດ ກະລຸນາລອງໃໝ່');
  document.querySelector('#username').textContent = data.user.username;
  document.querySelector('#created').textContent = data.user.created_at;
}

init();

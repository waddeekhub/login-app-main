// ຟັງຊັນກາງສຳລັບເອີ້ນ API
async function api(path, options = {}) {
  const res = await fetch(path, {
    method: options.method || 'GET',
    headers: options.body ? { 'Content-Type': 'application/json' } : {},
    body: options.body && JSON.stringify(options.body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

function showMessage(text) {
  document.querySelector('#message').textContent = text;
}

// ສົ່ງຂໍ້ມູນໃນຟອມໄປຫາ API
function handleForm(path, onSuccess) {
  const form = document.querySelector('#form');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    showMessage('');
    const body = Object.fromEntries(new FormData(form));
    const { ok, data } = await api(path, { method: 'POST', body });
    if (ok) return onSuccess(form);
    showMessage(data.error || 'ເກີດຂໍ້ຜິດພາດ ກະລຸນາລອງໃໝ່');
  });
}

const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('./db');
const app = express();

// ອ່ານຂໍ້ມູນທີ່ສົ່ງມາຈາກຟອມ
app.use(express.urlencoded({ extended: false }));

const session = require('express-session');
const crypto = require('crypto');

// session ໃຊ້ຈື່ວ່າໃຜກຳລັງເຂົ້າສູ່ລະບົບຢູ່
app.use(session({
  // ກະແຈລັບສຳລັບເຊັນ cookie
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,          // ບໍ່ໃຫ້ JavaScript ໃນໜ້າເວັບອ່ານ cookie
    sameSite: 'lax',         // ຊ່ວຍປ້ອງກັນການໂຈມຕີແບບ CSRF
    maxAge: 60 * 60 * 1000   // ໝົດອາຍຸໃນ 1 ຊົ່ວໂມງ
  }
}));

// ຟັງຊັນສ້າງໜ້າເວັບ ພ້ອມການຕົກແຕ່ງ
function page(title, body) {
  return `<!DOCTYPE html>
<html lang="lo">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <style>
    body { font-family: 'Noto Sans Lao', 'Phetsarath OT', sans-serif;
           background: #f0f2f5; display: flex; justify-content: center; padding: 40px 16px; }
    main { background: white; padding: 32px; border-radius: 12px; width: 100%;
           max-width: 360px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
    input, button { width: 100%; box-sizing: border-box; padding: 10px;
                    margin-top: 4px; border-radius: 6px; font: inherit; }
    input { border: 1px solid #ccc; }
    button { border: none; background: #2563eb; color: white; cursor: pointer; }
  </style>
</head>
<body><main><h1>${title}</h1>${body}</main></body>
</html>`;
}

// ໜ້າຫຼັກ: ສະແດງຕ່າງກັນຕາມສະຖານະການເຂົ້າສູ່ລະບົບ
app.get('/', (req, res) => {
  if (req.session.user) {
    return res.send(page('ໜ້າຫຼັກ', `
      <p>ສະບາຍດີ ${req.session.user.username}</p>
      <p><a href="/profile">ເບິ່ງໂປຣໄຟລ໌</a></p>
      <form method="POST" action="/logout"><button>ອອກຈາກລະບົບ</button></form>
    `));
  }
  res.send(page('ໜ້າຫຼັກ',
    '<a href="/register">ສະໝັກສະມາຊິກ</a> | <a href="/login">ເຂົ້າສູ່ລະບົບ</a>'));
});

// ສະແດງຟອມສະໝັກສະມາຊິກ
app.get('/register', (req, res) => {
  res.send(page('ສະໝັກສະມາຊິກ', `
    <form method="POST" action="/register">
      <p>ຊື່ຜູ້ໃຊ້: <input name="username" required></p>
      <p>ລະຫັດຜ່ານ: <input type="password" name="password" required></p>
      <button type="submit">ສະໝັກ</button>
    </form>
  `));
});

// ຮັບຂໍ້ມູນຈາກຟອມ
app.post('/register', async (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  const back = '<a href="/register">ກັບຄືນ</a>';

  // ກວດຊື່ຜູ້ໃຊ້
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    return res.status(400).send(page('ຜິດພາດ',
      `<p>ຊື່ຜູ້ໃຊ້ຕ້ອງເປັນ a-z, 0-9 ຫຼື _ ຈຳນວນ 3-20 ຕົວ</p>${back}`));
  }

  // ກວດລະຫັດຜ່ານ (bcrypt ໃຊ້ໄດ້ບໍ່ເກີນ 72 ໄບຕ໌)
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).send(page('ຜິດພາດ',
      `<p>ລະຫັດຜ່ານຕ້ອງມີຢ່າງໜ້ອຍ 8 ຕົວ ແລະ ບໍ່ຍາວເກີນໄປ</p>${back}`));
  }

  // ແຮຊລະຫັດຜ່ານກ່ອນບັນທຶກ
  const hash = await bcrypt.hash(password, 12);

  try {
    // ໃຊ້ ? ເພື່ອປ້ອງກັນ SQL Injection
    db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)')
      .run(username, hash);
  } catch (err) {
    // ຊື່ຜູ້ໃຊ້ຊ້ຳ
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).send(page('ຜິດພາດ',
        `<p>ຊື່ຜູ້ໃຊ້ນີ້ມີຄົນໃຊ້ແລ້ວ</p>${back}`));
    }
    throw err;
  }

  res.send(page('ສຳເລັດ', '<p>ສະໝັກສະມາຊິກສຳເລັດແລ້ວ!</p><a href="/">ໜ້າຫຼັກ</a>'));
});

// ສະແດງຟອມເຂົ້າສູ່ລະບົບ
app.get('/login', (req, res) => {
  res.send(page('ເຂົ້າສູ່ລະບົບ', `
    <form method="POST" action="/login">
      <p>ຊື່ຜູ້ໃຊ້: <input name="username" required></p>
      <p>ລະຫັດຜ່ານ: <input type="password" name="password" required></p>
      <button type="submit">ເຂົ້າສູ່ລະບົບ</button>
    </form>
  `));
});

// ກວດສອບຊື່ຜູ້ໃຊ້ ແລະ ລະຫັດຜ່ານ
app.post('/login', async (req, res, next) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  const ok = user && await bcrypt.compare(password, user.password_hash);

  if (!ok) {
    // ບໍ່ບອກວ່າຜິດທີ່ຊື່ ຫຼື ລະຫັດ ເພື່ອຄວາມປອດໄພ
    return res.status(401).send(page('ຜິດພາດ',
      '<p>ຊື່ຜູ້ໃຊ້ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ</p><a href="/login">ລອງໃໝ່</a>'));
  }

  // ສ້າງ session ໃໝ່ ເພື່ອປ້ອງກັນ session fixation
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.user = { id: user.id, username: user.username };
    res.redirect('/');
  });
});

// ອອກຈາກລະບົບ
app.post('/logout', (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('connect.sid');
    res.redirect('/');
  });
});

// ກວດວ່າເຂົ້າສູ່ລະບົບແລ້ວບໍ ຖ້າຍັງ ໃຫ້ໄປໜ້າ login
function requireLogin(req, res, next) {
  if (!req.session.user) return res.redirect('/login');
  next();
}

// ໜ້າສະມາຊິກ: ເຂົ້າໄດ້ສະເພາະຄົນທີ່ login ແລ້ວ
app.get('/profile', requireLogin, (req, res) => {
  const user = db.prepare('SELECT username, created_at FROM users WHERE id = ?')
    .get(req.session.user.id);

  res.send(page('ໂປຣໄຟລ໌', `
    <p>ຊື່ຜູ້ໃຊ້: ${user.username}</p>
    <p>ວັນທີສະໝັກ (UTC): ${user.created_at}</p>
    <a href="/">ໜ້າຫຼັກ</a>
  `));
});

app.listen(3000, () => console.log('ເປີດ http://localhost:3000'));
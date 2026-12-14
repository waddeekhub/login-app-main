const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('./db');
const path = require('path');
const app = express();

// ສົ່ງໄຟລ໌ HTML, CSS, JS ຈາກໂຟນເດີ public
app.use(express.static(path.join(__dirname, '..', 'public')));

// ອ່ານຂໍ້ມູນ JSON ທີ່ສົ່ງມາຈາກໜ້າເວັບ
app.use(express.json());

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

// ບອກວ່າໃຜກຳລັງເຂົ້າສູ່ລະບົບຢູ່
app.get('/api/me', (req, res) => {
  res.json({ user: req.session.user || null });
});

// ຮັບຂໍ້ມູນຈາກຟອມ
app.post('/api/register', async (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  // ກວດຊື່ຜູ້ໃຊ້
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    return res.status(400).json({
      error: 'ຊື່ຜູ້ໃຊ້ຕ້ອງເປັນ a-z, 0-9 ຫຼື _ ຈຳນວນ 3-20 ຕົວ' });
  }

  // ກວດລະຫັດຜ່ານ (bcrypt ໃຊ້ໄດ້ບໍ່ເກີນ 72 ໄບຕ໌)
  if (password.length < 8 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({
      error: 'ລະຫັດຜ່ານຕ້ອງມີຢ່າງໜ້ອຍ 8 ຕົວ ແລະ ບໍ່ຍາວເກີນໄປ' });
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
      return res.status(409).json({
        error: 'ຊື່ຜູ້ໃຊ້ນີ້ມີຄົນໃຊ້ແລ້ວ' });
    }
    throw err;
  }

  res.status(201).json({ ok: true });
});

// ກວດສອບຊື່ຜູ້ໃຊ້ ແລະ ລະຫັດຜ່ານ
app.post('/api/login', async (req, res, next) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  const ok = user && await bcrypt.compare(password, user.password_hash);

  if (!ok) {
    // ບໍ່ບອກວ່າຜິດທີ່ຊື່ ຫຼື ລະຫັດ ເພື່ອຄວາມປອດໄພ
    return res.status(401).json({ error: 'ຊື່ຜູ້ໃຊ້ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ' });
  }

  // ສ້າງ session ໃໝ່ ເພື່ອປ້ອງກັນ session fixation
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.user = { id: user.id, username: user.username };
    res.json({ ok: true });
  });
});

// ອອກຈາກລະບົບ
app.post('/api/logout', (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('connect.sid');
    res.json({ ok: true });
  });
});

// ກວດວ່າເຂົ້າສູ່ລະບົບແລ້ວບໍ ຖ້າຍັງ ໃຫ້ຕອບ 401
function requireLogin(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: 'ກະລຸນາເຂົ້າສູ່ລະບົບກ່ອນ' });
  next();
}

// ໜ້າສະມາຊິກ: ເຂົ້າໄດ້ສະເພາະຄົນທີ່ login ແລ້ວ
app.get('/api/profile', requireLogin, (req, res) => {
  const user = db.prepare('SELECT username, created_at FROM users WHERE id = ?')
    .get(req.session.user.id);

  res.json({ user });
});

module.exports = app;
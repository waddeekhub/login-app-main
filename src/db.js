const Database = require('better-sqlite3');

// ເປີດຖານຂໍ້ມູນ (ຖ້າຍັງບໍ່ມີໄຟລ໌ ຈະສ້າງໃຫ້ອັດຕະໂນມັດ)
const db = new Database(process.env.DB_PATH || 'users.db');

// ສ້າງຕາຕະລາງເກັບຂໍ້ມູນຜູ້ໃຊ້
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at    TEXT DEFAULT CURRENT_TIMESTAMP
  )
`);

// ສົ່ງອອກໄປໃຫ້ໄຟລ໌ອື່ນໃຊ້
module.exports = db;
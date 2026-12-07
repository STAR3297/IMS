const Database = require('better-sqlite3');
const path = require('path');

const dbPath = process.env.RENDER ? 
  path.join('/opt/render/project/server', 'inventory.db') : 
  path.join(__dirname, 'inventory.db');

const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    sku TEXT NOT NULL UNIQUE,
    barcode TEXT UNIQUE,
    description TEXT DEFAULT '',
    brand TEXT DEFAULT '',
    size TEXT DEFAULT '',
    color TEXT DEFAULT '',
    category_id INTEGER,
    quantity INTEGER NOT NULL DEFAULT 0,
    min_stock INTEGER NOT NULL DEFAULT 1,
    cost_price REAL NOT NULL DEFAULT 0,
    sell_price REAL NOT NULL DEFAULT 0,
    unit_price REAL NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS stock_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('in', 'out')),
    quantity INTEGER NOT NULL CHECK(quantity > 0),
    note TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    barcode TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1 CHECK(quantity > 0),
    unit_cost REAL NOT NULL DEFAULT 0,
    unit_sell REAL NOT NULL DEFAULT 0,
    profit REAL NOT NULL DEFAULT 0,
    note TEXT DEFAULT '',
    sold_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
  );
`);

function columnExists(table, column) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  return cols.some((c) => c.name === column);
}

const productMigrations = [
  ['barcode', 'TEXT'],
  ['brand', "TEXT DEFAULT ''"],
  ['size', "TEXT DEFAULT ''"],
  ['color', "TEXT DEFAULT ''"],
  ['cost_price', 'REAL NOT NULL DEFAULT 0'],
  ['sell_price', 'REAL NOT NULL DEFAULT 0'],
];

const FABRIC_TYPES = [
  'Silk', 'Cotton', 'Georgette', 'Chiffon', 'Crepe', 'Linen',
  'Satin', 'Velvet', 'Net', 'Rayon', 'Polyester', 'Blended', 'Organza', 'Khadi',
];

for (const [col, def] of productMigrations) {
  if (!columnExists('products', col)) {
    db.exec(`ALTER TABLE products ADD COLUMN ${col} ${def}`);
  }
}

db.prepare(
  `UPDATE products SET sell_price = unit_price WHERE sell_price = 0 AND unit_price > 0`
).run();
db.prepare(`UPDATE products SET barcode = sku WHERE barcode IS NULL OR barcode = ''`).run();

const salesMigrations = [
  ['discount', 'REAL NOT NULL DEFAULT 0'],
  ['list_price', 'REAL NOT NULL DEFAULT 0'],
];
for (const [col, def] of salesMigrations) {
  if (!columnExists('sales', col)) {
    db.exec(`ALTER TABLE sales ADD COLUMN ${col} ${def}`);
  }
}

const insertCategory = db.prepare('INSERT OR IGNORE INTO categories (name) VALUES (?)');
FABRIC_TYPES.forEach((name) => insertCategory.run(name));

const categoryCount = db.prepare('SELECT COUNT(*) as count FROM categories').get();
if (categoryCount.count === 0) {
  FABRIC_TYPES.forEach((name) => insertCategory.run(name));
}

module.exports = db;

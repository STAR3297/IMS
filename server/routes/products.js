const express = require('express');
const db = require('../db');
const ExcelJS = require('exceljs');

const router = express.Router();

const productSelect = `
  SELECT p.*, c.name as category_name,
    COALESCE(p.sell_price, p.unit_price, 0) as sell_price,
    COALESCE(p.cost_price, 0) as cost_price,
    COALESCE(p.barcode, p.sku) as barcode
  FROM products p
  LEFT JOIN categories c ON p.category_id = c.id
`;

function findByBarcode(barcode) {
  const code = barcode.trim();
  return db
    .prepare(productSelect + ' WHERE p.barcode = ? OR p.sku = ?')
    .get(code, code.toUpperCase());
}

router.get('/barcode/:code', (req, res) => {
  const product = findByBarcode(req.params.code);
  if (!product) {
    return res.status(404).json({ error: 'No dress found for this barcode' });
  }
  res.json(product);
});

router.get('/', (req, res) => {
  const { search, low_stock, size, color, category_id } = req.query;
  let sql = productSelect + ' WHERE 1=1';
  const params = [];

  if (search) {
    sql += ' AND (p.name LIKE ? OR p.barcode LIKE ? OR p.sku LIKE ? OR p.brand LIKE ?)';
    const term = `%${search}%`;
    params.push(term, term, term, term);
  }
  if (low_stock === 'true') {
    sql += ' AND p.quantity <= p.min_stock';
  }
  if (size) {
    sql += ' AND p.size = ?';
    params.push(size);
  }
  if (color) {
    sql += ' AND p.color = ?';
    params.push(color);
  }
  if (category_id) {
    sql += ' AND p.category_id = ?';
    params.push(category_id);
  }

  sql += ' ORDER BY p.name, p.size, p.color';
  res.json(db.prepare(sql).all(...params));
});

router.get('/:id', (req, res) => {
  const product = db.prepare(productSelect + ' WHERE p.id = ?').get(req.params.id);
  if (!product) {
    return res.status(404).json({ error: 'Dress not found' });
  }
  res.json(product);
});

router.post('/', (req, res) => {
  const {
    name,
    barcode,
    sku,
    description,
    brand,
    size,
    color,
    category_id,
    quantity,
    min_stock,
    cost_price,
    sell_price,
  } = req.body;

  const code = (barcode || sku)?.trim();
  if (!name?.trim() || !code) {
    return res.status(400).json({ error: 'Dress name and barcode are required' });
  }

  const qty = Number(quantity ?? 1);
  if (!qty || qty < 1) {
    return res.status(400).json({ error: 'Quantity must be at least 1' });
  }

  try {
    const result = db
      .prepare(
        `INSERT INTO products (
          name, sku, barcode, description, brand, size, color, category_id,
          quantity, min_stock, cost_price, sell_price, unit_price
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        name.trim(),
        code,
        code,
        description?.trim() || '',
        brand?.trim() || '',
        size?.trim() || '',
        color?.trim() || '',
        category_id || null,
        qty,
        min_stock ?? 1,
        cost_price ?? 0,
        sell_price ?? 0,
        sell_price ?? 0
      );

    const productId = result.lastInsertRowid;
    db.prepare(
      `INSERT INTO stock_movements (product_id, type, quantity, note) VALUES (?, 'in', ?, ?)`
    ).run(productId, qty, 'Manual add — inventory');

    const product = db.prepare(productSelect + ' WHERE p.id = ?').get(productId);
    res.status(201).json(product);
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'This barcode is already registered' });
    }
    throw err;
  }
});

router.post('/receive', (req, res) => {
  const {
    barcode,
    name,
    description,
    brand,
    size,
    color,
    category_id,
    quantity = 1,
    min_stock,
    cost_price,
    sell_price,
  } = req.body;

  const code = barcode?.trim();
  if (!code) {
    return res.status(400).json({ error: 'Barcode is required' });
  }

  const existing = findByBarcode(code);

  if (existing) {
    const qty = Number(quantity) || 1;
    const transaction = db.transaction(() => {
      db.prepare(
        `UPDATE products SET quantity = quantity + ?, updated_at = datetime('now') WHERE id = ?`
      ).run(qty, existing.id);

      db.prepare(
        `INSERT INTO stock_movements (product_id, type, quantity, note) VALUES (?, 'in', ?, ?)`
      ).run(existing.id, qty, 'Barcode scan — stock received');

      return db.prepare(productSelect + ' WHERE p.id = ?').get(existing.id);
    });

    return res.json({ action: 'stock_added', product: transaction(), added: qty });
  }

  if (!name?.trim()) {
    return res.status(404).json({
      error: 'new_barcode',
      message: 'Barcode not registered. Please enter dress details.',
      barcode: code,
    });
  }

  try {
    const result = db
      .prepare(
        `INSERT INTO products (
          name, sku, barcode, description, brand, size, color, category_id,
          quantity, min_stock, cost_price, sell_price, unit_price
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        name.trim(),
        code,
        code,
        description?.trim() || '',
        brand?.trim() || '',
        size?.trim() || '',
        color?.trim() || '',
        category_id || null,
        quantity ?? 1,
        min_stock ?? 1,
        cost_price ?? 0,
        sell_price ?? 0,
        sell_price ?? 0
      );

    const productId = result.lastInsertRowid;
    db.prepare(
      `INSERT INTO stock_movements (product_id, type, quantity, note) VALUES (?, 'in', ?, ?)`
    ).run(productId, quantity ?? 1, 'Barcode scan — new dress registered');

    const product = db.prepare(productSelect + ' WHERE p.id = ?').get(productId);
    res.status(201).json({ action: 'registered', product });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'This barcode is already registered' });
    }
    throw err;
  }
});

router.put('/:id', (req, res) => {
  const {
    name,
    barcode,
    description,
    brand,
    size,
    color,
    category_id,
    quantity,
    min_stock,
    cost_price,
    sell_price,
  } = req.body;

  const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Dress not found' });
  }

  const code = barcode?.trim();
  if (!name?.trim()) {
    return res.status(400).json({ error: 'Dress name is required' });
  }
  if (!code) {
    return res.status(400).json({ error: 'Barcode is required' });
  }

  const qty = quantity != null ? Number(quantity) : null;
  if (qty != null && (Number.isNaN(qty) || qty < 0)) {
    return res.status(400).json({ error: 'Quantity cannot be negative' });
  }

  try {
    db.prepare(
      `UPDATE products SET
        name = ?, sku = ?, barcode = ?, description = ?, brand = ?, size = ?, color = ?,
        category_id = ?, quantity = COALESCE(?, quantity), min_stock = ?, cost_price = ?, sell_price = ?, unit_price = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      name.trim(),
      code,
      code,
      description?.trim() || '',
      brand?.trim() || '',
      size?.trim() || '',
      color?.trim() || '',
      category_id || null,
      qty,
      min_stock ?? 1,
      cost_price ?? 0,
      sell_price ?? 0,
      sell_price ?? 0,
      req.params.id
    );

    const product = db.prepare(productSelect + ' WHERE p.id = ?').get(req.params.id);
    res.json(product);
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'This barcode is already in use' });
    }
    throw err;
  }
});

router.delete('/:id', (req, res) => {
  const product = db.prepare('SELECT id, name FROM products WHERE id = ?').get(req.params.id);
  if (!product) {
    return res.status(404).json({ error: 'Dress not found' });
  }

  const saleCount = db
    .prepare('SELECT COUNT(*) as count FROM sales WHERE product_id = ?')
    .get(product.id).count;

  if (saleCount > 0) {
    return res.status(409).json({
      error: `Cannot delete "${product.name}" — it has ${saleCount} sale record(s). Sales history must be kept.`,
    });
  }

  try {
    const result = db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Dress not found' });
    }
    res.status(204).send();
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
      return res.status(409).json({
        error: `Cannot delete "${product.name}" — it is linked to existing records.`,
      });
    }
    throw err;
  }
});

router.get('/export/excel', async (req, res) => {
  try {
    const { search, low_stock, size, color, category_id } = req.query;
    let sql = productSelect + ' WHERE 1=1';
    const params = [];

    if (search) {
      sql += ' AND (p.name LIKE ? OR p.barcode LIKE ? OR p.sku LIKE ? OR p.brand LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }
    if (low_stock === 'true') {
      sql += ' AND p.quantity <= p.min_stock';
    }
    if (size) {
      sql += ' AND p.size = ?';
      params.push(size);
    }
    if (color) {
      sql += ' AND p.color = ?';
      params.push(color);
    }
    if (category_id) {
      sql += ' AND p.category_id = ?';
      params.push(category_id);
    }

    sql += ' ORDER BY p.name, p.size, p.color';
    const products = db.prepare(sql).all(...params);

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Products');

    worksheet.columns = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Name', key: 'name', width: 30 },
      { header: 'SKU', key: 'sku', width: 15 },
      { header: 'Barcode', key: 'barcode', width: 15 },
      { header: 'Brand', key: 'brand', width: 15 },
      { header: 'Size', key: 'size', width: 10 },
      { header: 'Color', key: 'color', width: 10 },
      { header: 'Category', key: 'category_name', width: 15 },
      { header: 'Quantity', key: 'quantity', width: 10 },
      { header: 'Min Stock', key: 'min_stock', width: 10 },
      { header: 'Cost Price', key: 'cost_price', width: 12 },
      { header: 'Sell Price', key: 'sell_price', width: 12 },
      { header: 'Description', key: 'description', width: 30 },
      { header: 'Created At', key: 'created_at', width: 20 },
      { header: 'Updated At', key: 'updated_at', width: 20 },
    ];

    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' },
    };

    products.forEach(product => {
      worksheet.addRow({
        id: product.id,
        name: product.name,
        sku: product.sku,
        barcode: product.barcode,
        brand: product.brand,
        size: product.size,
        color: product.color,
        category_name: product.category_name || '',
        quantity: product.quantity,
        min_stock: product.min_stock,
        cost_price: product.cost_price,
        sell_price: product.sell_price,
        description: product.description,
        created_at: product.created_at,
        updated_at: product.updated_at,
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=products.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ error: 'Failed to export products' });
  }
});

module.exports = router;

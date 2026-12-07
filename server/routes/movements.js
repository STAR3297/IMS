const express = require('express');
const db = require('../db');
const ExcelJS = require('exceljs');

const router = express.Router();

router.get('/', (req, res) => {
  const { product_id, limit = 50 } = req.query;
  let sql = `
    SELECT m.*, p.name as product_name, p.sku
    FROM stock_movements m
    JOIN products p ON m.product_id = p.id
    WHERE 1=1
  `;
  const params = [];

  if (product_id) {
    sql += ' AND m.product_id = ?';
    params.push(product_id);
  }

  sql += ' ORDER BY m.created_at DESC LIMIT ?';
  params.push(Number(limit));

  const movements = db.prepare(sql).all(...params);
  res.json(movements);
});

router.post('/', (req, res) => {
  const { product_id, type, quantity, note } = req.body;

  if (!product_id || !type || !quantity || quantity <= 0) {
    return res.status(400).json({ error: 'Product, type, and positive quantity are required' });
  }
  if (!['in', 'out'].includes(type)) {
    return res.status(400).json({ error: 'Type must be "in" or "out"' });
  }

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(product_id);
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }

  if (type === 'out' && product.quantity < quantity) {
    return res.status(400).json({
      error: `Insufficient stock. Available: ${product.quantity}`,
    });
  }

  const adjust = type === 'in' ? quantity : -quantity;

  const transaction = db.transaction(() => {
    db.prepare(
      `UPDATE products SET quantity = quantity + ?, updated_at = datetime('now') WHERE id = ?`
    ).run(adjust, product_id);

    const result = db
      .prepare(
        `INSERT INTO stock_movements (product_id, type, quantity, note) VALUES (?, ?, ?, ?)`
      )
      .run(product_id, type, quantity, note?.trim() || '');

    return db
      .prepare(
        `SELECT m.*, p.name as product_name, p.sku
         FROM stock_movements m
         JOIN products p ON m.product_id = p.id
         WHERE m.id = ?`
      )
      .get(result.lastInsertRowid);
  });

  const movement = transaction();
  res.status(201).json(movement);
});

router.get('/export/excel', async (req, res) => {
  try {
    const { product_id, limit = 1000 } = req.query;
    let sql = `
      SELECT m.*, p.name as product_name, p.sku
      FROM stock_movements m
      JOIN products p ON m.product_id = p.id
      WHERE 1=1
    `;
    const params = [];

    if (product_id) {
      sql += ' AND m.product_id = ?';
      params.push(product_id);
    }

    sql += ' ORDER BY m.created_at DESC LIMIT ?';
    params.push(Number(limit));

    const movements = db.prepare(sql).all(...params);

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Stock Movements');

    worksheet.columns = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Product Name', key: 'product_name', width: 30 },
      { header: 'SKU', key: 'sku', width: 15 },
      { header: 'Type', key: 'type', width: 10 },
      { header: 'Quantity', key: 'quantity', width: 10 },
      { header: 'Note', key: 'note', width: 30 },
      { header: 'Created At', key: 'created_at', width: 20 },
    ];

    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' },
    };

    movements.forEach(movement => {
      worksheet.addRow({
        id: movement.id,
        product_name: movement.product_name,
        sku: movement.sku,
        type: movement.type,
        quantity: movement.quantity,
        note: movement.note,
        created_at: movement.created_at,
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=stock_movements.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ error: 'Failed to export stock movements' });
  }
});

module.exports = router;

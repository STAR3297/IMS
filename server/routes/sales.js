const express = require('express');
const db = require('../db');
const ExcelJS = require('exceljs');

const router = express.Router();

const productSelect = `
  SELECT p.*, c.name as category_name
  FROM products p
  LEFT JOIN categories c ON p.category_id = c.id
`;

function findByBarcode(barcode) {
  const code = barcode.trim();
  return db
    .prepare(productSelect + ' WHERE p.barcode = ? OR p.sku = ?')
    .get(code, code.toUpperCase());
}

router.get('/', (req, res) => {
  const { from, to, limit = 100 } = req.query;
  let sql = `
    SELECT s.*, p.name as product_name, p.size, p.color, p.brand
    FROM sales s
    JOIN products p ON s.product_id = p.id
    WHERE 1=1
  `;
  const params = [];

  if (from) {
    sql += ' AND date(s.sold_at) >= date(?)';
    params.push(from);
  }
  if (to) {
    sql += ' AND date(s.sold_at) <= date(?)';
    params.push(to);
  }

  sql += ' ORDER BY s.sold_at DESC LIMIT ?';
  params.push(Number(limit));

  const sales = db.prepare(sql).all(...params);

  let summarySql = `
    SELECT
      COUNT(*) as total_sales,
      COALESCE(SUM(quantity), 0) as items_sold,
      COALESCE(SUM(unit_sell * quantity), 0) as total_revenue,
      COALESCE(SUM(profit), 0) as total_profit
    FROM sales WHERE 1=1
  `;
  const summaryParams = [];
  if (from) {
    summarySql += ' AND date(sold_at) >= date(?)';
    summaryParams.push(from);
  }
  if (to) {
    summarySql += ' AND date(sold_at) <= date(?)';
    summaryParams.push(to);
  }

  const summary = db.prepare(summarySql).get(...summaryParams);
  res.json({ sales, summary });
});

router.get('/today', (_req, res) => {
  const summary = db
    .prepare(
      `SELECT
        COUNT(*) as total_sales,
        COALESCE(SUM(quantity), 0) as items_sold,
        COALESCE(SUM(unit_sell * quantity), 0) as total_revenue,
        COALESCE(SUM(profit), 0) as total_profit
       FROM sales WHERE date(sold_at) = date('now')`
    )
    .get();

  const recent = db
    .prepare(
      `SELECT s.*, p.name as product_name, p.size, p.color
       FROM sales s
       JOIN products p ON s.product_id = p.id
       WHERE date(s.sold_at) = date('now')
       ORDER BY s.sold_at DESC
       LIMIT 20`
    )
    .all();

  res.json({ summary, recent });
});

router.post('/checkout', (req, res) => {
  const { items = [], total_discount = 0, note } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cart is empty' });
  }

  const lineMap = new Map();
  for (const item of items) {
    const barcode = item.barcode?.trim();
    const qty = Number(item.quantity);
    if (!barcode || !qty || qty <= 0) continue;

    const product = findByBarcode(barcode);
    if (!product) {
      return res.status(404).json({ error: `No dress found for barcode ${barcode}` });
    }

    const existing = lineMap.get(product.id);
    if (existing) {
      existing.qty += qty;
    } else {
      lineMap.set(product.id, { product, qty });
    }
  }

  const lines = [...lineMap.values()];
  if (lines.length === 0) {
    return res.status(400).json({ error: 'Cart is empty' });
  }

  for (const line of lines) {
    if (line.product.quantity < line.qty) {
      return res.status(400).json({
        error: `Only ${line.product.quantity} left in stock for ${line.product.name}`,
        product: line.product,
      });
    }
  }

  const subtotal = lines.reduce((sum, line) => {
    const listPrice = line.product.sell_price || line.product.unit_price || 0;
    return sum + listPrice * line.qty;
  }, 0);

  const discountTotal = Math.min(Math.max(0, Number(total_discount) || 0), subtotal);
  const lineCount = lines.length;
  const equalShare = lineCount > 0 ? Math.floor((discountTotal / lineCount) * 100) / 100 : 0;

  const result = db.transaction(() => {
    const sales = [];
    let remainingDiscount = discountTotal;
    let totalProfit = 0;

    lines.forEach((line, index) => {
      const { product, qty } = line;
      const listPrice = product.sell_price || product.unit_price || 0;
      const lineSubtotal = listPrice * qty;

      let lineDiscount;
      if (index === lines.length - 1) {
        lineDiscount = Math.min(Math.round(remainingDiscount * 100) / 100, lineSubtotal);
      } else {
        lineDiscount = Math.min(equalShare, lineSubtotal, remainingDiscount);
        remainingDiscount -= lineDiscount;
      }

      const lineTotal = lineSubtotal - lineDiscount;
      const unitSell = Math.round((lineTotal / qty) * 100) / 100;
      const unitCost = product.cost_price || 0;
      const unitDiscount = Math.round((lineDiscount / qty) * 100) / 100;
      const profit = Math.round((unitSell - unitCost) * qty * 100) / 100;
      totalProfit += profit;

      db.prepare(
        `UPDATE products SET quantity = quantity - ?, updated_at = datetime('now') WHERE id = ?`
      ).run(qty, product.id);

      db.prepare(
        `INSERT INTO stock_movements (product_id, type, quantity, note) VALUES (?, 'out', ?, ?)`
      ).run(product.id, qty, note?.trim() || 'Sale');

      const insert = db
        .prepare(
          `INSERT INTO sales (product_id, barcode, quantity, unit_cost, unit_sell, list_price, discount, profit, note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          product.id,
          product.barcode || product.sku,
          qty,
          unitCost,
          unitSell,
          listPrice,
          unitDiscount,
          profit,
          note?.trim() || ''
        );

      const sale = db
        .prepare(
          `SELECT s.*, p.name as product_name, p.size, p.color, p.brand
           FROM sales s
           JOIN products p ON s.product_id = p.id
           WHERE s.id = ?`
        )
        .get(insert.lastInsertRowid);

      sales.push(sale);
    });

    return {
      sales,
      summary: {
        subtotal,
        total_discount: discountTotal,
        total: subtotal - discountTotal,
        total_profit: Math.round(totalProfit * 100) / 100,
        item_count: sales.reduce((n, s) => n + s.quantity, 0),
      },
    };
  })();

  res.status(201).json(result);
});

router.post('/', (req, res) => {
  const { barcode, quantity = 1, sell_price, discount = 0, note } = req.body;

  if (!barcode?.trim()) {
    return res.status(400).json({ error: 'Barcode is required' });
  }

  const qty = Number(quantity);
  if (!qty || qty <= 0) {
    return res.status(400).json({ error: 'Quantity must be at least 1' });
  }

  const product = findByBarcode(barcode);
  if (!product) {
    return res.status(404).json({ error: 'No dress found for this barcode' });
  }

  if (product.quantity < qty) {
    return res.status(400).json({
      error: `Only ${product.quantity} left in stock`,
      product,
    });
  }

  const unitCost = product.cost_price || 0;
  const listPrice = product.sell_price || product.unit_price || 0;
  const discountAmount = Math.max(0, Number(discount) || 0);

  if (discountAmount > listPrice) {
    return res.status(400).json({ error: 'Discount cannot be more than the sell price' });
  }

  const unitSell =
    sell_price != null ? Number(sell_price) : Math.max(0, listPrice - discountAmount);

  if (unitSell < 0) {
    return res.status(400).json({ error: 'Final price cannot be negative' });
  }

  const profit = (unitSell - unitCost) * qty;

  const transaction = db.transaction(() => {
    db.prepare(
      `UPDATE products SET quantity = quantity - ?, updated_at = datetime('now') WHERE id = ?`
    ).run(qty, product.id);

    db.prepare(
      `INSERT INTO stock_movements (product_id, type, quantity, note) VALUES (?, 'out', ?, ?)`
    ).run(product.id, qty, note?.trim() || 'Sale');

    const result = db
      .prepare(
        `INSERT INTO sales (product_id, barcode, quantity, unit_cost, unit_sell, list_price, discount, profit, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        product.id,
        product.barcode || product.sku,
        qty,
        unitCost,
        unitSell,
        listPrice,
        discountAmount,
        profit,
        note?.trim() || ''
      );

    const sale = db
      .prepare(
        `SELECT s.*, p.name as product_name, p.size, p.color, p.brand
         FROM sales s
         JOIN products p ON s.product_id = p.id
         WHERE s.id = ?`
      )
      .get(result.lastInsertRowid);

    const updatedProduct = db.prepare(productSelect + ' WHERE p.id = ?').get(product.id);
    return { sale, product: updatedProduct };
  });

  res.status(201).json(transaction());
});

router.get('/export/excel', async (req, res) => {
  try {
    const { from, to, limit = 1000 } = req.query;
    let sql = `
      SELECT s.*, p.name as product_name, p.size, p.color, p.brand
      FROM sales s
      JOIN products p ON s.product_id = p.id
      WHERE 1=1
    `;
    const params = [];

    if (from) {
      sql += ' AND date(s.sold_at) >= date(?)';
      params.push(from);
    }
    if (to) {
      sql += ' AND date(s.sold_at) <= date(?)';
      params.push(to);
    }

    sql += ' ORDER BY s.sold_at DESC LIMIT ?';
    params.push(Number(limit));

    const sales = db.prepare(sql).all(...params);

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Sales');

    worksheet.columns = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Product Name', key: 'product_name', width: 30 },
      { header: 'Barcode', key: 'barcode', width: 15 },
      { header: 'Brand', key: 'brand', width: 15 },
      { header: 'Size', key: 'size', width: 10 },
      { header: 'Color', key: 'color', width: 10 },
      { header: 'Quantity', key: 'quantity', width: 10 },
      { header: 'Unit Cost', key: 'unit_cost', width: 12 },
      { header: 'Unit Sell', key: 'unit_sell', width: 12 },
      { header: 'List Price', key: 'list_price', width: 12 },
      { header: 'Discount', key: 'discount', width: 12 },
      { header: 'Profit', key: 'profit', width: 12 },
      { header: 'Note', key: 'note', width: 30 },
      { header: 'Sold At', key: 'sold_at', width: 20 },
    ];

    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' },
    };

    sales.forEach(sale => {
      worksheet.addRow({
        id: sale.id,
        product_name: sale.product_name,
        barcode: sale.barcode,
        brand: sale.brand,
        size: sale.size,
        color: sale.color,
        quantity: sale.quantity,
        unit_cost: sale.unit_cost,
        unit_sell: sale.unit_sell,
        list_price: sale.list_price,
        discount: sale.discount,
        profit: sale.profit,
        note: sale.note,
        sold_at: sale.sold_at,
      });
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=sales.xlsx');

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ error: 'Failed to export sales' });
  }
});

module.exports = router;

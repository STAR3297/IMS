const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/', (_req, res) => {
  const stats = {
    total_dresses: db.prepare('SELECT COUNT(*) as count FROM products').get().count,
    total_items: db.prepare('SELECT COALESCE(SUM(quantity), 0) as total FROM products').get().total,
    low_stock_count: db
      .prepare('SELECT COUNT(*) as count FROM products WHERE quantity <= min_stock')
      .get().count,
    stock_value: db
      .prepare('SELECT COALESCE(SUM(quantity * cost_price), 0) as total FROM products')
      .get().total,
    retail_value: db
      .prepare(
        'SELECT COALESCE(SUM(quantity * COALESCE(sell_price, unit_price, 0)), 0) as total FROM products'
      )
      .get().total,
  };

  const today = db
    .prepare(
      `SELECT
        COUNT(*) as sales_count,
        COALESCE(SUM(quantity), 0) as items_sold,
        COALESCE(SUM(unit_sell * quantity), 0) as revenue,
        COALESCE(SUM(profit), 0) as profit
       FROM sales WHERE date(sold_at) = date('now')`
    )
    .get();

  const allTime = db
    .prepare(
      `SELECT
        COUNT(*) as sales_count,
        COALESCE(SUM(quantity), 0) as items_sold,
        COALESCE(SUM(unit_sell * quantity), 0) as revenue,
        COALESCE(SUM(profit), 0) as profit
       FROM sales`
    )
    .get();

  const low_stock = db
    .prepare(
      `SELECT p.*, c.name as category_name
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.quantity <= p.min_stock
       ORDER BY p.quantity ASC
       LIMIT 10`
    )
    .all();

  const recent_sales = db
    .prepare(
      `SELECT s.*, p.name as product_name, p.size, p.color
       FROM sales s
       JOIN products p ON s.product_id = p.id
       ORDER BY s.sold_at DESC
       LIMIT 10`
    )
    .all();

  res.json({ stats, today, allTime, low_stock, recent_sales });
});

module.exports = router;

import { useEffect, useState } from 'react';
import { api } from '../api';
import { formatINR } from '../utils/currency';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getDashboard().then(setData).catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="error-banner">{error}</div>;
  if (!data) return <p className="empty-state">Loading dashboard...</p>;

  const { stats, today, allTime, low_stock, recent_sales } = data;

  return (
    <>
      <header className="page-header">
        <h1>Dress Shop Dashboard</h1>
        <p>Your ladies dress inventory at a glance</p>
      </header>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="label">Dress Styles</div>
          <div className="value">{stats.total_dresses}</div>
        </div>
        <div className="stat-card">
          <div className="label">In Stock</div>
          <div className="value">{stats.total_items}</div>
        </div>
        <div className="stat-card warning">
          <div className="label">Low Stock</div>
          <div className="value">{stats.low_stock_count}</div>
        </div>
        <div className="stat-card highlight">
          <div className="label">Today's Profit</div>
          <div className="value profit-text">{formatINR(today.profit)}</div>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="label">Today's Sales</div>
          <div className="value">{today.sales_count}</div>
        </div>
        <div className="stat-card">
          <div className="label">Today's Revenue</div>
          <div className="value">{formatINR(today.revenue)}</div>
        </div>
        <div className="stat-card">
          <div className="label">Stock Value (Cost)</div>
          <div className="value">{formatINR(stats.stock_value)}</div>
        </div>
        <div className="stat-card">
          <div className="label">All-Time Profit</div>
          <div className="value profit-text">{formatINR(allTime.profit)}</div>
        </div>
      </div>

      <div className="card">
        <h2>Low Stock Dresses</h2>
        {low_stock.length === 0 ? (
          <p className="empty-state">All dresses are well stocked.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Dress</th>
                <th>Size</th>
                <th>Color</th>
                <th>Barcode</th>
                <th>Qty</th>
              </tr>
            </thead>
            <tbody>
              {low_stock.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{p.size}</td>
                  <td>{p.color}</td>
                  <td>{p.barcode || p.sku}</td>
                  <td><span className="badge low">{p.quantity}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h2>Recent Sales</h2>
        {recent_sales.length === 0 ? (
          <p className="empty-state">No sales yet. Go to Point of Sale to scan your first sale.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Dress</th>
                <th>Size</th>
                <th>Sold</th>
                <th>Profit</th>
              </tr>
            </thead>
            <tbody>
              {recent_sales.map((s) => (
                <tr key={s.id}>
                  <td>{new Date(s.sold_at + 'Z').toLocaleString()}</td>
                  <td>{s.product_name}</td>
                  <td>{s.size}</td>
                  <td>{formatINR(s.unit_sell)}</td>
                  <td className="profit-text">{formatINR(s.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

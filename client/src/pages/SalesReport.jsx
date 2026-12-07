import { useEffect, useState } from 'react';
import { api } from '../api';
import { formatINR } from '../utils/currency';

export default function SalesReport() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');

  const load = () => {
    const params = {};
    const today = new Date().toISOString().slice(0, 10);
    if (filter === 'today') {
      params.from = today;
      params.to = today;
    } else if (filter === 'week') {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      params.from = weekAgo.toISOString().slice(0, 10);
    } else if (filter === 'month') {
      const monthAgo = new Date();
      monthAgo.setMonth(monthAgo.getMonth() - 1);
      params.from = monthAgo.toISOString().slice(0, 10);
    }
    api.getSales(params).then(setData).catch((e) => setError(e.message));
  };

  const getExportParams = () => {
    const params = { limit: 1000 };
    const today = new Date().toISOString().slice(0, 10);
    if (filter === 'today') {
      params.from = today;
      params.to = today;
    } else if (filter === 'week') {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      params.from = weekAgo.toISOString().slice(0, 10);
    } else if (filter === 'month') {
      const monthAgo = new Date();
      monthAgo.setMonth(monthAgo.getMonth() - 1);
      params.from = monthAgo.toISOString().slice(0, 10);
    }
    return params;
  };

  useEffect(() => {
    load();
  }, [filter]);

  if (error) return <div className="error-banner">{error}</div>;
  if (!data) return <p className="empty-state">Loading sales report...</p>;

  const { sales, summary } = data;

  return (
    <>
      <header className="page-header">
        <h1>Sales & Profit Report</h1>
        <p>Track revenue and profit from dress sales</p>
      </header>

      <div className="toolbar">
        {['all', 'today', 'week', 'month'].map((f) => (
          <button
            key={f}
            className={`btn-secondary ${filter === f ? 'active-filter' : ''}`}
            onClick={() => setFilter(f)}
          >
            {f === 'all' ? 'All Time' : f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
        <button className="btn-primary" onClick={() => api.exportSales(getExportParams())}>
          Export Excel
        </button>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="label">Sales</div>
          <div className="value">{summary.total_sales}</div>
        </div>
        <div className="stat-card">
          <div className="label">Dresses Sold</div>
          <div className="value">{summary.items_sold}</div>
        </div>
        <div className="stat-card">
          <div className="label">Revenue</div>
          <div className="value">{formatINR(summary.total_revenue)}</div>
        </div>
        <div className="stat-card highlight">
          <div className="label">Total Profit</div>
          <div className="value profit-text">{formatINR(summary.total_profit)}</div>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {sales.length === 0 ? (
          <p className="empty-state">No sales recorded for this period.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Dress</th>
                <th>Barcode</th>
                <th>Size</th>
                <th>Color</th>
                <th>Cost</th>
                <th>Sold</th>
                <th>Discount</th>
                <th>Profit</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s.id}>
                  <td>{new Date(s.sold_at + 'Z').toLocaleString()}</td>
                  <td>{s.product_name}</td>
                  <td>{s.barcode}</td>
                  <td>{s.size}</td>
                  <td>{s.color}</td>
                  <td>{formatINR(s.unit_cost)}</td>
                  <td>{formatINR(s.unit_sell)}</td>
                  <td>{s.discount > 0 ? formatINR(s.discount) : '—'}</td>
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

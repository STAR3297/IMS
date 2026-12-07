import { useEffect, useState } from 'react';
import { api } from '../api';
import Modal from '../components/Modal';

export default function Movements() {
  const [movements, setMovements] = useState([]);
  const [products, setProducts] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ product_id: '', type: 'in', quantity: 1, note: '' });
  const [error, setError] = useState('');

  const load = () => {
    api.getMovements().then(setMovements).catch((e) => setError(e.message));
  };

  useEffect(() => {
    load();
    api.getProducts().then(setProducts);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.createMovement({
        ...form,
        product_id: Number(form.product_id),
        quantity: Number(form.quantity),
      });
      setModalOpen(false);
      setForm({ product_id: '', type: 'in', quantity: 1, note: '' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <header className="page-header">
        <h1>Stock In / Out</h1>
        <p>Record inventory movements</p>
      </header>

      {error && !modalOpen && <div className="error-banner">{error}</div>}

      <div className="toolbar">
        <button className="btn-secondary" onClick={() => api.exportMovements({ limit: 1000 })}>
          Export Excel
        </button>
        <button className="btn-primary" onClick={() => { setError(''); setModalOpen(true); }}>
          + Record Movement
        </button>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {movements.length === 0 ? (
          <p className="empty-state">No movements recorded yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Product</th>
                <th>SKU</th>
                <th>Type</th>
                <th>Quantity</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => (
                <tr key={m.id}>
                  <td>{new Date(m.created_at + 'Z').toLocaleString()}</td>
                  <td>{m.product_name}</td>
                  <td>{m.sku}</td>
                  <td>
                    <span className={`badge ${m.type}`}>{m.type.toUpperCase()}</span>
                  </td>
                  <td>{m.quantity}</td>
                  <td>{m.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {modalOpen && (
        <Modal title="Record Stock Movement" onClose={() => setModalOpen(false)}>
          {error && <div className="error-banner">{error}</div>}
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div>
                <label>Product *</label>
                <select
                  value={form.product_id}
                  onChange={(e) => setForm({ ...form, product_id: e.target.value })}
                  required
                >
                  <option value="">Select a product</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku}) — Qty: {p.quantity}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-grid two-col">
                <div>
                  <label>Type *</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                  >
                    <option value="in">Stock In</option>
                    <option value="out">Stock Out</option>
                  </select>
                </div>
                <div>
                  <label>Quantity *</label>
                  <input
                    type="number"
                    min="1"
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div>
                <label>Note</label>
                <input
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  placeholder="e.g. Purchase order #1234"
                />
              </div>
            </div>
            <div className="form-actions">
              <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Record
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

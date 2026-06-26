import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import Modal from '../components/Modal';
import ReceiveScanSection from '../components/ReceiveScanSection';
import { DRESS_COLORS, DRESS_SIZES, FABRIC_TYPES } from '../constants';
import { formatINR } from '../utils/currency';

const emptyForm = {
  name: '',
  barcode: '',
  brand: '',
  size: '',
  color: '',
  category_id: '',
  quantity: 1,
  cost_price: '',
  sell_price: '',
  description: '',
};

export default function ReceiveStock() {
  const [categories, setCategories] = useState([]);
  const [lastResult, setLastResult] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const handleScanRef = useRef(null);

  useEffect(() => {
    api.getCategories().then(setCategories);
  }, []);

  handleScanRef.current = async (barcode) => {
    setError('');
    setSuccess('');

    try {
      const result = await api.receiveStock({ barcode, quantity: 1 });
      setLastResult(result);
      setShowForm(false);
      if (result.action === 'stock_added') {
        setSuccess(`+1 stock added: ${result.product.name} (${result.product.size} / ${result.product.color})`);
      } else {
        setSuccess(`New dress registered: ${result.product.name}`);
      }
    } catch (err) {
      if (err.data?.error === 'new_barcode') {
        setForm({ ...emptyForm, barcode: err.data.barcode });
        setShowForm(true);
        setLastResult(null);
      } else {
        setError(err.message);
      }
    }
  };

  const handleScan = useCallback((barcode) => {
    handleScanRef.current?.(barcode);
  }, []);

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!form.name.trim()) {
      setError('Dress name is required');
      return;
    }
    if (form.cost_price === '' || Number.isNaN(Number(form.cost_price))) {
      setError('Enter a valid cost price');
      return;
    }
    if (form.sell_price === '' || Number.isNaN(Number(form.sell_price))) {
      setError('Enter a valid sell price');
      return;
    }

    try {
      const result = await api.receiveStock({
        ...form,
        category_id: form.category_id ? Number(form.category_id) : null,
        quantity: Number(form.quantity) || 1,
        cost_price: Number(form.cost_price) || 0,
        sell_price: Number(form.sell_price) || 0,
      });
      setLastResult(result);
      setShowForm(false);
      setForm(emptyForm);
      setSuccess(`Registered: ${result.product.name} — ${result.product.quantity} in stock`);
    } catch (err) {
      setError(err.message);
    }
  };

  const fabricCategories = categories
    .filter((c) => FABRIC_TYPES.includes(c.name))
    .sort((a, b) => FABRIC_TYPES.indexOf(a.name) - FABRIC_TYPES.indexOf(b.name));

  return (
    <>
      <header className="page-header">
        <h1>Scan to Add Stock</h1>
        <p>Use your USB barcode scanner to receive inventory or register a new item</p>
      </header>

      <ReceiveScanSection
        onScan={handleScan}
        placeholder="Enter dress barcode to add stock..."
        scannerEnabled={!showForm}
      />

      {error && !showForm && <div className="error-banner">{error}</div>}
      {success && <div className="success-banner">{success}</div>}

      {lastResult?.product && !showForm && (
        <div className="card dress-preview">
          <h2>Last Scanned</h2>
          <div className="dress-detail-grid">
            <div><span className="detail-label">Name</span><span>{lastResult.product.name}</span></div>
            <div><span className="detail-label">Barcode</span><span>{lastResult.product.barcode}</span></div>
            <div><span className="detail-label">Size</span><span>{lastResult.product.size || '—'}</span></div>
            <div><span className="detail-label">Color</span><span>{lastResult.product.color || '—'}</span></div>
            <div><span className="detail-label">In Stock</span><span className="badge ok">{lastResult.product.quantity}</span></div>
            <div><span className="detail-label">Cost</span><span>{formatINR(lastResult.product.cost_price)}</span></div>
            <div><span className="detail-label">Sell Price</span><span>{formatINR(lastResult.product.sell_price)}</span></div>
            <div><span className="detail-label">Profit/unit</span><span className="profit-text">
              {formatINR((lastResult.product.sell_price || 0) - (lastResult.product.cost_price || 0))}
            </span></div>
          </div>
        </div>
      )}

      {showForm && (
        <Modal title={`Register New Dress — ${form.barcode}`} onClose={() => setShowForm(false)}>
          {error && <div className="error-banner">{error}</div>}
          <form onSubmit={handleRegister} noValidate>
            <div className="form-grid two-col">
              <div>
                <label>Dress Name *</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Floral Summer Dress"
                />
              </div>
              <div>
                <label>Brand</label>
                <input
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                />
              </div>
              <div>
                <label>Size</label>
                <select value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })}>
                  <option value="">Select size</option>
                  {DRESS_SIZES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label>Color</label>
                <select value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })}>
                  <option value="">Select color</option>
                  {DRESS_COLORS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label>Fabric Type</label>
                <select
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                >
                  <option value="">Select fabric</option>
                  {fabricCategories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label>Quantity</label>
                <input
                  type="number"
                  min="1"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                />
              </div>
              <div>
                <label>Cost Price (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.cost_price}
                  onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
                />
              </div>
              <div>
                <label>Sell Price (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.sell_price}
                  onChange={(e) => setForm({ ...form, sell_price: e.target.value })}
                />
              </div>
            </div>
            <div className="form-actions">
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Register & Add Stock
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import Modal from '../components/Modal';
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
  min_stock: 1,
  cost_price: '',
  sell_price: '',
  description: '',
};

export default function Inventory() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [filterSize, setFilterSize] = useState('');
  const [filterColor, setFilterColor] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(() => {
    const params = {};
    if (search) params.search = search;
    if (lowStockOnly) params.low_stock = 'true';
    if (filterSize) params.size = filterSize;
    if (filterColor) params.color = filterColor;
    api.getProducts(params).then(setProducts).catch((e) => setError(e.message));
  }, [search, lowStockOnly, filterSize, filterColor]);

  useEffect(() => {
    api.getCategories().then(setCategories);
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setError('');
    setSuccess('');
    setModalOpen(true);
  };

  const openEdit = (product) => {
    setEditing(product);
    setForm({
      name: product.name,
      barcode: product.barcode || product.sku,
      brand: product.brand || '',
      size: product.size || '',
      color: product.color || '',
      category_id: product.category_id != null ? String(product.category_id) : '',
      quantity: product.quantity,
      min_stock: product.min_stock,
      cost_price: product.cost_price || 0,
      sell_price: product.sell_price || product.unit_price || 0,
      description: product.description || '',
    });
    setError('');
    setSuccess('');
    setModalOpen(true);
  };

  const validateForm = () => {
    if (!form.name.trim()) return 'Dress name is required';
    if (!form.barcode.trim()) return 'Barcode is required';
    if (form.cost_price === '' || Number.isNaN(Number(form.cost_price))) return 'Enter a valid cost price';
    if (Number(form.cost_price) < 0) return 'Cost price cannot be negative';
    if (form.sell_price === '' || Number.isNaN(Number(form.sell_price))) return 'Enter a valid sell price';
    if (Number(form.sell_price) < 0) return 'Sell price cannot be negative';
    if (!editing && (Number(form.quantity) || 0) < 1) return 'Quantity must be at least 1';
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      const payload = {
        name: form.name.trim(),
        barcode: form.barcode.trim(),
        brand: form.brand,
        size: form.size,
        color: form.color,
        description: form.description,
        category_id: form.category_id ? Number(form.category_id) : null,
        quantity: Number(form.quantity) || 0,
        min_stock: Number(form.min_stock) || 1,
        cost_price: Number(form.cost_price) || 0,
        sell_price: Number(form.sell_price) || 0,
      };

      if (editing) {
        await api.updateProduct(editing.id, payload);
        setSuccess(`Updated "${payload.name}"`);
      } else {
        await api.createProduct({ ...payload, quantity: Number(form.quantity) || 1 });
        setSuccess(`Added "${payload.name}" to inventory`);
        setSearch('');
        setFilterSize('');
        setFilterColor('');
        setLowStockOnly(false);
      }
      setModalOpen(false);
      setEditing(null);
      setForm(emptyForm);
      setError('');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (product) => {
    if (!confirm(`Delete "${product.name}" from inventory?`)) return;
    setError('');
    setSuccess('');
    try {
      await api.deleteProduct(product.id);
      load();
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
        <h1>Dress Inventory</h1>
        <p>All dresses organized by style, size, and color</p>
      </header>

      {error && !modalOpen && <div className="error-banner">{error}</div>}
      {success && !modalOpen && <div className="success-banner">{success}</div>}

      <div className="toolbar">
        <input
          type="search"
          placeholder="Search name, barcode, brand..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select value={filterSize} onChange={(e) => setFilterSize(e.target.value)} style={{ maxWidth: 120 }}>
          <option value="">All sizes</option>
          {DRESS_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={filterColor} onChange={(e) => setFilterColor(e.target.value)} style={{ maxWidth: 120 }}>
          <option value="">All colors</option>
          {DRESS_COLORS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
          <input type="checkbox" checked={lowStockOnly} onChange={(e) => setLowStockOnly(e.target.checked)} />
          Low stock
        </label>
        <button type="button" className="btn-secondary" onClick={() => api.exportProducts({ search, low_stock: lowStockOnly, size: filterSize, color: filterColor })}>
          Export Excel
        </button>
        <button type="button" className="btn-primary" onClick={openCreate}>+ Add Manually</button>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {products.length === 0 ? (
          <p className="empty-state">No dresses found. Scan barcodes in "Scan to Add Stock" to get started.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Dress</th>
                <th>Barcode</th>
                <th>Size</th>
                <th>Color</th>
                <th>Fabric</th>
                <th>Qty</th>
                <th>Cost</th>
                <th>Price</th>
                <th>Profit</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const profit = (p.sell_price || 0) - (p.cost_price || 0);
                return (
                  <tr key={p.id}>
                    <td>{p.name}{p.brand ? ` (${p.brand})` : ''}</td>
                    <td>{p.barcode || p.sku}</td>
                    <td>{p.size || '—'}</td>
                    <td>{p.color || '—'}</td>
                    <td>{p.category_name || '—'}</td>
                    <td>
                      <span className={`badge ${p.quantity <= p.min_stock ? 'low' : 'ok'}`}>
                        {p.quantity}
                      </span>
                    </td>
                    <td>{formatINR(p.cost_price)}</td>
                    <td>{formatINR(p.sell_price)}</td>
                    <td className="profit-text">{formatINR(profit)}</td>
                    <td className="actions-cell">
                      <button type="button" className="btn-secondary btn-sm" onClick={() => openEdit(p)}>Edit</button>
                      <button type="button" className="btn-danger btn-sm" onClick={() => handleDelete(p)}>Delete</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {modalOpen && (
        <Modal title={editing ? 'Edit Dress' : 'Add Dress'} onClose={() => { setModalOpen(false); setEditing(null); setError(''); }}>
          {error && <div className="error-banner">{error}</div>}
          <form onSubmit={handleSubmit} noValidate>
            <div className="form-grid two-col">
              <div>
                <label>Dress Name *</label>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label>Barcode *</label>
                <input value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} />
              </div>
              <div>
                <label>Brand</label>
                <input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
              </div>
              <div>
                <label>Fabric Type</label>
                <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
                  <option value="">Select fabric</option>
                  {fabricCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label>Size</label>
                <select value={form.size} onChange={(e) => setForm({ ...form, size: e.target.value })}>
                  <option value="">Select size</option>
                  {DRESS_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label>Color</label>
                <select value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })}>
                  <option value="">Select color</option>
                  {DRESS_COLORS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label>Cost Price (₹) *</label>
                <input type="number" step="0.01" min="0" value={form.cost_price}
                  onChange={(e) => setForm({ ...form, cost_price: e.target.value })} />
              </div>
              <div>
                <label>Sell Price (₹) *</label>
                <input type="number" step="0.01" min="0" value={form.sell_price}
                  onChange={(e) => setForm({ ...form, sell_price: e.target.value })} />
              </div>
              <div>
                <label>Quantity{editing ? '' : ' *'}</label>
                <input
                  type="number"
                  min="1"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                />
              </div>
              <div>
                <label>Min Stock Alert</label>
                <input type="number" min="0" value={form.min_stock}
                  onChange={(e) => setForm({ ...form, min_stock: e.target.value })} />
              </div>
            </div>
            <div className="form-actions">
              <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn-primary">{editing ? 'Save' : 'Add Dress'}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

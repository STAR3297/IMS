import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import SalesScanSection from '../components/SalesScanSection';
import { formatINR } from '../utils/currency';

function listPrice(product) {
  return product.sell_price || product.unit_price || 0;
}

function allocateCartTotals(cart, totalDiscount) {
  const lineCount = cart.length;
  const subtotal = cart.reduce((sum, line) => sum + listPrice(line.product) * line.quantity, 0);
  const discount = Math.min(Math.max(0, Number(totalDiscount) || 0), subtotal);
  const equalShare = lineCount > 0 ? Math.floor((discount / lineCount) * 100) / 100 : 0;
  let remaining = discount;

  const lines = cart.map((line, index, arr) => {
    const lineSubtotal = listPrice(line.product) * line.quantity;
    let lineDiscount;
    if (index === arr.length - 1) {
      lineDiscount = Math.min(Math.round(remaining * 100) / 100, lineSubtotal);
    } else {
      lineDiscount = Math.min(equalShare, lineSubtotal, remaining);
      remaining -= lineDiscount;
    }
    const lineTotal = lineSubtotal - lineDiscount;
    const profit = Math.round((lineTotal - (line.product.cost_price || 0) * line.quantity) * 100) / 100;
    return { ...line, lineSubtotal, lineDiscount, lineTotal, profit };
  });

  const totalProfit = lines.reduce((sum, line) => sum + line.profit, 0);
  return { subtotal, discount, total: subtotal - discount, totalProfit, lines };
}

export default function Sales() {
  const [cart, setCart] = useState([]);
  const [totalDiscount, setTotalDiscount] = useState('');
  const [sessionSales, setSessionSales] = useState([]);
  const [lastCheckout, setLastCheckout] = useState(null);
  const [error, setError] = useState('');
  const [todaySummary, setTodaySummary] = useState(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const handleScanRef = useRef(null);

  const totals = useMemo(
    () => allocateCartTotals(cart, totalDiscount),
    [cart, totalDiscount]
  );

  const sessionTotal = sessionSales.reduce((sum, s) => sum + s.profit, 0);
  const sessionRevenue = sessionSales.reduce((sum, s) => sum + s.unit_sell * s.quantity, 0);

  useEffect(() => {
    api.getTodaySales().then((data) => setTodaySummary(data.summary));
  }, [sessionSales]);

  const cartQtyFor = (productId) =>
    cart.find((line) => line.product.id === productId)?.quantity ?? 0;

  handleScanRef.current = async (barcode) => {
    setError('');
    setLastCheckout(null);
    try {
      const product = await api.getProductByBarcode(barcode);
      const inCart = cartQtyFor(product.id);

      if (product.quantity <= inCart) {
        setError(`Out of stock — ${product.name} (${product.quantity} available)`);
        return;
      }

      setCart((prev) => {
        const existing = prev.find((line) => line.product.id === product.id);
        if (existing) {
          return prev.map((line) =>
            line.product.id === product.id
              ? { ...line, product, quantity: line.quantity + 1 }
              : line
          );
        }
        return [...prev, { product, quantity: 1 }];
      });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleScan = useCallback((barcode) => {
    handleScanRef.current?.(barcode);
  }, []);

  const updateQuantity = (productId, delta) => {
    setError('');
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.product.id !== productId) return line;
          const nextQty = line.quantity + delta;
          if (nextQty <= 0) return null;
          if (nextQty > line.product.quantity) {
            setError(`Only ${line.product.quantity} in stock — ${line.product.name}`);
            return line;
          }
          return { ...line, quantity: nextQty };
        })
        .filter(Boolean)
    );
  };

  const removeFromCart = (productId) => {
    setError('');
    setCart((prev) => prev.filter((line) => line.product.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setTotalDiscount('');
    setError('');
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (totals.discount > totals.subtotal) {
      setError('Discount cannot be more than the subtotal');
      return;
    }

    setError('');
    setCheckingOut(true);
    try {
      const result = await api.createCheckout({
        items: cart.map((line) => ({
          barcode: line.product.barcode || line.product.sku,
          quantity: line.quantity,
        })),
        total_discount: totals.discount,
      });
      setLastCheckout(result);
      setSessionSales((prev) => [...result.sales, ...prev]);
      setCart([]);
      setTotalDiscount('');
    } catch (err) {
      const msg = err.message === 'Request failed' && err.data?.error
        ? err.data.error
        : err.message;
      setError(msg || 'Checkout failed — restart the server if this keeps happening');
    } finally {
      setCheckingOut(false);
    }
  };

  return (
    <>
      <header className="page-header">
        <h1>Point of Sale</h1>
        <p>Scan multiple dresses into the cart, apply a total discount, then checkout</p>
      </header>

      <SalesScanSection
        onScan={handleScan}
        placeholder="Scan dress barcode to add to cart..."
        scannerEnabled={!checkingOut}
      />

      {error && <div className="error-banner">{error}</div>}

      <div className="toolbar">
        <button className="btn-secondary" onClick={() => api.exportSales({ limit: 1000 })}>
          Export Sales
        </button>
      </div>

      {cart.length > 0 && (
        <div className="card sale-cart">
          <div className="sale-cart-header">
            <h2>Cart ({totals.lines.reduce((n, l) => n + l.quantity, 0)} items)</h2>
            <button type="button" className="btn-secondary btn-sm" onClick={clearCart}>
              Clear cart
            </button>
          </div>

          <div className="sale-cart-table-wrap">
            <table className="sale-cart-table">
              <thead>
                <tr>
                  <th>Dress</th>
                  <th>Size</th>
                  <th>Color</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Subtotal</th>
                  <th>Discount</th>
                  <th>Final</th>
                  <th>Profit</th>
                  <th aria-label="Remove" />
                </tr>
              </thead>
              <tbody>
                {totals.lines.map((line) => (
                  <tr key={line.product.id}>
                    <td>{line.product.name}</td>
                    <td>{line.product.size || '—'}</td>
                    <td>{line.product.color || '—'}</td>
                    <td>
                      <div className="qty-controls">
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() => updateQuantity(line.product.id, -1)}
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>
                        <span className="qty-value">{line.quantity}</span>
                        <button
                          type="button"
                          className="qty-btn"
                          onClick={() => updateQuantity(line.product.id, 1)}
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td>{formatINR(listPrice(line.product))}</td>
                    <td>{formatINR(line.lineSubtotal)}</td>
                    <td className="discount-text">
                      {line.lineDiscount > 0 ? `−${formatINR(line.lineDiscount)}` : '—'}
                    </td>
                    <td>{formatINR(line.lineTotal)}</td>
                    <td className="profit-text">{formatINR(line.profit)}</td>
                    <td>
                      <button
                        type="button"
                        className="btn-link danger"
                        onClick={() => removeFromCart(line.product.id)}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="sale-pricing">
            <div>
              <label>Total discount (₹)</label>
              <input
                type="number"
                min="0"
                step="1"
                max={totals.subtotal}
                value={totalDiscount}
                onChange={(e) => setTotalDiscount(e.target.value)}
                placeholder="0"
              />
              <p className="scan-hint">Split equally across cart lines — see each item&apos;s share below</p>
            </div>
            <div className="sale-price-summary">
              <div><span>Subtotal</span><strong>{formatINR(totals.subtotal)}</strong></div>
              {totals.discount > 0 && (
                <div><span>Discount</span><strong>−{formatINR(totals.discount)}</strong></div>
              )}
              <div><span>Total</span><strong>{formatINR(totals.total)}</strong></div>
              <div><span>Est. profit</span><strong className="profit-text">{formatINR(totals.totalProfit)}</strong></div>
            </div>
          </div>

          <div className="form-actions">
            <button type="button" className="btn-secondary" onClick={clearCart} disabled={checkingOut}>
              Cancel
            </button>
            <button type="button" className="btn-primary" onClick={handleCheckout} disabled={checkingOut}>
              {checkingOut ? 'Processing…' : `Checkout — ${formatINR(totals.total)}`}
            </button>
          </div>
        </div>
      )}

      {lastCheckout?.sales?.length > 0 && (
        <div className="card sale-flash">
          <div className="sale-flash-header">Sale Complete</div>
          <div className="sale-price-summary checkout-summary">
            <div><span>Items sold</span><strong>{lastCheckout.summary.item_count}</strong></div>
            <div><span>Total</span><strong>{formatINR(lastCheckout.summary.total)}</strong></div>
            {lastCheckout.summary.total_discount > 0 && (
              <div><span>Discount</span><strong>−{formatINR(lastCheckout.summary.total_discount)}</strong></div>
            )}
            <div><span>Profit</span><strong className="profit-text">{formatINR(lastCheckout.summary.total_profit)}</strong></div>
          </div>
          <div className="sale-cart-table-wrap" style={{ marginTop: '1rem' }}>
            <table className="sale-cart-table">
              <thead>
                <tr>
                  <th>Dress</th>
                  <th>Size</th>
                  <th>Color</th>
                  <th>Qty</th>
                  <th>Sold for</th>
                  <th>Discount</th>
                  <th>Profit</th>
                </tr>
              </thead>
              <tbody>
                {lastCheckout.sales.map((s) => (
                  <tr key={s.id}>
                    <td>{s.product_name}</td>
                    <td>{s.size || '—'}</td>
                    <td>{s.color || '—'}</td>
                    <td>{s.quantity}</td>
                    <td>{formatINR(s.unit_sell * s.quantity)}</td>
                    <td className="discount-text">
                      {s.discount > 0 ? `−${formatINR(s.discount * s.quantity)}` : '—'}
                    </td>
                    <td className="profit-text">{formatINR(s.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="label">This Session</div>
          <div className="value">{sessionSales.length} sold</div>
        </div>
        <div className="stat-card">
          <div className="label">Session Revenue</div>
          <div className="value">{formatINR(sessionRevenue)}</div>
        </div>
        <div className="stat-card highlight">
          <div className="label">Session Profit</div>
          <div className="value profit-text">{formatINR(sessionTotal)}</div>
        </div>
        {todaySummary && (
          <div className="stat-card">
            <div className="label">Today Total Profit</div>
            <div className="value profit-text">{formatINR(todaySummary.total_profit)}</div>
          </div>
        )}
      </div>

      {sessionSales.length > 0 && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <h2 style={{ padding: '1rem 1.25rem 0' }}>Session Sales</h2>
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Dress</th>
                <th>Size</th>
                <th>Color</th>
                <th>Price</th>
                <th>Discount</th>
                <th>Profit</th>
              </tr>
            </thead>
            <tbody>
              {sessionSales.map((s) => (
                <tr key={s.id}>
                  <td>{new Date(s.sold_at + 'Z').toLocaleTimeString()}</td>
                  <td>{s.product_name}</td>
                  <td>{s.size}</td>
                  <td>{s.color}</td>
                  <td>{formatINR(s.unit_sell * s.quantity)}</td>
                  <td>{s.discount > 0 ? formatINR(s.discount * s.quantity) : '—'}</td>
                  <td className="profit-text">{formatINR(s.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

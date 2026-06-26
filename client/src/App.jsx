import { useState } from 'react';
import Dashboard from './pages/Dashboard';
import ReceiveStock from './pages/ReceiveStock';
import Sales from './pages/Sales';
import Inventory from './pages/Inventory';
import SalesReport from './pages/SalesReport';

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊' },
  { id: 'receive', label: 'Scan to Add', icon: '📥' },
  { id: 'sales', label: 'Point of Sale', icon: '🛍️' },
  { id: 'inventory', label: 'Inventory', icon: '👗' },
  { id: 'report', label: 'Sales Report', icon: '💰' },
];

export default function App() {
  const [page, setPage] = useState('sales');

  const renderPage = () => {
    switch (page) {
      case 'dashboard': return <Dashboard />;
      case 'receive': return <ReceiveStock />;
      case 'sales': return <Sales />;
      case 'inventory': return <Inventory />;
      case 'report': return <SalesReport />;
      default: return <Sales />;
    }
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="logo">Dress Shop</div>
        {NAV.map((item) => (
          <button
            key={item.id}
            className={`nav-btn ${page === item.id ? 'active' : ''}`}
            onClick={() => setPage(item.id)}
          >
            <span>{item.icon}</span>
            {item.label}
          </button>
        ))}
      </aside>
      <main className="main">{renderPage()}</main>
    </div>
  );
}

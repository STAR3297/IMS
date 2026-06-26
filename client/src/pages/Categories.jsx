import { useEffect, useState } from 'react';
import { api } from '../api';

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    api.getCategories().then(setCategories).catch((e) => setError(e.message));
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setError('');
    try {
      await api.createCategory(name);
      setName('');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this category? Products will be unlinked.')) return;
    try {
      await api.deleteCategory(id);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <header className="page-header">
        <h1>Categories</h1>
        <p>Organize products into categories</p>
      </header>

      {error && <div className="error-banner">{error}</div>}

      <div className="card">
        <form onSubmit={handleAdd} className="toolbar" style={{ marginBottom: 0 }}>
          <input
            placeholder="New category name..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{ maxWidth: 300 }}
          />
          <button type="submit" className="btn-primary">
            Add Category
          </button>
        </form>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {categories.length === 0 ? (
          <p className="empty-state">No categories yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id}>
                  <td>{c.name}</td>
                  <td>{new Date(c.created_at + 'Z').toLocaleDateString()}</td>
                  <td>
                    <button className="btn-danger btn-sm" onClick={() => handleDelete(c.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

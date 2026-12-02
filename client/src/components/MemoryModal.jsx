import { useEffect, useState } from 'react';
import { X, Trash2 } from 'lucide-react';

export default function MemoryModal({ token, onClose }) {
  const [items, setItems] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const auth = { Authorization: `Bearer ${token}` };

  const load = async () => {
    try {
      const res = await fetch('/api/memory', { headers: auth });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Gagal memuat memori.');
      setItems(data.memories || []);
      setErr('');
    } catch (e) { setErr(e.message); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const call = async (url, opts) => {
    try {
      const res = await fetch(url, opts);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan.');
      await load();
    } catch (e) { setErr(e.message); }
  };

  const add = async () => {
    const content = text.trim();
    if (!content) return;
    setText('');
    await call('/api/memory', {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    });
  };

  const remove = (id) => call(`/api/memory?id=${id}`, { method: 'DELETE', headers: auth });

  const removeAll = () => {
    if (!window.confirm('Hapus semua memori?')) return;
    call('/api/memory?all=1', { method: 'DELETE', headers: auth });
  };

  return (
    <div className="mem-backdrop" onClick={onClose}>
      <div className="mem-modal" onClick={(e) => e.stopPropagation()}>
        <div className="mem-header">
          <div>
            <div className="mem-title">🧠 Memori Xell AI</div>
            <div className="mem-sub">Hal yang diingat AI tentang Anda di semua chat.</div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup"><X size={18} /></button>
        </div>
        <div className="mem-add">
          <input
            value={text}
            maxLength={160}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') add(); }}
            placeholder="Contoh: Saya mahasiswa teknik informatika"
          />
          <button type="button" onClick={add} disabled={!text.trim()}>Tambah</button>
        </div>
        {err && <div className="mem-err">{err}</div>}
        <div className="mem-list">
          {loading && <div className="mem-empty">Memuat...</div>}
          {!loading && items.length === 0 && (
            <div className="mem-empty">Belum ada memori. Coba chat: "nama saya ..." atau tambah manual di atas.</div>
          )}
          {items.map((m) => (
            <div className="mem-item" key={m.id}>
              <span>{m.content}</span>
              <button type="button" className="icon-btn" onClick={() => remove(m.id)} aria-label="Hapus"><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
        {items.length > 0 && (
          <button type="button" className="mem-clear" onClick={removeAll}>Hapus semua memori</button>
        )}
      </div>
    </div>
  );
}

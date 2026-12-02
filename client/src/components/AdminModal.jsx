import React, { useEffect, useState } from 'react';
import { X, Users, MessageSquare, Image as ImageIcon, RefreshCw } from 'lucide-react';

export default function AdminModal({ token, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/stats', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memuat statistik.');
      setData(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadStats(); }, []);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="admin-header">
          <h2>Panel Admin Xell AI</h2>
          <div className="admin-header-actions">
            <button type="button" className="icon-btn" onClick={loadStats} title="Muat ulang"><RefreshCw size={17} /></button>
            <button type="button" className="icon-btn" onClick={onClose}><X size={20} /></button>
          </div>
        </div>

        <div className="admin-body">
          {loading ? (
            <p className="admin-muted">Memuat data pengguna...</p>
          ) : error ? (
            <div className="auth-error">{error}</div>
          ) : (
            <>
              <div className="admin-stats-grid">
                <div className="stat-card"><Users size={16} /><strong>{data.summary.totalUsers}</strong><span>Total User</span></div>
                <div className="stat-card"><MessageSquare size={16} /><strong>{data.summary.todayChats}</strong><span>Chat Hari Ini</span></div>
                <div className="stat-card"><ImageIcon size={16} /><strong>{data.summary.todayImages}</strong><span>Gambar Hari Ini</span></div>
              </div>

              <h3 className="admin-section-title">Daftar Pengguna</h3>
              <div className="admin-list">
                {data.users.length === 0 ? <p className="admin-muted">Belum ada aktivitas.</p> : data.users.map((u) => (
                  <div key={u.email} className="admin-user-row">
                    <div className="admin-user-email">{u.email}</div>
                    <div className="admin-user-meta">
                      Hari ini: {u.todayChats} chat, {u.todayImages} gambar · Total: {u.totalChats + u.totalImages}
                    </div>
                  </div>
                ))}
              </div>

              <h3 className="admin-section-title">Aktivitas Terbaru</h3>
              <div className="admin-list">
                {data.recentLogs.map((log) => (
                  <div key={log.id} className="admin-log-row">
                    <div className="admin-log-top">
                      <span className={`log-badge ${log.action}`}>{log.action}</span>
                      <span className="admin-log-email">{log.user_email}</span>
                    </div>
                    <div className="admin-log-prompt">{log.prompt_preview || '-'}</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

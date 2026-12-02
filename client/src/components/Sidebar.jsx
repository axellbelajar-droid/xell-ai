import React, { useState } from 'react';
import {
  Plus, MessageSquare, Trash2, X, Sun, Moon, Search, Pencil, Check, Shield, LogOut,
} from 'lucide-react';
import { groupConversationsByDate } from '../utils/storage';

export default function Sidebar({
  conversations, activeId, isOpen, onClose, onNewChat, onSelectChat,
  onDeleteChat, onRenameChat, onClearAll, theme, onToggleTheme,
  userInfo, onOpenAdmin, onOpenMemory, onLogout,
}) {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [draftTitle, setDraftTitle] = useState('');

  const filtered = conversations.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return c.title.toLowerCase().includes(q) || c.messages.some((m) => m.content?.toLowerCase().includes(q));
  });
  const groups = groupConversationsByDate(filtered);

  const startRename = (e, conv) => { e.stopPropagation(); setEditingId(conv.id); setDraftTitle(conv.title); };
  const commitRename = (e, id) => {
    e?.stopPropagation();
    if (draftTitle.trim()) onRenameChat(id, draftTitle.trim());
    setEditingId(null);
  };

  return (
    <>
      {isOpen && <div className="sidebar-backdrop" onClick={onClose} />}
      <aside className={`sidebar ${isOpen ? 'open' : 'closed'}`}>
        <div className="sidebar-header">
          <button type="button" className="new-chat-btn" onClick={onNewChat}>
            <Plus size={18} /><span>Chat Baru</span>
          </button>
          <button type="button" className="icon-btn mobile-only" onClick={onClose} aria-label="Tutup">
            <X size={20} />
          </button>
        </div>

        <div className="sidebar-search-wrap">
          <Search size={14} className="sidebar-search-icon" />
          <input type="text" className="sidebar-search-input" placeholder="Cari riwayat chat..." value={search} onChange={(e) => setSearch(e.target.value)} />
          {search && <button type="button" className="search-clear-btn" onClick={() => setSearch('')}><X size={13} /></button>}
        </div>

        <div className="sidebar-history">
          {groups.length === 0 ? (
            <div className="empty-history"><MessageSquare size={22} /><p>{search ? 'Tidak ditemukan' : 'Belum ada riwayat'}</p></div>
          ) : (
            groups.map((group) => (
              <div key={group.label} className="history-group">
                <div className="history-group-label">{group.label}</div>
                {group.items.map((conv) => (
                  <div
                    key={conv.id}
                    className={`history-item ${conv.id === activeId ? 'active' : ''}`}
                    onClick={() => editingId !== conv.id && onSelectChat(conv.id)}
                    role="button" tabIndex={0}
                  >
                    <MessageSquare size={15} className="history-item-icon" />
                    {editingId === conv.id ? (
                      <input
                        type="text" className="rename-input" value={draftTitle} autoFocus
                        onClick={(e) => e.stopPropagation()} onChange={(e) => setDraftTitle(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') commitRename(e, conv.id); if (e.key === 'Escape') setEditingId(null); }}
                      />
                    ) : <span className="history-item-title">{conv.title}</span>}
                    <div className="history-item-actions">
                      {editingId === conv.id ? (
                        <button type="button" className="history-delete-btn" onClick={(e) => commitRename(e, conv.id)}><Check size={14} /></button>
                      ) : (
                        <>
                          <button type="button" className="history-delete-btn" onClick={(e) => startRename(e, conv)}><Pencil size={13} /></button>
                          <button type="button" className="history-delete-btn" onClick={(e) => { e.stopPropagation(); onDeleteChat(conv.id); }}><Trash2 size={13} /></button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>

        <div className="sidebar-footer">
          {userInfo?.isAdmin && (
            <button type="button" className="sidebar-action-btn admin-btn" onClick={onOpenAdmin}>
              <Shield size={16} /><span>Panel Admin (Cek User)</span>
            </button>
          )}
          {conversations.length > 0 && (
            <button type="button" className="sidebar-action-btn danger" onClick={onClearAll}>
              <Trash2 size={16} /><span>Hapus Semua Riwayat</span>
            </button>
          )}
          <button type="button" className="sidebar-action-btn" onClick={onToggleTheme}>
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            <span>{theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</span>
          </button>
          {userInfo && (
            <div className="sidebar-user-box">
              <div className="sidebar-user-info">
                <span className="sidebar-user-email">{userInfo.email}</span>
                <span className="sidebar-user-quota">
                  {userInfo.isAdmin ? 'Admin · Unlimited' : `Hari ini: ${userInfo.usedToday?.chat || 0}/${userInfo.limits?.chat || 30} chat`}
                </span>
              </div>
              <button type="button" className="icon-btn" onClick={onOpenMemory} title="Memori" aria-label="Memori">🧠</button>
              <button type="button" className="icon-btn" onClick={onLogout} title="Keluar"><LogOut size={16} /></button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

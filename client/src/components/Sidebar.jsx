import React from 'react';
import { Plus, MessageSquare, Trash2, X, Sun, Moon, Sparkles } from 'lucide-react';
import { groupConversationsByDate } from '../utils/storage';

export default function Sidebar({
  conversations,
  activeId,
  isOpen,
  onClose,
  onNewChat,
  onSelectChat,
  onDeleteChat,
  onClearAll,
  theme,
  onToggleTheme,
}) {
  const groups = groupConversationsByDate(conversations);

  return (
    <>
      {isOpen && <div className="sidebar-backdrop" onClick={onClose} />}
      <aside className={`sidebar ${isOpen ? 'open' : 'closed'}`}>
        <div className="sidebar-header">
          <button type="button" className="new-chat-btn" onClick={onNewChat}>
            <Plus size={18} />
            <span>Chat Baru</span>
          </button>
          <button type="button" className="icon-btn mobile-only" onClick={onClose} aria-label="Tutup">
            <X size={20} />
          </button>
        </div>

        <div className="sidebar-history">
          {groups.length === 0 ? (
            <div className="empty-history">
              <MessageSquare size={22} />
              <p>Belum ada riwayat percakapan</p>
            </div>
          ) : (
            groups.map((group) => (
              <div key={group.label} className="history-group">
                <div className="history-group-label">{group.label}</div>
                {group.items.map((conv) => (
                  <div
                    key={conv.id}
                    className={`history-item ${conv.id === activeId ? 'active' : ''}`}
                    onClick={() => onSelectChat(conv.id)}
                    role="button"
                    tabIndex={0}
                  >
                    <MessageSquare size={15} className="history-item-icon" />
                    <span className="history-item-title">{conv.title}</span>
                    <button
                      type="button"
                      className="history-delete-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteChat(conv.id);
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>

        <div className="sidebar-footer">
          {conversations.length > 0 && (
            <button type="button" className="sidebar-action-btn danger" onClick={onClearAll}>
              <Trash2 size={16} />
              <span>Hapus Semua Riwayat</span>
            </button>
          )}
          <button type="button" className="sidebar-action-btn" onClick={onToggleTheme}>
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            <span>{theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}</span>
          </button>
          <div className="sidebar-brand-footer">
            <div className="brand-badge">
              <Sparkles size={14} />
            </div>
            <div className="brand-meta">
              <span className="brand-name">Xell AI</span>
              <span className="brand-sub">Ditenagai Gemini API</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

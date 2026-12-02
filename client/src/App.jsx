import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createClient } from '@supabase/supabase-js';
import { PanelLeft, SquarePen, AlertCircle, Share2, ArrowDown, Shield } from 'lucide-react';
import Sidebar from './components/Sidebar';
import WelcomeScreen from './components/WelcomeScreen';
import ChatMessage from './components/ChatMessage';
import TypingIndicator from './components/TypingIndicator';
import ChatInput from './components/ChatInput';
import AuthScreen from './components/AuthScreen';
import AdminModal from './components/AdminModal';
import {
  loadConversations, saveConversations, loadTheme, saveTheme,
  loadMode, saveMode, createNewConversation,
} from './utils/storage';

const AI_MODES = [
  { id: 'default', label: 'Standar' },
  { id: 'casual', label: 'Santai' },
  { id: 'pro', label: 'Profesional' },
  { id: 'tutor', label: 'Guru' },
  { id: 'coder', label: 'Coding' },
];

export default function App() {
  const [supabase, setSupabase] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState(null);
  const [userInfo, setUserInfo] = useState(null);
  const [showAdmin, setShowAdmin] = useState(false);

  const [conversations, setConversations] = useState(() => loadConversations());
  const [activeId, setActiveId] = useState(() => {
    const saved = loadConversations();
    return saved.length > 0 ? [...saved].sort((a, b) => b.updatedAt - a.updatedAt)[0].id : null;
  });

  const [theme, setTheme] = useState(() => loadTheme());
  const [mode, setMode] = useState(() => loadMode());
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : false
  );
  const [input, setInput] = useState('');
  const [attachedImage, setAttachedImage] = useState(null);
  const [isImageGenMode, setIsImageGenMode] = useState(false);
  const [loadingText, setLoadingText] = useState('Xell AI sedang berpikir...');
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState('');
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  const abortControllerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const scrollAreaRef = useRef(null);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) || null,
    [conversations, activeId]
  );
  const messages = activeConversation?.messages || [];

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2400);
  };

  useEffect(() => {
    let sub;
    (async () => {
      try {
        const res = await fetch('/api/config');
        const cfg = await res.json();
        if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
          const client = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
          setSupabase(client);
          const { data } = await client.auth.getSession();
          setSession(data.session);
          sub = client.auth.onAuthStateChange((_ev, s) => setSession(s)).data.subscription;
        }
      } catch {}
      setAuthReady(true);
    })();
    return () => sub?.unsubscribe();
  }, []);

  const refreshMe = async (accessToken) => {
    if (!accessToken) return setUserInfo(null);
    try {
      const res = await fetch('/api/me', { headers: { Authorization: `Bearer ${accessToken}` } });
      if (res.ok) setUserInfo(await res.json());
    } catch {}
  };

  useEffect(() => { refreshMe(session?.access_token); }, [session?.access_token]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'dark' ? '#212121' : '#ffffff');
  }, [theme]);

  useEffect(() => { saveMode(mode); }, [mode]);
  useEffect(() => { saveConversations(conversations); }, [conversations]);
  useEffect(() => {
    if (!showScrollBtn) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading, isStreaming, messages[messages.length - 1]?.content]);

  const handleScroll = () => {
    const el = scrollAreaRef.current;
    if (!el) return;
    setShowScrollBtn(el.scrollHeight - el.scrollTop - el.clientHeight > 160);
  };

  const stopGeneration = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
    setIsStreaming(false);
  };

  const handleNewChat = () => {
    stopGeneration();
    setErrorMsg('');
    setAttachedImage(null);
    const newConv = createNewConversation();
    setConversations((prev) => [newConv, ...prev]);
    setActiveId(newConv.id);
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  const handleSelectChat = (id) => {
    if (id !== activeId) { stopGeneration(); setErrorMsg(''); setAttachedImage(null); setActiveId(id); }
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  const handleDeleteChat = (id) => {
    if (id === activeId) stopGeneration();
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== id);
      if (id === activeId) setActiveId(remaining.length > 0 ? remaining[0].id : null);
      return remaining;
    });
  };

  const handleRenameChat = (id, title) => {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)));
  };

  const handleClearAll = () => {
    if (!window.confirm('Hapus semua riwayat percakapan Xell AI?')) return;
    stopGeneration();
    setConversations([]);
    setActiveId(null);
    setErrorMsg('');
  };

  const handleLogout = async () => {
    stopGeneration();
    await supabase?.auth.signOut();
    setShowAdmin(false);
    setUserInfo(null);
  };

  const handleShareChat = async () => {
    if (!messages.length) return;
    const transcript = messages.filter((m) => m.content)
      .map((m) => `${m.role === 'user' ? 'Saya' : 'Xell AI'}:\n${m.content}`).join('\n\n---\n\n');
    try {
      if (navigator.share) await navigator.share({ title: activeConversation?.title || 'Chat Xell AI', text: transcript });
      else { await navigator.clipboard.writeText(transcript); notify('Seluruh percakapan disalin'); }
    } catch {}
  };

  const fetchAutoTitle = async (convId, firstPrompt) => {
    try {
      const res = await fetch('/api/title', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ message: firstPrompt || 'Analisis Gambar' }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.title) setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, title: data.title } : c)));
    } catch {}
  };

  const executeImageRequest = async (targetConvId, previousHistory, promptText) => {
    const userMsg = { id: `msg_${Date.now()}_u`, role: 'user', content: `/gambar ${promptText}` };
    const assistantMsgId = `msg_${Date.now()}_a`;
    const assistantPlaceholder = { id: assistantMsgId, role: 'assistant', content: '' };

    setConversations((prev) => prev.map((c) => c.id !== targetConvId ? c : {
      ...c, title: previousHistory.length === 0 ? `Gambar: ${promptText.slice(0, 28)}` : c.title,
      updatedAt: Date.now(), messages: [...previousHistory, userMsg, assistantPlaceholder],
    }));

    setLoadingText('Xell AI sedang melukis gambar...');
    setIsLoading(true);
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const res = await fetch('/api/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        signal: controller.signal,
        body: JSON.stringify({ prompt: promptText }),
      });
      const data = await res.json();
      if (!res.ok || !data?.imageUrl) throw new Error(data?.error || 'Gagal membuat gambar.');

      setConversations((prev) => prev.map((c) => c.id !== targetConvId ? c : {
        ...c, updatedAt: Date.now(),
        messages: c.messages.map((m) => m.id === assistantMsgId ? {
          ...m, generatedImage: data.imageUrl, imagePrompt: data.enhancedPrompt,
          imageProvider: data.provider, content: `Gambar selesai dibuat!\n*Prompt:* ${data.enhancedPrompt}`,
        } : m),
      }));
      refreshMe(session?.access_token);
    } catch (err) {
      if (err.name !== 'AbortError') setErrorMsg(err.message || 'Gagal membuat gambar.');
      setConversations((prev) => prev.map((c) => c.id !== targetConvId ? c : {
        ...c, messages: c.messages.filter((m) => m.id !== assistantMsgId),
      }));
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  const executeChatRequest = async (targetConvId, previousHistory, textToSend, imagePayload) => {
    const userMsg = { id: `msg_${Date.now()}_u`, role: 'user', content: textToSend, image: imagePayload || null };
    const assistantMsgId = `msg_${Date.now()}_a`;
    const assistantPlaceholder = { id: assistantMsgId, role: 'assistant', content: '' };

    setConversations((prev) => prev.map((conv) => {
      if (conv.id !== targetConvId) return conv;
      const isFirst = previousHistory.length === 0;
      const nextTitle = isFirst && conv.title === 'Chat Baru' ? (textToSend || 'Analisis Gambar').slice(0, 38) : conv.title;
      return { ...conv, title: nextTitle, updatedAt: Date.now(), messages: [...previousHistory, userMsg, assistantPlaceholder] };
    }));

    if (previousHistory.length === 0) fetchAutoTitle(targetConvId, textToSend);
    setLoadingText('Xell AI sedang berpikir...');
    setIsLoading(true);
    setIsStreaming(false);
    setShowScrollBtn(false);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        signal: controller.signal,
        body: JSON.stringify({
          message: textToSend, mode,
          image: imagePayload ? { data: imagePayload.data, mimeType: imagePayload.mimeType } : null,
          history: previousHistory.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Terjadi kesalahan pada server.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '', accumulatedText = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';
        for (const eventChunk of events) {
          for (const line of eventChunk.split('\n')) {
            if (!line.startsWith('data: ')) continue;
            const jsonStr = line.slice(6).trim();
            if (!jsonStr) continue;
            let parsed;
            try { parsed = JSON.parse(jsonStr); } catch { continue; }
            if (parsed.type === 'chunk' && parsed.text) {
              if (!accumulatedText) { setIsLoading(false); setIsStreaming(true); }
              accumulatedText += parsed.text;
              setConversations((prev) => prev.map((conv) => conv.id !== targetConvId ? conv : {
                ...conv, updatedAt: Date.now(),
                messages: conv.messages.map((m) => m.id === assistantMsgId ? { ...m, content: accumulatedText } : m),
              }));
            } else if (parsed.type === 'error') throw new Error(parsed.message || 'Gagal memproses respons.');
          }
        }
      }
      refreshMe(session?.access_token);
    } catch (err) {
      if (err.name !== 'AbortError') setErrorMsg(err.message || 'Tidak dapat terhubung ke server.');
      setConversations((prev) => prev.map((conv) => conv.id !== targetConvId ? conv : {
        ...conv, messages: conv.messages.filter((m) => !(m.id === assistantMsgId && !m.content.trim())),
      }));
    } finally {
      setIsLoading(false);
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const sendMessage = async (customText) => {
    const rawText = (typeof customText === 'string' ? customText : input).trim();
    const imgToSend = typeof customText === 'string' ? null : attachedImage;
    if ((!rawText && !imgToSend) || isLoading || isStreaming) return;

    const wantsImage = !imgToSend && (isImageGenMode || rawText.toLowerCase().startsWith('/gambar '));
    const cleanPrompt = rawText.replace(/^\/gambar\s+/i, '').trim();

    setErrorMsg('');
    if (typeof customText !== 'string') { setInput(''); setAttachedImage(null); if (isImageGenMode) setIsImageGenMode(false); }

    let targetConvId = activeId, previousHistory = [];
    if (!targetConvId || !activeConversation) {
      const newConv = createNewConversation();
      newConv.title = (cleanPrompt || 'Analisis Gambar').slice(0, 38);
      targetConvId = newConv.id;
      setConversations((prev) => [newConv, ...prev]);
      setActiveId(targetConvId);
    } else previousHistory = activeConversation.messages;

    if (wantsImage && cleanPrompt) await executeImageRequest(targetConvId, previousHistory, cleanPrompt);
    else await executeChatRequest(targetConvId, previousHistory, rawText, imgToSend);
  };

  const handleRegenerate = async () => {
    if (isLoading || isStreaming || messages.length < 2) return;
    const lastUserIdx = [...messages].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIdx === -1) return;
    const actualUserIdx = messages.length - 1 - lastUserIdx;
    const userMsg = messages[actualUserIdx];
    const historyBefore = messages.slice(0, actualUserIdx);
    setErrorMsg('');
    if (userMsg.content?.toLowerCase().startsWith('/gambar ')) {
      await executeImageRequest(activeId, historyBefore, userMsg.content.replace(/^\/gambar\s+/i, ''));

cat << 'EOF' >> ~/xell-ai/client/src/index.css

/* Login & Panel Admin */
.auth-screen {
  min-height: 100dvh; display: flex; align-items: center; justify-content: center;
  padding: 20px; background: var(--bg-main); color: var(--text-primary);
}
.auth-card {
  width: 100%; max-width: 380px; background: var(--bg-sidebar);
  border: 1px solid var(--border-subtle); border-radius: 20px; padding: 28px 22px; text-align: center;
}
.auth-logo {
  width: 52px; height: 52px; border-radius: 14px; background: var(--accent-soft);
  color: var(--accent); display: flex; align-items: center; justify-content: center; margin: 0 auto 14px;
}
.auth-title { margin: 0 0 6px; font-size: 21px; font-weight: 600; }
.auth-sub { margin: 0 0 20px; font-size: 13.5px; color: var(--text-secondary); }
.auth-form { display: flex; flex-direction: column; gap: 12px; }
.auth-field {
  display: flex; align-items: center; gap: 10px; padding: 11px 13px; border-radius: 12px;
  background: var(--bg-elevated); border: 1px solid var(--border-subtle); color: var(--text-secondary);
}
.auth-field input {
  flex: 1; border: none; outline: none; background: transparent; color: var(--text-primary); font-size: 14.5px;
}
.auth-error { padding: 9px 12px; border-radius: 10px; background: rgba(239,68,68,0.14); color: #fca5a5; font-size: 13px; text-align: left; }
.auth-info { padding: 9px 12px; border-radius: 10px; background: var(--accent-soft); color: var(--accent); font-size: 13px; text-align: left; }
.auth-submit-btn {
  padding: 12px; border-radius: 12px; border: none; background: var(--accent); color: #fff;
  font-size: 15px; font-weight: 600; cursor: pointer; display: flex; align-items: center; justify-content: center;
}
.auth-switch-btn {
  margin-top: 16px; background: transparent; border: none; color: var(--text-secondary); font-size: 13px; cursor: pointer; text-decoration: underline;
}
.spin { animation: spin 1s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.sidebar-action-btn.admin-btn { color: var(--accent); font-weight: 500; }
.sidebar-user-box {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 10px 8px 2px; border-top: 1px solid var(--border-subtle); margin-top: 4px;
}
.sidebar-user-info { display: flex; flex-direction: column; min-width: 0; }
.sidebar-user-email { font-size: 12.5px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sidebar-user-quota { font-size: 11px; color: var(--text-muted); }
.modal-backdrop {
  position: fixed; inset: 0; background: rgba(0,0,0,0.65); z-index: 80;
  display: flex; align-items: center; justify-content: center; padding: 14px;
}
.admin-modal {
  width: 100%; max-width: 540px; max-height: 85dvh; background: var(--bg-main);
  border: 1px solid var(--border-subtle); border-radius: 18px; display: flex; flex-direction: column; overflow: hidden;
}
.admin-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 14px 16px; border-bottom: 1px solid var(--border-subtle);
}
.admin-header h2 { margin: 0; font-size: 16.5px; }
.admin-header-actions { display: flex; gap: 4px; }
.admin-body { padding: 16px; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; }
.admin-stats-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.stat-card {
  background: var(--bg-elevated); border: 1px solid var(--border-subtle); border-radius: 12px;
  padding: 10px; display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center;
}
.stat-card strong { font-size: 18px; }
.stat-card span { font-size: 11px; color: var(--text-muted); }
.admin-section-title { margin: 4px 0 0; font-size: 13.5px; color: var(--text-secondary); }
.admin-list { display: flex; flex-direction: column; gap: 8px; }
.admin-user-row, .admin-log-row {
  background: var(--bg-sidebar); border: 1px solid var(--border-subtle); border-radius: 10px; padding: 10px 12px;
}
.admin-user-email { font-size: 13.5px; font-weight: 600; word-break: break-all; }
.admin-user-meta { font-size: 12px; color: var(--text-muted); margin-top: 3px; }
.admin-log-top { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; }
.log-badge {
  font-size: 10.5px; font-weight: 600; padding: 2px 7px; border-radius: 999px; text-transform: uppercase;
  background: var(--accent-soft); color: var(--accent);
}
.log-badge.image { background: rgba(168, 85, 247, 0.2); color: #d8b4fe; }
.admin-log-email { font-size: 12px; color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; }
.admin-log-prompt { font-size: 12.5px; color: var(--text-primary); }
.admin-muted { color: var(--text-muted); font-size: 13.5px; text-align: center; }

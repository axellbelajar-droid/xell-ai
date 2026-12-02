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
import MemoryModal from './components/MemoryModal';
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
  const [showMemory, setShowMemory] = useState(false);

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
    const carriedDoc = imagePayload || [...previousHistory].reverse().find((m) => m.role === 'user' && m.image?.data && m.image?.mimeType && !m.image.mimeType.startsWith('image/'))?.image || null;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
        signal: controller.signal,
        body: JSON.stringify({
          message: textToSend, mode,
          image: carriedDoc ? { data: carriedDoc.data, mimeType: carriedDoc.mimeType } : null,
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
    } else await executeChatRequest(activeId, historyBefore, userMsg.content, userMsg.image || null);
  };

  const handleEditUserMessage = (idx) => {
    if (isLoading || isStreaming) return;
    const targetMsg = messages[idx];
    if (!targetMsg) return;
    setInput(targetMsg.content || '');
    setAttachedImage(targetMsg.image || null);
    setConversations((prev) => prev.map((c) => (c.id === activeId ? { ...c, messages: messages.slice(0, idx) } : c)));
    notify('Ubah pesan Anda lalu kirim ulang');
  };

  if (!authReady) return <div className="auth-screen"><p className="admin-muted">Memuat Xell AI...</p></div>;
  if (!supabase) return <div className="auth-screen"><div className="auth-card"><p>Variabel SUPABASE_URL & SUPABASE_ANON_KEY belum diisi di Vercel.</p></div></div>;
  if (!session) return <AuthScreen supabase={supabase} />;

  return (
    <div className="app-layout">
      <Sidebar
        conversations={conversations} activeId={activeId} isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)} onNewChat={handleNewChat}
        onSelectChat={handleSelectChat} onDeleteChat={handleDeleteChat}
        onRenameChat={handleRenameChat} onClearAll={handleClearAll}
        theme={theme} onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        userInfo={userInfo} onOpenAdmin={() => { setShowAdmin(true); if (window.innerWidth < 768) setIsSidebarOpen(false); }}
        onOpenMemory={() => { setShowMemory(true); if (window.innerWidth < 768) setIsSidebarOpen(false); }}
        onLogout={handleLogout}
      />
      <main className="chat-main">
        <header className="topbar">
          <div className="topbar-left">
            <button type="button" className="icon-btn" onClick={() => setIsSidebarOpen((o) => !o)}><PanelLeft size={20} /></button>
            <span className="topbar-title">Xell AI</span>
            <select className="mode-select" value={mode} onChange={(e) => { setMode(e.target.value); notify(`Mode: ${AI_MODES.find((m) => m.id === e.target.value)?.label}`); }}>
              {AI_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </div>
          <div className="topbar-right">
            {userInfo?.isAdmin && (
              <button type="button" className="icon-btn" onClick={() => setShowAdmin(true)} title="Panel Admin"><Shield size={18} /></button>
            )}
            {messages.length > 0 && (
              <button type="button" className="icon-btn" onClick={handleShareChat} title="Bagikan"><Share2 size={18} /></button>
            )}
            <button type="button" className="icon-btn" onClick={handleNewChat} title="Chat Baru"><SquarePen size={20} /></button>
          </div>
        </header>

        {toast && <div className="toast-pill">{toast}</div>}

        <div className="messages-scroll" ref={scrollAreaRef} onScroll={handleScroll}>
          {messages.length === 0 ? (
            <WelcomeScreen onPickPrompt={(prompt) => sendMessage(prompt)} />
          ) : (
            <div className="messages-list">
              {messages.map((msg, idx) => {
                const isLastAssistant = msg.role === 'assistant' && idx === messages.length - 1;
                if (isLastAssistant && isLoading && !msg.content && !msg.generatedImage) {
                  return <TypingIndicator key={msg.id} label={loadingText} />;
                }
                if (!msg.content && !msg.generatedImage && msg.role === 'assistant') return null;
                return (
                  <ChatMessage
                    key={msg.id} message={msg} isStreaming={isLastAssistant && isStreaming}
                    isLastAssistant={isLastAssistant} isBusy={isLoading || isStreaming}
                    onRegenerate={handleRegenerate} onEdit={msg.role === 'user' ? () => handleEditUserMessage(idx) : undefined}
                  />
                );
              })}
              {errorMsg && <div className="error-banner" role="alert"><AlertCircle size={18} /><span>{errorMsg}</span></div>}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {showScrollBtn && (
          <button type="button" className="scroll-bottom-btn" onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}>
            <ArrowDown size={18} />
          </button>
        )}

        <ChatInput
          value={input} onChange={setInput} image={attachedImage} onImageChange={setAttachedImage}
          isImageGenMode={isImageGenMode} onToggleImageGen={() => setIsImageGenMode((v) => !v)}
          onSend={() => sendMessage()} onStop={stopGeneration} isBusy={isLoading || isStreaming} onNotify={notify}
        />
      </main>
      {showAdmin && session?.access_token && <AdminModal token={session.access_token} onClose={() => setShowAdmin(false)} />}
      {showMemory && session?.access_token && <MemoryModal token={session.access_token} onClose={() => setShowMemory(false)} />}
    </div>
  );
}

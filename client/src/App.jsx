import React, { useState, useEffect, useRef, useMemo } from 'react';
import { PanelLeft, SquarePen, AlertCircle, Share2, ArrowDown } from 'lucide-react';
import Sidebar from './components/Sidebar';
import WelcomeScreen from './components/WelcomeScreen';
import ChatMessage from './components/ChatMessage';
import TypingIndicator from './components/TypingIndicator';
import ChatInput from './components/ChatInput';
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
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'dark' ? '#212121' : '#ffffff');
  }, [theme]);

  useEffect(() => { saveMode(mode); }, [mode]);
  useEffect(() => { saveConversations(conversations); }, [conversations]);

  useEffect(() => {
    if (!showScrollBtn) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isLoading, isStreaming, messages[messages.length - 1]?.content]);

  const handleScroll = () => {
    const el = scrollAreaRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBtn(distanceFromBottom > 160);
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
    if (id !== activeId) {
      stopGeneration();
      setErrorMsg('');
      setAttachedImage(null);
      setActiveId(id);
    }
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

  const handleShareChat = async () => {
    if (!messages.length) return;
    const transcript = messages
      .filter((m) => m.content)
      .map((m) => `${m.role === 'user' ? 'Saya' : 'Xell AI'}:\n${m.content}`)
      .join('\n\n---\n\n');
    try {
      if (navigator.share) {
        await navigator.share({ title: activeConversation?.title || 'Chat Xell AI', text: transcript });
      } else {
        await navigator.clipboard.writeText(transcript);
        notify('Seluruh percakapan disalin ke clipboard');
      }
    } catch {}
  };

  const fetchAutoTitle = async (convId, firstPrompt) => {
    try {
      const res = await fetch('/api/title', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: firstPrompt || 'Analisis Gambar' }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.title) {
        setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, title: data.title } : c)));
      }
    } catch {}
  };

  const executeChatRequest = async (targetConvId, previousHistory, textToSend, imagePayload) => {
    const userMsg = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      content: textToSend,
      image: imagePayload || null,
    };
    const assistantMsgId = `msg_${Date.now()}_a`;
    const assistantPlaceholder = { id: assistantMsgId, role: 'assistant', content: '' };

    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id !== targetConvId) return conv;
        const isFirst = previousHistory.length === 0;
        const nextTitle = isFirst && conv.title === 'Chat Baru'
          ? (textToSend || 'Analisis Gambar').slice(0, 38)
          : conv.title;
        return {
          ...conv,
          title: nextTitle,
          updatedAt: Date.now(),
          messages: [...previousHistory, userMsg, assistantPlaceholder],
        };
      })
    );

    if (previousHistory.length === 0) fetchAutoTitle(targetConvId, textToSend);

    setIsLoading(true);
    setIsStreaming(false);
    setShowScrollBtn(false);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: textToSend,
          mode,
          image: imagePayload ? { data: imagePayload.data, mimeType: imagePayload.mimeType } : null,
          history: previousHistory.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Terjadi kesalahan pada server Xell AI.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let accumulatedText = '';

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
              setConversations((prev) =>
                prev.map((conv) => conv.id !== targetConvId ? conv : {
                  ...conv,
                  updatedAt: Date.now(),
                  messages: conv.messages.map((m) =>
                    m.id === assistantMsgId ? { ...m, content: accumulatedText } : m
                  ),
                })
              );
            } else if (parsed.type === 'error') {
              throw new Error(parsed.message || 'Gagal memproses respons AI.');
            }
          }
        }
      }
    } catch (err) {
      if (err.name !== 'AbortError') setErrorMsg(err.message || 'Tidak dapat terhubung ke server.');
      setConversations((prev) =>
        prev.map((conv) => conv.id !== targetConvId ? conv : {
          ...conv,
          messages: conv.messages.filter((m) => !(m.id === assistantMsgId && !m.content.trim())),
        })
      );
    } finally {
      setIsLoading(false);
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const sendMessage = async (customText) => {
    const textToSend = (typeof customText === 'string' ? customText : input).trim();
    const imgToSend = typeof customText === 'string' ? null : attachedImage;
    if ((!textToSend && !imgToSend) || isLoading || isStreaming) return;

    setErrorMsg('');
    if (typeof customText !== 'string') {
      setInput('');
      setAttachedImage(null);
    }

    let targetConvId = activeId;
    let previousHistory = [];
    if (!targetConvId || !activeConversation) {
      const newConv = createNewConversation();
      newConv.title = (textToSend || 'Analisis Gambar').slice(0, 38);
      targetConvId = newConv.id;
      setConversations((prev) => [newConv, ...prev]);
      setActiveId(targetConvId);
    } else {
      previousHistory = activeConversation.messages;
    }
    await executeChatRequest(targetConvId, previousHistory, textToSend, imgToSend);
  };

  const handleRegenerate = async () => {
    if (isLoading || isStreaming || messages.length < 2) return;
    const lastUserIdx = [...messages].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIdx === -1) return;
    const actualUserIdx = messages.length - 1 - lastUserIdx;
    const userMsg = messages[actualUserIdx];
    const historyBefore = messages.slice(0, actualUserIdx);
    setErrorMsg('');
    await executeChatRequest(activeId, historyBefore, userMsg.content, userMsg.image || null);
  };

  const handleEditUserMessage = (idx) => {
    if (isLoading || isStreaming) return;
    const targetMsg = messages[idx];
    if (!targetMsg) return;
    setInput(targetMsg.content || '');
    setAttachedImage(targetMsg.image || null);
    setConversations((prev) =>
      prev.map((c) => (c.id === activeId ? { ...c, messages: messages.slice(0, idx) } : c))
    );
    notify('Ubah pesan Anda lalu kirim ulang');
  };

  return (
    <div className="app-layout">
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onNewChat={handleNewChat}
        onSelectChat={handleSelectChat}
        onDeleteChat={handleDeleteChat}
        onRenameChat={handleRenameChat}
        onClearAll={handleClearAll}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      />

      <main className="chat-main">
        <header className="topbar">
          <div className="topbar-left">
            <button type="button" className="icon-btn" onClick={() => setIsSidebarOpen((o) => !o)} aria-label="Riwayat">
              <PanelLeft size={20} />
            </button>
            <span className="topbar-title">Xell AI</span>
            <select
              className="mode-select"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value);
                notify(`Mode: ${AI_MODES.find((m) => m.id === e.target.value)?.label}`);
              }}
              aria-label="Pilih gaya bicara AI"
            >
              {AI_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </div>
          <div className="topbar-right">
            {messages.length > 0 && (
              <button type="button" className="icon-btn" onClick={handleShareChat} title="Bagikan obrolan" aria-label="Bagikan">
                <Share2 size={18} />
              </button>
            )}
            <button type="button" className="icon-btn" onClick={handleNewChat} title="Chat Baru" aria-label="Chat Baru">
              <SquarePen size={20} />
            </button>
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
                if (isLastAssistant && isLoading && !msg.content) return <TypingIndicator key={msg.id} />;
                if (!msg.content && msg.role === 'assistant') return null;
                return (
                  <ChatMessage
                    key={msg.id}
                    message={msg}
                    isStreaming={isLastAssistant && isStreaming}
                    isLastAssistant={isLastAssistant}
                    isBusy={isLoading || isStreaming}
                    onRegenerate={handleRegenerate}
                    onEdit={msg.role === 'user' ? () => handleEditUserMessage(idx) : undefined}
                  />
                );
              })}
              {errorMsg && (
                <div className="error-banner" role="alert">
                  <AlertCircle size={18} />
                  <span>{errorMsg}</span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {showScrollBtn && (
          <button
            type="button"
            className="scroll-bottom-btn"
            onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
            aria-label="Ke bawah"
          >
            <ArrowDown size={18} />
          </button>
        )}

        <ChatInput
          value={input}
          onChange={setInput}
          image={attachedImage}
          onImageChange={setAttachedImage}
          onSend={() => sendMessage()}
          onStop={stopGeneration}
          isBusy={isLoading || isStreaming}
          onNotify={notify}
        />
      </main>
    </div>
  );
}

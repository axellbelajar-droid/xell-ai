import React, { useState, useEffect, useRef, useMemo } from 'react';
import { PanelLeft, SquarePen, AlertCircle } from 'lucide-react';
import Sidebar from './components/Sidebar';
import WelcomeScreen from './components/WelcomeScreen';
import ChatMessage from './components/ChatMessage';
import TypingIndicator from './components/TypingIndicator';
import ChatInput from './components/ChatInput';
import {
  loadConversations,
  saveConversations,
  loadTheme,
  saveTheme,
  createNewConversation,
} from './utils/storage';

export default function App() {
  const [conversations, setConversations] = useState(() => loadConversations());
  const [activeId, setActiveId] = useState(() => {
    const saved = loadConversations();
    if (saved.length > 0) {
      return [...saved].sort((a, b) => b.updatedAt - a.updatedAt)[0].id;
    }
    return null;
  });

  const [theme, setTheme] = useState(() => loadTheme());
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : false
  );
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const abortControllerRef = useRef(null);
  const messagesEndRef = useRef(null);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) || null,
    [conversations, activeId]
  );

  const messages = activeConversation?.messages || [];

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#212121' : '#ffffff');
    }
  }, [theme]);

  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isLoading, isStreaming, messages[messages.length - 1]?.content]);

  const stopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
    setIsStreaming(false);
  };

  const handleNewChat = () => {
    stopGeneration();
    setErrorMsg('');
    const newConv = createNewConversation();
    setConversations((prev) => [newConv, ...prev]);
    setActiveId(newConv.id);
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  const handleSelectChat = (id) => {
    if (id === activeId) {
      if (window.innerWidth < 768) setIsSidebarOpen(false);
      return;
    }
    stopGeneration();
    setErrorMsg('');
    setActiveId(id);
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

  const handleClearAll = () => {
    if (!window.confirm('Hapus semua riwayat percakapan Xell AI?')) return;
    stopGeneration();
    setConversations([]);
    setActiveId(null);
    setErrorMsg('');
  };

  const fetchAutoTitle = async (convId, firstPrompt) => {
    try {
      const res = await fetch('/api/title', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: firstPrompt }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.title) {
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, title: data.title } : c))
        );
      }
    } catch {}
  };

  const sendMessage = async (customText) => {
    const textToSend = (typeof customText === 'string' ? customText : input).trim();
    if (!textToSend || isLoading || isStreaming) return;

    setErrorMsg('');
    if (typeof customText !== 'string') setInput('');

    let targetConvId = activeId;
    let previousHistory = [];
    let isFirstTurn = false;

    if (!targetConvId || !activeConversation) {
      const newConv = createNewConversation();
      newConv.title = textToSend.slice(0, 38) + (textToSend.length > 38 ? '...' : '');
      targetConvId = newConv.id;
      isFirstTurn = true;
      setConversations((prev) => [newConv, ...prev]);
      setActiveId(targetConvId);
    } else {
      previousHistory = activeConversation.messages;
      isFirstTurn = previousHistory.length === 0;
    }

    const userMsg = { id: `msg_${Date.now()}_u`, role: 'user', content: textToSend };
    const assistantMsgId = `msg_${Date.now()}_a`;
    const assistantPlaceholder = { id: assistantMsgId, role: 'assistant', content: '' };

    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id !== targetConvId) return conv;
        const nextTitle =
          isFirstTurn && conv.title === 'Chat Baru'
            ? textToSend.slice(0, 38) + (textToSend.length > 38 ? '...' : '')
            : conv.title;
        return {
          ...conv,
          title: nextTitle,
          updatedAt: Date.now(),
          messages: [...conv.messages, userMsg, assistantPlaceholder],
        };
      })
    );

    if (isFirstTurn) fetchAutoTitle(targetConvId, textToSend);

    setIsLoading(true);
    setIsStreaming(false);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: textToSend,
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
            try {
              parsed = JSON.parse(jsonStr);
            } catch {
              continue;
            }

            if (parsed.type === 'chunk' && parsed.text) {
              if (!accumulatedText) {
                setIsLoading(false);
                setIsStreaming(true);
              }
              accumulatedText += parsed.text;
              setConversations((prev) =>
                prev.map((conv) => {
                  if (conv.id !== targetConvId) return conv;
                  return {
                    ...conv,
                    updatedAt: Date.now(),
                    messages: conv.messages.map((m) =>
                      m.id === assistantMsgId ? { ...m, content: accumulatedText } : m
                    ),
                  };
                })
              );
            } else if (parsed.type === 'error') {
              throw new Error(parsed.message || 'Gagal memproses respons AI.');
            }
          }
        }
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        setErrorMsg(err.message || 'Tidak dapat terhubung ke server Xell AI.');
      }
      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== targetConvId) return conv;
          return {
            ...conv,
            messages: conv.messages.filter(
              (m) => !(m.id === assistantMsgId && !m.content.trim())
            ),
          };
        })
      );
    } finally {
      setIsLoading(false);
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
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
        onClearAll={handleClearAll}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      />
      <main className="chat-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setIsSidebarOpen((o) => !o)}
              aria-label="Riwayat"
            >
              <PanelLeft size={20} />
            </button>
            <span className="topbar-title">Xell AI</span>
          </div>
          <button type="button" className="icon-btn" onClick={handleNewChat} aria-label="Chat Baru">
            <SquarePen size={20} />
          </button>
        </header>

        <div className="messages-scroll">
          {messages.length === 0 ? (
            <WelcomeScreen onPickPrompt={(prompt) => sendMessage(prompt)} />
          ) : (
            <div className="messages-list">
              {messages.map((msg, idx) => {
                const isLastAssistant = msg.role === 'assistant' && idx === messages.length - 1;
                if (isLastAssistant && isLoading && !msg.content) {
                  return <TypingIndicator key={msg.id} />;
                }
                if (!msg.content && msg.role === 'assistant') return null;
                return (
                  <ChatMessage
                    key={msg.id}
                    message={msg}
                    isStreaming={isLastAssistant && isStreaming}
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

        <ChatInput
          value={input}
          onChange={setInput}
          onSend={() => sendMessage()}
          onStop={stopGeneration}
          isBusy={isLoading || isStreaming}
        />
      </main>
    </div>
  );
}

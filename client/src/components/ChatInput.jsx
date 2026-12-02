import React, { useRef, useEffect } from 'react';
import { ArrowUp, Square } from 'lucide-react';

export default function ChatInput({ value, onChange, onSend, onStop, isBusy }) {
  const textareaRef = useRef(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  const handleKeyDown = (e) => {
    const isDesktopPointer = window.matchMedia('(pointer: fine)').matches;
    if (e.key === 'Enter' && !e.shiftKey && isDesktopPointer) {
      e.preventDefault();
      if (!isBusy && value.trim()) onSend();
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isBusy) onStop();
    else if (value.trim()) onSend();
  };

  return (
    <div className="composer-area">
      <form className="composer-box" onSubmit={handleSubmit}>
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Tanya apa saja ke Xell AI..."
        />
        {isBusy ? (
          <button type="submit" className="send-btn stop-btn" aria-label="Hentikan">
            <Square size={16} fill="currentColor" />
          </button>
        ) : (
          <button type="submit" className="send-btn" disabled={!value.trim()} aria-label="Kirim">
            <ArrowUp size={18} strokeWidth={2.5} />
          </button>
        )}
      </form>
      <p className="composer-disclaimer">
        Xell AI dapat membuat kesalahan. Periksa kembali informasi penting.
      </p>
    </div>
  );
}

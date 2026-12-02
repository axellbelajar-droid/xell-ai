import React, { useRef, useEffect, useState } from 'react';
import { ArrowUp, Square, ImagePlus, Mic, MicOff, X, Palette } from 'lucide-react';
import { compressImageFile } from '../utils/image';
import { readDoc } from '../utils/doc';

export default function ChatInput({
  value, onChange, image, onImageChange, isImageGenMode, onToggleImageGen,
  onSend, onStop, isBusy, onNotify,
}) {
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const [isListening, setIsListening] = useState(false);

  const SpeechRecognition =
    typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = file.type.startsWith('image/') ? await compressImageFile(file) : await readDoc(file);
      onImageChange(compressed);
      if (isImageGenMode) onToggleImageGen();
      onNotify?.('Lampiran siap dikirim');
    } catch (err) {
      onNotify?.(err.message || 'Gagal memproses gambar');
    }
  };

  const toggleVoice = () => {
    if (!SpeechRecognition) return onNotify?.('Browser ini tidak mendukung input suara');
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = 'id-ID';
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) onChange((prev) => (prev ? `${prev.trim()} ${transcript}` : transcript));
    };
    rec.onerror = () => { setIsListening(false); onNotify?.('Suara tidak terdengar / izin ditolak'); };
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  const handleKeyDown = (e) => {
    const isDesktopPointer = window.matchMedia('(pointer: fine)').matches;
    if (e.key === 'Enter' && !e.shiftKey && isDesktopPointer) {
      e.preventDefault();
      if (!isBusy && (value.trim() || image)) onSend();
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isBusy) onStop();
    else if (value.trim() || image) onSend();
  };

  return (
    <div className="composer-area">
      {image && !image.previewUrl && (
        <div className="image-mode-banner">
          <span>📎 {image.name || 'Lampiran'}</span>
          <button type="button" onClick={() => onImageChange(null)} aria-label="Hapus"><X size={14} /></button>
        </div>
      )}
      {image?.previewUrl && (
        <div className="composer-image-preview">
          <img src={image.previewUrl} alt="Preview lampiran" />
          <button type="button" className="remove-image-btn" onClick={() => onImageChange(null)} aria-label="Hapus">
            <X size={14} />
          </button>
        </div>
      )}

      {isImageGenMode && (
        <div className="image-mode-banner">
          <Palette size={14} />
          <span>Mode Buat Gambar aktif — ketik deskripsi gambarnya</span>
          <button type="button" onClick={onToggleImageGen} aria-label="Tutup mode gambar"><X size={14} /></button>
        </div>
      )}

      <form className={`composer-box ${isImageGenMode ? 'image-mode-border' : ''}`} onSubmit={handleSubmit}>
        <input ref={fileInputRef} type="file" accept="image/*,application/pdf,.pdf,.txt,.md,.csv,.json,.js,.jsx,.py,.html,.css,.log" hidden onChange={handleFileChange} />

        <button
          type="button"
          className="composer-tool-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={isBusy}
          title="Kirim foto untuk dianalisis"
        >
          <ImagePlus size={19} />
        </button>

        <button
          type="button"
          className={`composer-tool-btn ${isImageGenMode ? 'active-tool' : ''}`}
          onClick={onToggleImageGen}
          disabled={isBusy}
          title="Buat gambar AI gratis"
        >
          <Palette size={19} />
        </button>

        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            isListening ? 'Mendengarkan suara Anda...' :
            isImageGenMode ? 'Contoh: Kucing pakai jaket astronot gaya anime...' :
            'Tanya apa saja atau ketik /gambar ...'
          }
        />

        {SpeechRecognition && !isBusy && (
          <button
            type="button"
            className={`composer-tool-btn ${isListening ? 'listening' : ''}`}
            onClick={toggleVoice}
            title="Ketik pakai suara"
          >
            {isListening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
        )}

        {isBusy ? (
          <button type="submit" className="send-btn stop-btn" aria-label="Hentikan">
            <Square size={16} fill="currentColor" />
          </button>
        ) : (
          <button type="submit" className="send-btn" disabled={!value.trim() && !image} aria-label="Kirim">
            <ArrowUp size={18} strokeWidth={2.5} />
          </button>
        )}
      </form>
      <p className="composer-disclaimer">Xell AI dapat membuat kesalahan. Periksa kembali informasi penting.</p>
    </div>
  );
}

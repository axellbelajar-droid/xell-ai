import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';

const MODES = [
  { id: 'default', icon: '✨', name: 'Standar', desc: 'Jawaban seimbang untuk semua kebutuhan' },
  { id: 'casual', icon: '😎', name: 'Santai', desc: 'Gaya ngobrol akrab, tidak kaku' },
  { id: 'pro', icon: '💼', name: 'Profesional', desc: 'Formal, rapi, dan langsung ke inti' },
  { id: 'tutor', icon: '🎓', name: 'Guru', desc: 'Menjelaskan langkah demi langkah' },
  { id: 'coder', icon: '💻', name: 'Coding', desc: 'Fokus kode, debugging, dan teknis' },
];

export default function ModeSelect({ value, onChange }) {
  const [pos, setPos] = useState(null);
  const btnRef = useRef(null);
  const current = MODES.find((m) => m.id === value) || MODES[0];

  const toggle = () => {
    if (pos) return setPos(null);
    const r = btnRef.current.getBoundingClientRect();
    const width = Math.min(290, window.innerWidth - 24);
    const left = Math.max(12, Math.min(r.left, window.innerWidth - width - 12));
    setPos({ top: r.bottom + 8, left, width });
  };

  return (
    <>
      <button type="button" ref={btnRef} className={`mode-pill ${pos ? 'open' : ''}`} onClick={toggle}>
        <span>{current.name}</span>
        <ChevronDown size={16} />
      </button>
      {pos && createPortal(
        <>
          <div className="mode-menu-backdrop" onClick={() => setPos(null)} />
          <div className="mode-menu" style={{ top: pos.top, left: pos.left, width: pos.width }}>
            {MODES.map((m) => (
              <button
                type="button" key={m.id}
                className={`mode-option ${m.id === current.id ? 'active' : ''}`}
                onClick={() => { onChange(m.id); setPos(null); }}
              >
                <span className="mode-option-icon">{m.icon}</span>
                <span className="mode-option-text">
                  <span className="mode-option-name">{m.name}</span>
                  <span className="mode-option-desc">{m.desc}</span>
                </span>
                {m.id === current.id && <Check size={18} />}
              </button>
            ))}
          </div>
        </>,
        document.body
      )}
    </>
  );
}

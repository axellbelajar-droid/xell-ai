import React from 'react';
import { Sparkles, Code2, Lightbulb, FileText, Compass } from 'lucide-react';

const STARTER_PROMPTS = [
  {
    icon: Lightbulb,
    title: 'Ide & Kreativitas',
    prompt: 'Berikan 5 ide bisnis digital modal kecil yang potensial di Indonesia.',
  },
  {
    icon: Code2,
    title: 'Bantu Coding',
    prompt: 'Buatkan contoh fungsi JavaScript untuk memformat angka menjadi Rupiah.',
  },
  {
    icon: FileText,
    title: 'Ringkas & Tulis',
    prompt: 'Buatkan template email lamaran kerja yang profesional dalam Bahasa Indonesia.',
  },
  {
    icon: Compass,
    title: 'Rencana Belajar',
    prompt: 'Susun jadwal belajar React dan Node.js selama 30 hari untuk pemula.',
  },
];

export default function WelcomeScreen({ onPickPrompt }) {
  return (
    <div className="welcome-container">
      <div className="welcome-logo">
        <Sparkles size={28} />
      </div>
      <h1 className="welcome-title">Apa yang bisa Xell AI bantu?</h1>
      <p className="welcome-subtitle">
        Tanyakan apa saja — mulai dari menulis, coding, belajar, hingga diskusi ide.
      </p>
      <div className="starter-grid">
        {STARTER_PROMPTS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.title}
              type="button"
              className="starter-card"
              onClick={() => onPickPrompt(item.prompt)}
            >
              <div className="starter-card-header">
                <Icon size={16} className="starter-icon" />
                <span>{item.title}</span>
              </div>
              <p className="starter-prompt">{item.prompt}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

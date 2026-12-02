import React from 'react';
import { Sparkles, Code2, Lightbulb, FileText, Camera } from 'lucide-react';

const STARTER_PROMPTS = [
  {
    icon: Lightbulb,
    title: 'Ide & Bisnis',
    prompt: 'Berikan 5 ide usaha sampingan modal kecil yang cocok untuk pelajar/mahasiswa di Indonesia.',
  },
  {
    icon: Code2,
    title: 'Bantu Coding',
    prompt: 'Buatkan fungsi JavaScript untuk validasi nomor HP Indonesia dan format +62.',
  },
  {
    icon: FileText,
    title: 'Tulis & Rapikan',
    prompt: 'Buatkan pesan WhatsApp izin tidak masuk kerja/kuliah yang sopan dan profesional.',
  },
  {
    icon: Camera,
    title: 'Analisis Foto',
    prompt: 'Jelaskan cara menggunakan fitur upload gambar di Xell AI untuk membaca catatan atau soal.',
  },
];

export default function WelcomeScreen({ onPickPrompt }) {
  return (
    <div className="welcome-container">
      <div className="welcome-logo"><Sparkles size={28} /></div>
      <h1 className="welcome-title">Apa yang bisa Xell AI bantu?</h1>
      <p className="welcome-subtitle">
        Bisa tanya lewat ketikan, suara, atau kirim foto langsung dari HP Anda.
      </p>
      <div className="starter-grid">
        {STARTER_PROMPTS.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.title} type="button" className="starter-card" onClick={() => onPickPrompt(item.prompt)}>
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

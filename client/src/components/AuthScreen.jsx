import React, { useState } from 'react';
import { Sparkles, Mail, Lock, Loader2 } from 'lucide-react';

export default function AuthScreen({ supabase }) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (!email.trim() || password.length < 6) {
      setError('Masukkan email valid dan password minimal 6 karakter.');
      return;
    }

    setLoading(true);
    try {
      if (isRegister) {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (err) throw err;
        if (!data.session) {
          setInfo('Akun dibuat! Cek email Anda untuk verifikasi sebelum login.');
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) throw err;
      }
    } catch (err) {
      const msg = err.message || '';
      if (msg.includes('Invalid login')) setError('Email atau password salah.');
      else if (msg.includes('already registered')) setError('Email ini sudah terdaftar. Silakan masuk.');
      else setError(msg || 'Gagal memproses akun.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-logo"><Sparkles size={26} /></div>
        <h1 className="auth-title">{isRegister ? 'Daftar ke Xell AI' : 'Masuk ke Xell AI'}</h1>
        <p className="auth-sub">
          {isRegister ? 'Buat akun gratis untuk mulai mengobrol dengan AI.' : 'Silakan masuk untuk melanjutkan percakapan.'}
        </p>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="auth-field">
            <Mail size={17} />
            <input
              type="email"
              placeholder="Alamat Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="auth-field">
            <Lock size={17} />
            <input
              type="password"
              placeholder="Password (min. 6 karakter)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && <div className="auth-error">{error}</div>}
          {info && <div className="auth-info">{info}</div>}

          <button type="submit" className="auth-submit-btn" disabled={loading}>
            {loading ? <Loader2 size={18} className="spin" /> : isRegister ? 'Daftar Sekarang' : 'Masuk'}
          </button>
        </form>

        <button
          type="button"
          className="auth-switch-btn"
          onClick={() => { setIsRegister((r) => !r); setError(''); setInfo(''); }}
        >
          {isRegister ? 'Sudah punya akun? Masuk di sini' : 'Belum punya akun? Daftar gratis'}
        </button>
      </div>
    </div>
  );
}

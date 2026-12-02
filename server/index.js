import dns from 'dns';
dns.setDefaultResultOrder('ipv4first');
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const PORT = Number(process.env.PORT) || 5000;

const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey ? new GoogleGenAI({ apiKey, httpOptions: { timeout: 25000 } }) : null;
const PRIMARY_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const MODEL_FALLBACKS = Array.from(
  new Set([PRIMARY_MODEL, 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-4-hydrogen'])
);

const MODE_PROMPTS = {
  default: 'Gunakan gaya bahasa Indonesia yang ramah, natural, jelas, terstruktur, dan langsung ke inti jawaban.',
  casual: 'Gunakan gaya bahasa Indonesia yang santai, akrab seperti teman ngobrol (boleh pakai aku/kamu), tetap sopan dan akurat.',
  pro: 'Gunakan bahasa Indonesia yang baku, profesional, rapi, objektif, dan cocok untuk keperluan kerja, bisnis, atau akademik.',
  tutor: 'Berperanlah sebagai guru yang sabar. Jelaskan konsep langkah demi langkah menggunakan analogi sederhana agar mudah dipahami pemula.',
  coder: 'Berperanlah sebagai Senior Software Engineer. Berikan solusi kode yang bersih, modern, aman, lengkap dengan penjelasan ringkas.',
};

function getSystemInstruction(mode = 'default') {
  const style = MODE_PROMPTS[mode] || MODE_PROMPTS.default;
  return `Kamu adalah Xell AI, asisten kecerdasan buatan yang cerdas dan membantu.
Aturan utama:
1. Bahasa utama adalah Bahasa Indonesia (kecuali pengguna meminta bahasa lain).
2. ${style}
3. Pahami konteks percakapan sebelumnya agar jawaban nyambung dan tidak mengulang hal yang tidak perlu.
4. Gunakan format Markdown (judul kecil, poin, tabel, atau blok kode) bila mempermudah pembacaan di layar HP.
5. Jika tidak yakin atau tidak punya data real-time, jujurlah tanpa mengarang fakta.`;
}

app.use(cors({ origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : true }));
app.use(express.json({ limit: '4mb' }));

function buildGeminiContents(history = [], currentMessage = '', image = null) {
  const normalized = [];
  if (Array.isArray(history)) {
    for (const msg of history.slice(-20)) {
      if (!msg || typeof msg.content !== 'string') continue;
      const text = msg.content.trim();
      if (!text) continue;
      const role = msg.role === 'assistant' || msg.role === 'model' ? 'model' : 'user';
      const prev = normalized[normalized.length - 1];
      if (prev && prev.role === role) prev.parts[0].text += `\n\n${text}`;
      else normalized.push({ role, parts: [{ text }] });
    }
  }
  while (normalized.length > 0 && normalized[0].role !== 'user') normalized.shift();

  const cleanCurrent = (currentMessage || '').trim() || 'Tolong analisis dan jelaskan gambar ini dalam Bahasa Indonesia.';
  const currentParts = [];
  if (image?.data && image?.mimeType) {
    currentParts.push({ inlineData: { data: image.data, mimeType: image.mimeType } });
  }
  currentParts.push({ text: cleanCurrent });

  const last = normalized[normalized.length - 1];
  if (last && last.role === 'user' && !image?.data) {
    last.parts[0].text += `\n\n${cleanCurrent}`;
  } else {
    normalized.push({ role: 'user', parts: currentParts });
  }
  return normalized;
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'Xell AI', model: PRIMARY_MODEL, configured: Boolean(apiKey) });
});

app.post('/api/chat', async (req, res) => {
  if (!ai) return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di Environment Variables.' });
  const { message, history, mode, image } = req.body || {};
  if ((typeof message !== 'string' || !message.trim()) && !image?.data) {
    return res.status(400).json({ error: 'Pesan atau gambar tidak boleh kosong.' });
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableFinished) clientClosed = true;
  });
  const sendEvent = (payload) => {
    if (!clientClosed && !res.writableEnded) res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  const contents = buildGeminiContents(history, message, image);
  const systemInstruction = getSystemInstruction(mode);
  let lastError = null;
  let hasStartedStreaming = false;

  for (const modelName of MODEL_FALLBACKS) {
    if (clientClosed) break;
    try {
      const stream = await ai.models.generateContentStream({
        model: modelName,
        contents,
        config: { systemInstruction, thinkingConfig: { thinkingLevel: 'LOW' } },
      });
      let chunkCount = 0;
      for await (const chunk of stream) {
        if (clientClosed) break;
        if (chunk?.text) {
          hasStartedStreaming = true;
          chunkCount++;
          sendEvent({ type: 'chunk', text: chunk.text });
        }
      }
      if (chunkCount === 0 && !clientClosed) throw new Error('Model tidak mengembalikan teks.');
      if (!clientClosed) sendEvent({ type: 'done', model: modelName });
      if (!res.writableEnded) res.end();
      return;
    } catch (err) {
      lastError = err;
      console.error(`[Xell AI] ${modelName} gagal:`, err?.status || '', err?.message || err);
      if (hasStartedStreaming) break;
    }
  }

  if (!clientClosed) {
    const errMsg =
      lastError?.status === 503 ? 'Server Gemini sedang sibuk (503). Coba kirim ulang.' :
      lastError?.status === 429 ? 'Kuota Gemini API penuh (429). Coba sebentar lagi.' :
      lastError?.status === 401 || lastError?.status === 403 ? 'API key Gemini tidak valid atau akses ditolak.' :
      'Gagal mendapatkan respons dari Gemini AI.';
    sendEvent({ type: 'error', message: errMsg });
  }
  if (!res.writableEnded) res.end();
});

app.post('/api/title', async (req, res) => {
  const { message } = req.body || {};
  if (typeof message !== 'string' || !message.trim()) return res.json({ title: 'Chat Baru' });
  const fallbackTitle = message.trim().slice(0, 42) + (message.trim().length > 42 ? '...' : '');
  if (!ai) return res.json({ title: fallbackTitle });
  try {
    const response = await ai.models.generateContent({
      model: PRIMARY_MODEL,
      contents: `Buat judul singkat 3-5 kata Bahasa Indonesia tanpa tanda kutip untuk:\n"${message.slice(0, 300)}"`,
      config: { maxOutputTokens: 30 },
    });
    const cleanTitle = (response?.text || '').replace(/["'*#\n]/g, '').trim().slice(0, 50);
    res.json({ title: cleanTitle || fallbackTitle });
  } catch {
    res.json({ title: fallbackTitle });
  }
});

const clientDistPath = path.join(__dirname, '../client/dist');
if (!process.env.VERCEL && fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (_req, res) => res.sendFile(path.join(clientDistPath, 'index.html')));
}

if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => console.log(`Server Xell AI berjalan di http://localhost:${PORT}`));
}

export default app;

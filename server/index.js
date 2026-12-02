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
const ai = apiKey ? new GoogleGenAI({ apiKey, httpOptions: { timeout: 20000 } }) : null;

const PRIMARY_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const MODEL_FALLBACKS = Array.from(
  new Set([
    PRIMARY_MODEL,
    'gemini-3.5-flash-lite',
    'gemini-3.6-flash',
    'gemini-3.8-flash',
    'gemini-4-hydrogen',
  ])
);

const SYSTEM_INSTRUCTION = `
Kamu adalah Xell AI, asisten kecerdasan buatan yang cerdas, ramah, akurat, dan modern.
Aturan utama:
1. Gunakan Bahasa Indonesia yang natural, sopan, jelas, dan mudah dipahami sebagai bahasa utama (kecuali pengguna meminta bahasa lain secara eksplisit).
2. Ingat dan pahami konteks dari pesan-pesan sebelumnya dalam percakapan ini.
3. Gunakan format Markdown bila membantu kejelasan jawaban, dan jawab secara ringkas namun jelas.
4. Jika tidak yakin, sampaikan dengan jujur tanpa mengarang fakta.
`.trim();

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',') : true,
    methods: ['GET', 'POST', 'OPTIONS'],
  })
);
app.use(express.json({ limit: '2mb' }));

function buildGeminiContents(history = [], currentMessage = '') {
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
  const cleanCurrent = currentMessage.trim();
  const last = normalized[normalized.length - 1];
  if (last && last.role === 'user') last.parts[0].text += `\n\n${cleanCurrent}`;
  else normalized.push({ role: 'user', parts: [{ text: cleanCurrent }] });
  return normalized;
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'Xell AI Server', model: PRIMARY_MODEL, configured: Boolean(apiKey) });
});

app.post('/api/chat', async (req, res) => {
  if (!ai) return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di server/.env.' });
  const { message, history } = req.body || {};
  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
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

  const contents = buildGeminiContents(history, message);
  let lastError = null;
  let hasStartedStreaming = false;

  for (const modelName of MODEL_FALLBACKS) {
    if (clientClosed) break;
    try {
      console.log(`[Xell AI] Mengirim ke model: ${modelName}`);
      const stream = await ai.models.generateContentStream({
        model: modelName,
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          thinkingConfig: { thinkingLevel: 'LOW' },
        },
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

      if (chunkCount === 0 && !clientClosed) {
        throw new Error('Model tidak mengembalikan teks.');
      }

      console.log(`[Xell AI] Selesai (${modelName}, ${chunkCount} bagian)`);
      if (!clientClosed) sendEvent({ type: 'done', model: modelName });
      if (!res.writableEnded) res.end();
      return;
    } catch (err) {
      lastError = err;
      console.error(`[Xell AI] Model ${modelName} gagal:`, err?.status || '', err?.message || err);
      if (hasStartedStreaming) break;
    }
  }

  if (!clientClosed) {
    const errMsg =
      lastError?.status === 503
        ? 'Server Gemini sedang sangat sibuk (503). Silakan kirim ulang beberapa detik lagi.'
        : lastError?.status === 429
        ? 'Kuota permintaan Gemini API penuh (429). Coba sebentar lagi.'
        : lastError?.status === 401 || lastError?.status === 403
        ? 'API key Gemini tidak valid atau akses ditolak.'
        : 'Gagal mendapatkan respons dari Gemini AI.';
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
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (_req, res) => res.sendFile(path.join(clientDistPath, 'index.html')));
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server Xell AI berjalan di http://localhost:${PORT} (Model: ${PRIMARY_MODEL})`);
});

const STORAGE_KEY = 'xell_ai_conversations_v1';
const THEME_KEY = 'xell_ai_theme_v1';
const MODE_KEY = 'xell_ai_mode_v1';

export function loadConversations() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}


export function loadTheme() {
  try { return localStorage.getItem(THEME_KEY) || 'dark'; } catch { return 'dark'; }
}
export function saveTheme(theme) {
  try { localStorage.setItem(THEME_KEY, theme); } catch {}
}
export function loadMode() {
  try { return localStorage.getItem(MODE_KEY) || 'default'; } catch { return 'default'; }
}
export function saveMode(mode) {
  try { localStorage.setItem(MODE_KEY, mode); } catch {}
}

export function createNewConversation() {
  const now = Date.now();
  return {
    id: `chat_${now}_${Math.random().toString(36).slice(2, 8)}`,
    title: 'Chat Baru',
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function groupConversationsByDate(conversations) {
  const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86400000;
  const startOf7Days = startOfToday - 7 * 86400000;
  const groups = [
    { label: 'Hari Ini', items: [] },
    { label: 'Kemarin', items: [] },
    { label: '7 Hari Terakhir', items: [] },
    { label: 'Lebih Lama', items: [] },
  ];
  for (const conv of sorted) {
    const t = conv.updatedAt || conv.createdAt || 0;
    if (t >= startOfToday) groups[0].items.push(conv);
    else if (t >= startOfYesterday) groups[1].items.push(conv);
    else if (t >= startOf7Days) groups[2].items.push(conv);
    else groups[3].items.push(conv);
  }
  return groups.filter((g) => g.items.length > 0);
}

const slimMsg = (m) => ({
  ...m,
  image: m.image && !m.image.previewUrl
    ? { name: m.image.name, mimeType: m.image.mimeType }
    : m.image,
});

export function saveConversations(conversations) {
  const lite = conversations.map((c) => ({ ...c, messages: c.messages.map(slimMsg) }));
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lite));
  } catch {
    try {
      const compact = lite.map((c) => ({
        ...c,
        messages: c.messages.map((m) => ({ ...m, image: null, generatedImage: null })),
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {}
  }
}

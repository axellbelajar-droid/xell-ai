export const MAX_DOC_MB = 2.5;
const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
const isText = (f) =>
  f.type.startsWith('text/') ||
  /\.(txt|md|csv|json|js|jsx|py|html|css|log)$/i.test(f.name);

export function readDoc(file) {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_DOC_MB * 1024 * 1024)
      return reject(new Error(`File maksimal ${MAX_DOC_MB} MB`));
    if (!isPdf(file) && !isText(file))
      return reject(new Error('Format belum didukung (PDF atau teks saja)'));
    const r = new FileReader();
    r.onerror = () => reject(new Error('Gagal membaca file'));
    r.onload = () =>
      resolve({
        data: String(r.result).split(',')[1],
        mimeType: isPdf(file) ? 'application/pdf' : 'text/plain',
        name: file.name,
        previewUrl: '',
      });
    r.readAsDataURL(file);
  });
}

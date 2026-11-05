// Converte um arquivo de imagem num data URL para embutir no template (sem backend).
// GIF (animado) e SVG (vetorial) mantêm o arquivo original — passar pelo canvas perderia a
// animação/escalabilidade. Os demais são reduzidos; PNG preserva transparência, fotos viram JPEG.

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

export async function fileToDataUrl(file: File, maxDim = 1600, quality = 0.85): Promise<string> {
  // Mantém o original para preservar animação (GIF) e vetor (SVG).
  if (file.type === 'image/gif' || file.type === 'image/svg+xml') return readAsDataUrl(file);

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url;
    });
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height || 1));
    const w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas indisponível');
    ctx.drawImage(img, 0, 0, w, h);
    return file.type === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

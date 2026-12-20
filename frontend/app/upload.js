'use client';

// Shrinks a photo in the browser (max 1280px, JPEG) before it is uploaded.
export async function shrink(file) {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error('unreadable');
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  if (!blob) throw new Error('unreadable');
  return blob;
}

export async function uploadPhoto(file) {
  const blob = await shrink(file);
  const res = await fetch('/photos', { method: 'POST', body: blob });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'failed');
  return { id: data.id, preview: URL.createObjectURL(blob) };
}

export const uploadError = (e) =>
  e.message === 'unreadable' ? 'אי אפשר לקרוא את הקובץ. נסו תמונה מסוג JPG או PNG.'
  : e.message === 'too_large' ? 'התמונה גדולה מדי.'
  : 'העלאת התמונה נכשלה. בדקו את החיבור ונסו שוב.';

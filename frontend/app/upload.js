'use client';

// Shrinks a photo in the browser (max 1280px, JPEG) before it is uploaded.
export async function shrink(file) {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error('unreadable');
  let canvas;
  try {
    const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
    canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('unreadable');
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  } finally {
    bitmap.close();
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  if (!blob) throw new Error('unreadable');
  return blob;
}

// A profile picture: the centred square of the photo, 256px.
export async function squared(file) {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error('unreadable');
  let canvas;
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('unreadable');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 256, 256);
    context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 256, 256);
  } finally {
    bitmap.close();
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  if (!blob) throw new Error('unreadable');
  return blob;
}

export async function uploadPhoto(file, prepare = shrink, { preview = true } = {}) {
  const blob = await prepare(file);
  const res = await fetch('/photos', { method: 'POST', body: blob });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'failed');
  return { id: data.id, preview: preview ? URL.createObjectURL(blob) : null };
}

export const uploadError = (e) =>
  e.message === 'unreadable' ? 'אי אפשר לקרוא את הקובץ. אפשר לנסות תמונה מסוג JPG או PNG.'
  : e.message === 'too_large' ? 'התמונה גדולה מדי.'
  : 'העלאת התמונה נכשלה. יש לבדוק את החיבור ולנסות שוב.';

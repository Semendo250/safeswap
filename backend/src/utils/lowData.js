import { useEffect, useState } from 'react';

const KEY = 'sw_low_data';

// On when the person chose it, or (if they never chose) when the phone's data saver / a 2G link is detected
export function getLowData() {
  try {
    const v = localStorage.getItem(KEY);
    if (v === '1') return true;
    if (v === '0') return false;
  } catch (e) {
    // ignore
  }
  const c = typeof navigator !== 'undefined' ? navigator.connection : null;
  return !!(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || '')));
}

function applyAttr() {
  if (typeof document !== 'undefined') document.documentElement.setAttribute('data-lowdata', getLowData() ? '1' : '0');
}

export function setLowData(on) {
  try {
    localStorage.setItem(KEY, on ? '1' : '0');
  } catch (e) {
    // ignore
  }
  applyAttr();
  window.dispatchEvent(new Event('sw-lowdata'));
}

if (typeof window !== 'undefined') {
  applyAttr();
  window.addEventListener('sw-lowdata', applyAttr);
}

export function useLowData() {
  const [v, setV] = useState(getLowData);
  useEffect(() => {
    const f = () => setV(getLowData());
    window.addEventListener('sw-lowdata', f);
    return () => window.removeEventListener('sw-lowdata', f);
  }, []);
  return v;
}

// Shrinks a picture in the browser before it is uploaded. Returns the original file if anything fails.
export async function compressImage(file, { maxSide = 1600, quality = 0.8 } = {}) {
  try {
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 200 * 1024) {
      if (bmp.close) bmp.close();
      return file;
    }
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    if (bmp.close) bmp.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.\w+$/, '')}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
  } catch (e) {
    return file;
  }
}

export const PRESET = {
  photo: (low) => ({ maxSide: low ? 1000 : 1600, quality: low ? 0.65 : 0.8 }),
  proof: () => ({ maxSide: 1800, quality: 0.85 }), // stays sharp so the IMEI and ID can be read
  avatar: () => ({ maxSide: 600, quality: 0.8 }),
};
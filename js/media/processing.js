// Thumbnail dibuat di browser agar chat & galeri cepat tanpa mengunduh file asli.
const draw = (source, w, h, max, quality) => {
  const s = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * s));
  c.height = Math.max(1, Math.round(h * s));
  c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality);
};

export function imageData(file, max = 360, quality = 0.7) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { resolve(draw(img, img.naturalWidth, img.naturalHeight, max, quality)); URL.revokeObjectURL(url); };
    img.onerror = () => { resolve(''); URL.revokeObjectURL(url); }; // mis. HEIC di Chrome
    img.src = url;
  });
}

export function videoData(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    let done = false;
    const finish = (thumb) => { if (!done) { done = true; URL.revokeObjectURL(url); resolve(thumb); } };
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.onloadeddata = () => { v.currentTime = Math.min(0.5, (v.duration || 1) / 2); };
    v.onseeked = () => finish(draw(v, v.videoWidth, v.videoHeight, 360, 0.7));
    v.onerror = () => finish('');
    setTimeout(() => finish(''), 6000);
    v.src = url;
  });
}

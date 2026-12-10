export const DEFAULT_AVATAR = new URL('./uni-avatar.webp', import.meta.url).href;
const avatarKey = 'chuni-atlas.export-avatar.v1';
const avatarSize = 256;

export function readAvatar() {
  try {
    const value = localStorage.getItem(avatarKey);
    return value?.startsWith('data:image/png;base64,') ? value : null;
  } catch {
    return null;
  }
}

export function saveAvatar(value) {
  try {
    if (value) localStorage.setItem(avatarKey, value);
    else localStorage.removeItem(avatarKey);
  } catch {
    throw new Error('浏览器未能保存头像。');
  }
}

export async function resizeAvatar(file) {
  if (file.size > 20 * 1024 * 1024) throw new Error('头像图片需小于 20 MB。');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (!side) throw new Error();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = avatarSize;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,
      side,side,0,0,avatarSize,avatarSize);
    return canvas.toDataURL('image/png');
  } catch {
    throw new Error('头像图片无法读取，请选择常见图片格式。');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Centralized API, Socket.IO, and media URL resolution for both local dev and
 * Vercel/Render production deployments.
 */
export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '');

export const SOCKET_URL = API_BASE_URL.replace(/\/api$/, '');

export function resolveMediaUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${SOCKET_URL}${cleanPath}`;
}

export const resolveUploadUrl = resolveMediaUrl;

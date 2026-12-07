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

export const MEDIA_FALLBACK_SRC =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='160' viewBox='0 0 240 160'%3E%3Crect width='240' height='160' fill='%23F1F5F9'/%3E%3Crect x='84' y='44' width='72' height='56' rx='10' fill='%23E2E8F0'/%3E%3Ccircle cx='106' cy='64' r='7' fill='%2394A3B8'/%3E%3Cpath d='M92 92l18-18 14 14 10-10 14 14H92z' fill='%2364748B'/%3E%3Ctext x='120' y='124' text-anchor='middle' font-family='sans-serif' font-size='11' font-weight='600' fill='%2364748B'%3EMedia unavailable%3C/text%3E%3C/svg%3E";

export function handleMediaImgError(event) {
  const img = event?.currentTarget;
  if (!img || img.dataset.fallbackApplied === '1') return;
  img.dataset.fallbackApplied = '1';
  img.onerror = null;
  img.src = MEDIA_FALLBACK_SRC;
}

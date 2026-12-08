import { useState } from 'react';
import { resolveUploadUrl } from '../utils/mediaUrl';

const SIZE_CLASSES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-xl',
  '2xl': 'h-20 w-20 sm:h-24 sm:w-24 text-2xl',
};

const SHAPE_CLASSES = {
  circle: 'rounded-full',
  rounded: 'rounded-xl',
};

function getInitials(name) {
  const clean = typeof name === 'string' ? name.trim() : '';
  if (!clean) return 'U';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

/**
 * Reusable UserAvatar — Renders uploaded profile photo with automatic API origin
 * resolution and clean emerald-monogram fallback on missing or broken image URLs.
 */
export default function UserAvatar({
  src,
  name = 'U',
  size = 'md',
  shape = 'circle',
  className = '',
}) {
  const [failedSrc, setFailedSrc] = useState(null);

  const resolvedSrc = resolveUploadUrl(src);
  const imgError = Boolean(resolvedSrc && failedSrc === resolvedSrc);
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const shapeCls = SHAPE_CLASSES[shape] || SHAPE_CLASSES.circle;
  const initials = getInitials(name);

  if (resolvedSrc && !imgError) {
    return (
      <img
        src={resolvedSrc}
        alt={name || 'User avatar'}
        loading="lazy"
        decoding="async"
        onError={() => setFailedSrc(resolvedSrc)}
        className={`${sizeCls} ${shapeCls} object-cover shrink-0 border border-slate-200/90 bg-slate-100 shadow-2xs ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name || 'User avatar'}
      className={`${sizeCls} ${shapeCls} flex shrink-0 items-center justify-center bg-gradient-to-br from-emerald-100 to-teal-100 text-emerald-800 border border-emerald-300/80 font-extrabold uppercase select-none shadow-2xs ${className}`}
    >
      {initials}
    </div>
  );
}

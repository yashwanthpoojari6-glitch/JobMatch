import { toTitleCase } from './textFormat';

export function getPublicDisplayName(entity, fallback = 'Member') {
  if (!entity || typeof entity !== 'object') return fallback;
  if (entity.role === 'admin') return 'Admin';
  return toTitleCase(entity.name) || fallback;
}

export function getPublicAvatar(entity) {
  if (!entity || typeof entity !== 'object') return '';
  if (entity.role === 'admin') return '';
  return entity.avatarUrl || entity.avatar || '';
}

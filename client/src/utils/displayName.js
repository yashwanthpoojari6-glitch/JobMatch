export function getPublicDisplayName(entity, fallback = 'Member') {
  if (!entity || typeof entity !== 'object') return fallback;
  if (entity.role === 'admin') return 'Admin';
  return entity.name || fallback;
}

export function getPublicAvatar(entity) {
  if (!entity || typeof entity !== 'object') return '';
  if (entity.role === 'admin') return '';
  return entity.avatarUrl || entity.avatar || '';
}

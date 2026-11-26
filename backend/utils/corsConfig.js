function normalizeOrigin(origin) {
  return typeof origin === 'string' ? origin.trim().replace(/\/+$/, '') : '';
}

function getAllowedOrigins() {
  const configured = (process.env.CLIENT_URL || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  if (process.env.NODE_ENV !== 'production') {
    const devDefaults = [
      'http://localhost:5173',
      'http://localhost:3000',
      'http://127.0.0.1:5173',
      'http://127.0.0.1:3000',
    ];
    for (const origin of devDefaults) {
      if (!configured.includes(origin)) {
        configured.push(origin);
      }
    }
  }

  return configured;
}

function matchesWildcardOrigin(origin, pattern) {
  if (pattern === '*') return true;
  if (!pattern.includes('*')) return origin === pattern;

  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`).test(origin);
}

function corsOriginChecker(origin, callback) {
  if (!origin) {
    return callback(null, true);
  }

  const normalized = normalizeOrigin(origin);
  const allowed = getAllowedOrigins();

  if (allowed.some((entry) => matchesWildcardOrigin(normalized, entry))) {
    return callback(null, true);
  }

  return callback(new Error('Not allowed by CORS'));
}

module.exports = {
  getAllowedOrigins,
  corsOriginChecker,
};

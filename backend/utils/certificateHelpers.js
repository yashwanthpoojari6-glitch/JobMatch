const crypto = require('crypto');

const PIPELINE_STAGES = [
  'applied',
  'shortlisted',
  'interview_scheduled',
  'offer_sent',
  'hired',
  'completed',
  'rejected',
];

const INTERVIEW_MODES = ['online', 'in_person', 'phone'];

function generateCertificateId(date = new Date()) {
  const year = date instanceof Date && !Number.isNaN(date.getTime())
    ? date.getFullYear()
    : new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `JM-CERT-${year}-${suffix}`;
}

/**
 * Strictly allow only empty or valid https:// meeting links (rejects javascript:, http:, data:, etc.).
 */
function sanitizeHttpsUrl(raw = '') {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) {
    return { ok: true, value: '' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return {
        ok: false,
        error: 'Meeting link must start with https:// (insecure or script URLs are not allowed).',
      };
    }
    return { ok: true, value: parsed.toString().slice(0, 400) };
  } catch {
    return {
      ok: false,
      error: 'Please enter a valid https:// meeting link URL.',
    };
  }
}

/**
 * Admin Anonymity Guardrail: never expose Admin identity on certificates.
 */
function resolveCertificateEmployerName(employerDoc) {
  if (!employerDoc || employerDoc.role === 'admin') {
    return 'JobMatch Verified Partner';
  }
  return (
    employerDoc.employerProfile?.companyName ||
    employerDoc.name ||
    'JobMatch Verified Partner'
  );
}

/**
 * Lazily mint certificate metadata if missing for a completed application.
 */
function ensureApplicationCertificate(app, jobDoc = null, employerDoc = null) {
  const existing = app?.certificate || {};
  if (existing.certificateId && existing.issuedAt) {
    return { changed: false, certificate: existing };
  }

  const resolvedJob = jobDoc || (app?.job && typeof app.job === 'object' ? app.job : {});
  const resolvedEmp =
    employerDoc || (app?.employer && typeof app.employer === 'object' ? app.employer : null);

  const issuedAt = app?.completedAt || app?.shiftHandshake?.endPinVerifiedAt || new Date();
  const roleTitle = String(
    existing.roleTitle || resolvedJob?.title || resolvedJob?.requiredSkill || 'Confirmed Role'
  )
    .trim()
    .slice(0, 140);

  const employerDisplayName = String(
    existing.employerDisplayName && resolvedEmp?.role !== 'admin'
      ? existing.employerDisplayName
      : resolveCertificateEmployerName(resolvedEmp)
  )
    .trim()
    .slice(0, 140);

  const certificate = {
    certificateId: existing.certificateId || generateCertificateId(issuedAt),
    issuedAt,
    roleTitle,
    employerDisplayName,
  };

  return { changed: true, certificate };
}

/**
 * Resolve effective pipeline stage while keeping legacy status values 100% compatible.
 */
function deriveEffectivePipelineStage(app) {
  if (!app) return 'applied';
  if (app.status === 'completed' || app.pipelineStage === 'completed' || app.shiftHandshake?.endPinVerifiedAt) {
    return 'completed';
  }
  if (app.status === 'rejected' || app.pipelineStage === 'rejected') {
    return 'rejected';
  }
  if (app.status === 'accepted') {
    return 'hired';
  }
  if (app.pipelineStage && app.pipelineStage !== 'applied') {
    return app.pipelineStage;
  }
  if (app.status === 'shortlisted') {
    return 'shortlisted';
  }
  return 'applied';
}

module.exports = {
  PIPELINE_STAGES,
  INTERVIEW_MODES,
  generateCertificateId,
  sanitizeHttpsUrl,
  resolveCertificateEmployerName,
  ensureApplicationCertificate,
  deriveEffectivePipelineStage,
};

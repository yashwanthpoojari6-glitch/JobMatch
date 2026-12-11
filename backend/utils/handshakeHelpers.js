const crypto = require('crypto');

const MAX_PIN_ATTEMPTS = 5;

function generateFourDigitPin(excludePin = '') {
  const cleanExclude = String(excludePin || '');
  let pin = String(crypto.randomInt(1000, 10000));
  while (pin === cleanExclude) {
    pin = String(crypto.randomInt(1000, 10000));
  }
  return pin;
}

function createInitialShiftHandshake() {
  const startPin = generateFourDigitPin();
  const endPin = generateFourDigitPin(startPin);
  return {
    startPin,
    endPin,
    startPinVerifiedAt: null,
    endPinVerifiedAt: null,
    failedPinAttempts: 0,
  };
}

function isValidFourDigitPin(pin) {
  return typeof pin === 'string' && /^\d{4}$/.test(pin);
}

/**
 * Lazily generate missing Start/End PINs for legacy accepted applications or shifts
 * without overwriting existing verification timestamps.
 */
function ensureHandshakePins(hs = null) {
  const current = hs && typeof hs === 'object' ? hs : {};
  let changed = false;

  let startPin = isValidFourDigitPin(current.startPin) ? current.startPin : '';
  let endPin = isValidFourDigitPin(current.endPin) ? current.endPin : '';

  if (!startPin) {
    startPin = generateFourDigitPin(endPin);
    changed = true;
  }
  if (!endPin || endPin === startPin) {
    endPin = generateFourDigitPin(startPin);
    changed = true;
  }

  return {
    changed,
    handshake: {
      startPin,
      endPin,
      startPinVerifiedAt: current.startPinVerifiedAt || null,
      endPinVerifiedAt: current.endPinVerifiedAt || null,
      failedPinAttempts: Number(current.failedPinAttempts || 0),
    },
  };
}

/**
 * Strictly role-based Shift Handshake serializer:
 * - Employer ONLY receives `startPin` (accepted & not checked in) and `endPin` (checked in & not checked out)
 * - Worker / Student NEVER receives `startPin` or `endPin`
 * - Admin receives verification timestamps & flags only (no raw PINs)
 */
function serializeShiftHandshake(hs = null, viewerRole = 'worker', status = '') {
  const startPinVerifiedAt = hs?.startPinVerifiedAt || null;
  const endPinVerifiedAt = hs?.endPinVerifiedAt || null;
  const isStartVerified = Boolean(startPinVerifiedAt);
  const isEndVerified = Boolean(endPinVerifiedAt);
  const isPinVerifiedAttendance = Boolean(startPinVerifiedAt && endPinVerifiedAt);
  const isConfirmed = status === 'accepted' || status === 'completed';

  if (viewerRole === 'admin') {
    return {
      startPinVerifiedAt,
      endPinVerifiedAt,
      isStartVerified,
      isEndVerified,
      isPinVerifiedAttendance,
    };
  }

  if (viewerRole === 'employer') {
    const startPin =
      status === 'accepted' && !isStartVerified && isValidFourDigitPin(hs?.startPin)
        ? String(hs.startPin)
        : null;
    const endPin =
      status === 'accepted' && isStartVerified && !isEndVerified && isValidFourDigitPin(hs?.endPin)
        ? String(hs.endPin)
        : null;

    return {
      startPin,
      endPin,
      requiresStartPin: isConfirmed && !isStartVerified,
      requiresEndPin: isConfirmed && isStartVerified && !isEndVerified,
      startPinVerifiedAt,
      endPinVerifiedAt,
      isStartVerified,
      isEndVerified,
      isPinVerifiedAttendance,
    };
  }

  // Worker, Student, or any other viewer NEVER receives raw PINs
  return {
    requiresStartPin: isConfirmed && !isStartVerified,
    requiresEndPin: isConfirmed && isStartVerified && !isEndVerified,
    startPinVerifiedAt,
    endPinVerifiedAt,
    isStartVerified,
    isEndVerified,
    isPinVerifiedAttendance,
  };
}

module.exports = {
  MAX_PIN_ATTEMPTS,
  generateFourDigitPin,
  createInitialShiftHandshake,
  ensureHandshakePins,
  serializeShiftHandshake,
};

// Lightweight cross-component signal to open the "Payment Disputes" sub-tab
// inside NotificationsSection (used by toasts, banners & notification rows).

const STORAGE_KEY = 'jobmatch_notif_subtab';
export const OPEN_DISPUTES_EVENT = 'jobmatch:open-disputes-subtab';

export function requestDisputesSubTab() {
  try {
    sessionStorage.setItem(STORAGE_KEY, 'disputes');
  } catch {
    // sessionStorage unavailable — event dispatch below still works for mounted listeners
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OPEN_DISPUTES_EVENT));
  }
}

export function hasPendingDisputesSubTabRequest() {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === 'disputes';
  } catch {
    return false;
  }
}

export function clearDisputesSubTabRequest() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export const ACTIVE_DISPUTE_STATUSES = ['open', 'proof_submitted'];

export function countActiveDisputes(list = []) {
  return (Array.isArray(list) ? list : []).filter((d) =>
    ACTIVE_DISPUTE_STATUSES.includes(d?.status)
  ).length;
}

import axios from 'axios';
import { API_BASE_URL } from '../utils/mediaUrl';

const API = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

let inMemoryToken =
  typeof window !== 'undefined' ? localStorage.getItem('token') : null;
if (inMemoryToken === 'undefined' || inMemoryToken === 'null') {
  inMemoryToken = null;
}

export function setAuthToken(jwt) {
  const clean =
    typeof jwt === 'string' && jwt.trim() && jwt !== 'undefined' && jwt !== 'null'
      ? jwt.trim()
      : null;
  inMemoryToken = clean;
  if (clean) {
    API.defaults.headers.common.Authorization = `Bearer ${clean}`;
  } else {
    delete API.defaults.headers.common.Authorization;
  }
}

export function getAuthToken() {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('token');
    if (stored && stored !== 'undefined' && stored !== 'null') {
      return stored;
    }
  }
  return inMemoryToken;
}

const COLD_START_DELAY_MS = 3500;
let inFlightRequests = 0;
let coldStartTimer = null;
let coldStartVisible = false;

function emitColdStart(visible) {
  coldStartVisible = visible;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('jobmatch:cold-start', { detail: { visible } }));
  }
}

function trackRequestStart() {
  inFlightRequests += 1;
  if (inFlightRequests === 1 && !coldStartTimer && !coldStartVisible) {
    coldStartTimer = setTimeout(() => {
      coldStartTimer = null;
      if (inFlightRequests > 0) {
        emitColdStart(true);
      }
    }, COLD_START_DELAY_MS);
  }
}

function trackRequestEnd() {
  inFlightRequests = Math.max(0, inFlightRequests - 1);
  if (inFlightRequests === 0 && coldStartTimer) {
    clearTimeout(coldStartTimer);
    coldStartTimer = null;
  }
  if (coldStartVisible) {
    emitColdStart(false);
  }
}

// Attach JWT token to every outgoing request and allow FormData boundaries
API.interceptors.request.use(
  (config) => {
    trackRequestStart();
    const token = getAuthToken();
    if (token) {
      if (typeof config.headers?.set === 'function') {
        config.headers.set('Authorization', `Bearer ${token}`);
      } else {
        config.headers = {
          ...(config.headers || {}),
          Authorization: `Bearer ${token}`,
        };
      }
    }

    if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
      if (typeof config.headers?.delete === 'function') {
        config.headers.delete('Content-Type');
      }
      if (config.headers && 'Content-Type' in config.headers) {
        delete config.headers['Content-Type'];
      }
    }

    return config;
  },
  (error) => {
    trackRequestEnd();
    return Promise.reject(error);
  }
);

API.interceptors.response.use(
  (response) => {
    trackRequestEnd();
    return response;
  },
  (error) => {
    trackRequestEnd();
    return Promise.reject(error);
  }
);

export default API;


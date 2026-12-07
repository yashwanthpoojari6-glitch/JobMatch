import axios from 'axios';
import { API_BASE_URL } from '../utils/mediaUrl';

const API = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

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

// Attach JWT token to every outgoing request
API.interceptors.request.use(
  (config) => {
    trackRequestStart();
    const token = localStorage.getItem('token');
    if (token && token !== 'undefined' && token !== 'null') {
      config.headers.Authorization = `Bearer ${token}`;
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


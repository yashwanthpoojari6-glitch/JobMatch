import { useState, useEffect } from 'react';
import { toTitleCase } from './textFormat';

const GEO_CACHE_PREFIX = 'jobmatch_revgeo_';
const inflightLookups = new Map();

export function isRawCoordString(value) {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (/°\s*[NSWE]/i.test(trimmed)) return true;
  if (/^-?\d{1,3}\.\d+\s*,\s*-?\d{1,3}\.\d+$/.test(trimmed)) return true;
  return false;
}

export function extractValidCoords(entityOrLocation) {
  const loc =
    entityOrLocation?.location?.coordinates
      ? entityOrLocation.location
      : entityOrLocation?.coordinates
        ? entityOrLocation
        : null;
  const coords = loc?.coordinates;
  if (!Array.isArray(coords) || coords.length !== 2) return null;
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}

export function getGoogleMapsUrl(coords) {
  if (!coords) return '';
  return `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`;
}

export function formatLocationLabel(entity) {
  if (!entity || typeof entity !== 'object') return '';
  const candidates = [
    entity.locationLabel,
    entity.city,
    entity.workerProfile?.city,
    entity.employerProfile?.city,
  ];
  for (const raw of candidates) {
    if (typeof raw === 'string' && raw.trim() && !isRawCoordString(raw)) {
      return toTitleCase(raw);
    }
  }
  return '';
}

export function getShortCity(label) {
  if (!label || typeof label !== 'string') return '';
  if (isRawCoordString(label)) return '';
  const firstPart = label.split(',')[0].trim();
  return toTitleCase(firstPart);
}

function getCacheKey(lat, lng) {
  return `${GEO_CACHE_PREFIX}${Number(lat).toFixed(2)}_${Number(lng).toFixed(2)}`;
}

export function getCachedReverseGeocode(lat, lng) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return '';
    const cached = window.localStorage.getItem(getCacheKey(lat, lng));
    return cached && !isRawCoordString(cached) ? cached : '';
  } catch {
    return '';
  }
}

function saveCachedReverseGeocode(lat, lng, label) {
  try {
    if (typeof window === 'undefined' || !window.localStorage || !label) return;
    window.localStorage.setItem(getCacheKey(lat, lng), label);
  } catch {
    // Ignore storage quota errors
  }
}

export async function reverseGeocodeCoords(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    return '';
  }

  const cached = getCachedReverseGeocode(lat, lng);
  if (cached) return cached;

  const key = getCacheKey(lat, lng);
  if (inflightLookups.has(key)) {
    return inflightLookups.get(key);
  }

  const lookupPromise = (async () => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) return '';
      const data = await res.json();
      const addr = data?.address || {};
      const cityPart =
        addr.city ||
        addr.town ||
        addr.village ||
        addr.suburb ||
        addr.state_district ||
        addr.county ||
        '';
      const statePart = addr.state || addr.country || '';
      const rawParts = [cityPart, statePart].filter(Boolean);
      const formatted =
        rawParts.length > 0
          ? rawParts.map((p) => toTitleCase(p)).join(', ')
          : data?.display_name
            ? toTitleCase(data.display_name.split(',').slice(0, 2).join(', '))
            : '';

      if (formatted) {
        saveCachedReverseGeocode(lat, lng, formatted);
      }
      return formatted;
    } catch {
      return '';
    } finally {
      inflightLookups.delete(key);
    }
  })();

  inflightLookups.set(key, lookupPromise);
  return lookupPromise;
}

/**
 * Resolves a clean human-readable location label for any entity/user with GPS coords,
 * using explicit city/locationLabel -> cached Nominatim result -> background lookup -> clean fallback.
 */
export function useResolvedLocation(entity, fallbackLabel = 'Location Verified') {
  const existingLabel = formatLocationLabel(entity);
  const coords = extractValidCoords(entity);
  const lat = coords?.lat ?? null;
  const lng = coords?.lng ?? null;

  const [geoState, setGeoState] = useState(() => ({
    key: lat !== null && lng !== null ? getCacheKey(lat, lng) : '',
    label: lat !== null && lng !== null ? getCachedReverseGeocode(lat, lng) : '',
  }));

  useEffect(() => {
    if (existingLabel || lat === null || lng === null) return undefined;
    const key = getCacheKey(lat, lng);
    if (getCachedReverseGeocode(lat, lng)) return undefined;

    let active = true;
    reverseGeocodeCoords(lat, lng).then((resolved) => {
      if (active && resolved) {
        setGeoState({ key, label: resolved });
      }
    });
    return () => {
      active = false;
    };
  }, [existingLabel, lat, lng]);

  const currentKey = lat !== null && lng !== null ? getCacheKey(lat, lng) : '';
  const asyncLabel = geoState.key === currentKey ? geoState.label : '';
  const label = existingLabel || asyncLabel || (coords ? fallbackLabel : '');
  const shortCity = getShortCity(label) || (coords ? fallbackLabel : '');
  const mapsUrl = getGoogleMapsUrl(coords);

  return { label, shortCity, coords, mapsUrl };
}

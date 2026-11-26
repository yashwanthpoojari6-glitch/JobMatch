import { useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import {
  MapPin,
  Navigation,
  Search,
  Loader2,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

/**
 * LocationGpsField — Reusable GPS + City Geocoder + Google Maps Pin Card
 * Coordinates follow GeoJSON order: [longitude, latitude]
 */
export default function LocationGpsField({
  location,
  locationLabel,
  onChange,
  detectLabel,
  placeholder = 'e.g. Indiranagar, Bengaluru',
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState(locationLabel || '');
  const [loadingGps, setLoadingGps] = useState(false);
  const [loadingGeo, setLoadingGeo] = useState(false);
  const [error, setError] = useState('');

  const coords = location?.coordinates;
  const hasValidCoords =
    Array.isArray(coords) &&
    coords.length === 2 &&
    typeof coords[0] === 'number' &&
    typeof coords[1] === 'number' &&
    (coords[0] !== 0 || coords[1] !== 0);

  const lng = hasValidCoords ? coords[0] : null;
  const lat = hasValidCoords ? coords[1] : null;

  const handleDetectGps = () => {
    setError('');
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }

    setLoadingGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const detectedLat = Number(pos.coords.latitude.toFixed(6));
        const detectedLng = Number(pos.coords.longitude.toFixed(6));
        let label = query.trim();

        try {
          const rev = await axios.get(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${detectedLat}&lon=${detectedLng}`,
            { headers: { 'User-Agent': 'JobMatchPortal/1.0' } }
          );
          if (rev.data?.display_name) {
            const addr = rev.data.address || {};
            const shortName = [
              addr.suburb || addr.neighbourhood || addr.road,
              addr.city || addr.town || addr.village || addr.state_district,
            ]
              .filter(Boolean)
              .join(', ');
            label = shortName || rev.data.display_name.split(',').slice(0, 2).join(', ');
            setQuery(label);
          }
        } catch {
          // Reverse geocoding is optional; coordinates still succeed
        }

        onChange(
          { type: 'Point', coordinates: [detectedLng, detectedLat] },
          label
        );
        setLoadingGps(false);
      },
      (err) => {
        setLoadingGps(false);
        if (err.code === 1) {
          setError('Location permission denied. Please allow GPS access or search your city below.');
        } else {
          setError('Unable to detect GPS location. Try searching your city/locality instead.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleGeocode = async () => {
    const trimmed = query.trim();
    if (!trimmed) {
      setError('Please enter a city or locality name.');
      return;
    }
    setError('');
    setLoadingGeo(true);
    try {
      const res = await axios.get(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(trimmed)}&limit=1`,
        { headers: { 'User-Agent': 'JobMatchPortal/1.0' } }
      );
      if (!res.data || res.data.length === 0) {
        setError('Location not found. Try adding your city or state.');
        return;
      }
      const place = res.data[0];
      const detectedLon = parseFloat(place.lon);
      const detectedLat = parseFloat(place.lat);
      const shortLabel = place.display_name.split(',').slice(0, 3).join(', ');
      setQuery(shortLabel);
      onChange(
        { type: 'Point', coordinates: [detectedLon, detectedLat] },
        shortLabel
      );
    } catch {
      setError('Geocoding failed. Please check your connection.');
    } finally {
      setLoadingGeo(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Detect GPS button + Google Maps status pill */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleDetectGps}
          disabled={loadingGps}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white px-4 py-2.5 text-xs font-semibold transition shadow-xs disabled:opacity-60"
        >
          {loadingGps ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Navigation className="h-3.5 w-3.5" />
          )}
          <span>
            {loadingGps
              ? t('profile.detectingGps', 'Detecting GPS…')
              : detectLabel || t('profile.detectGps', 'Detect My Current GPS Location')}
          </span>
        </button>

        {hasValidCoords ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              {lat.toFixed(4)}°N, {lng.toFixed(4)}°E
            </span>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition shadow-2xs"
            >
              <MapPin className="h-3.5 w-3.5 text-emerald-600" />
              <span>{t('worker.viewOnMap', 'View on Google Maps')}</span>
              <ExternalLink className="h-3 w-3 opacity-80" />
            </a>
          </div>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-medium text-amber-800">
            <MapPin className="h-3.5 w-3.5 text-amber-600" />
            {t('profile.noCoordsYet', 'Location not set yet')}
          </span>
        )}
      </div>

      {/* City / Locality Search Input */}
      <div>
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-stone-600">
          {t('profile.cityLocality', 'City / Locality')}
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <MapPin className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setError('');
                onChange(location, e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleGeocode();
                }
              }}
              placeholder={placeholder}
              className="w-full rounded-xl bg-[#F4F2ED] border border-stone-200/90 py-2.5 pl-10 pr-3.5 text-sm text-stone-800 placeholder-stone-400 outline-none transition focus:bg-white focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
            />
          </div>
          <button
            type="button"
            onClick={handleGeocode}
            disabled={loadingGeo}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 px-4 py-2.5 text-xs font-semibold text-white transition disabled:opacity-60"
          >
            {loadingGeo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            <span>{t('profile.locateOnMap', 'Locate')}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}

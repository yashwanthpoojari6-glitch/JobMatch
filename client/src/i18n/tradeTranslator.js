import { useTranslation } from 'react-i18next';
import i18n from './index';

/**
 * useTranslatedTrade — Hook for translating canonical English trade/skill/course names
 * into the active language while keeping the underlying value English for backend compatibility.
 *
 * Example:
 *   const translateTrade = useTranslatedTrade();
 *   <span>{translateTrade('Plumber')}</span> // => "प्लंबर / नलसाज" or "ಪ್ಲಂಬರ್"
 */
export function useTranslatedTrade() {
  const { t } = useTranslation();
  return (tradeName) => {
    if (!tradeName) return '';
    return t(`trades.${tradeName}`, { defaultValue: tradeName });
  };
}

/**
 * getTranslatedTrade — Direct utility function for non-React contexts
 */
export function getTranslatedTrade(tradeName) {
  if (!tradeName) return '';
  return i18n.t(`trades.${tradeName}`, { defaultValue: tradeName });
}

/**
 * resolveSpokenSearchQuery — Reverse-lookup spoken vernacular trade names
 * back to canonical English + return a localised display query.
 *
 * Usage: const { canonical, display } = resolveSpokenSearchQuery(spokenText);
 * Pass `canonical` to the backend search filter and `display` to the UI input.
 *
 * Returns `{ canonical: string, display: string }` where:
 *   canonical — best-matching canonical English trade name (or the raw spoken text)
 *   display   — translated label in the active language (same if no match)
 */
export function resolveSpokenSearchQuery(spokenText) {
  if (!spokenText) return { canonical: '', display: '' };

  const normalised = spokenText.trim().toLowerCase();
  const languages = ['en', 'hi', 'kn', 'ta'];
  const resources = i18n.options.resources || {};

  // Collect all canonical trade keys from the English resource
  const enTrades = resources?.en?.translation?.trades || {};
  const tradeKeys = Object.keys(enTrades); // canonical English names

  let bestCanonical = null;

  // Check each language's translation of every trade for a match
  for (const lang of languages) {
    const trades = resources?.[lang]?.translation?.trades || {};
    for (const canonical of tradeKeys) {
      const translated = (trades[canonical] || canonical).toLowerCase();
      if (
        translated === normalised ||
        translated.includes(normalised) ||
        normalised.includes(translated)
      ) {
        bestCanonical = canonical;
        break;
      }
    }
    if (bestCanonical) break;
  }

  // If no trade match, also try a loose partial match on trade key itself
  if (!bestCanonical) {
    for (const canonical of tradeKeys) {
      if (canonical.toLowerCase().includes(normalised) || normalised.includes(canonical.toLowerCase())) {
        bestCanonical = canonical;
        break;
      }
    }
  }

  if (bestCanonical) {
    const display = i18n.t(`trades.${bestCanonical}`, { defaultValue: bestCanonical });
    return { canonical: bestCanonical, display };
  }

  // No match — return raw spoken text so the search still runs
  return { canonical: spokenText.trim(), display: spokenText.trim() };
}

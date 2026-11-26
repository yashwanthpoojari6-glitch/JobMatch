const https = require('https');
const { TOP_COMPANIES } = require('../data/topCompanies');

// =============================================================================
// In-Memory LRU Cache for Wikidata Search Results (Max 500 entries)
// =============================================================================
const wikidataCache = new Map();
const MAX_CACHE_SIZE = 500;

function getCachedWikidata(query) {
  const key = query.toLowerCase().trim();
  if (!wikidataCache.has(key)) return null;
  // Refresh recency
  const val = wikidataCache.get(key);
  wikidataCache.delete(key);
  wikidataCache.set(key, val);
  return val;
}

function setCachedWikidata(query, results) {
  const key = query.toLowerCase().trim();
  if (wikidataCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = wikidataCache.keys().next().value;
    wikidataCache.delete(oldestKey);
  }
  wikidataCache.set(key, results);
}

// =============================================================================
// Wikidata Open Search API Fetcher
// Free open-source entity search with strict 2500ms timeout & error boundary
// =============================================================================
function fetchWikidataCompanies(query) {
  return new Promise((resolve) => {
    const cached = getCachedWikidata(query);
    if (cached) {
      return resolve(cached);
    }

    const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(
      query
    )}&language=en&format=json&limit=12`;

    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': 'JobMatchPortal/1.0 (https://jobmatch.local; contact@jobmatch.local)',
          Accept: 'application/json',
        },
        timeout: 2500,
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          return resolve([]);
        }

        let rawData = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          rawData += chunk;
        });

        res.on('end', () => {
          try {
            const parsed = JSON.parse(rawData);
            const searchItems = parsed.search || [];
            const results = searchItems
              .filter((item) => item && item.label && item.label.trim().length > 1)
              .map((item) => ({
                name: item.label.trim(),
                industry: item.description ? item.description.trim() : 'Organization / Enterprise',
                headquarters: '',
                source: 'wikidata',
              }));

            setCachedWikidata(query, results);
            resolve(results);
          } catch {
            resolve([]);
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy();
      resolve([]);
    });

    req.on('error', () => {
      resolve([]);
    });
  });
}

// =============================================================================
// Heuristic Ranking for Local Company Matches
// =============================================================================
function scoreCompanyMatch(comp, queryLower) {
  const nameLower = comp.name.toLowerCase();
  const aliases = (comp.aliases || []).map((a) => a.toLowerCase());

  // Exact match on name
  if (nameLower === queryLower) return 100;
  // Exact match on alias
  if (aliases.includes(queryLower)) return 95;

  // Prefix match on company name
  if (nameLower.startsWith(queryLower)) return 85;
  // Prefix match on alias
  if (aliases.some((a) => a.startsWith(queryLower))) return 80;

  // Match at start of any word inside the name
  const words = nameLower.split(/\s+/);
  if (words.some((w) => w.startsWith(queryLower))) return 60;

  // Substring match on name
  if (nameLower.includes(queryLower)) return 40;

  // Substring match on industry or headquarters
  const indLower = (comp.industry || '').toLowerCase();
  const hqLower = (comp.headquarters || '').toLowerCase();
  if (indLower.includes(queryLower) || hqLower.includes(queryLower)) return 20;

  return 0;
}

// =============================================================================
// Controller: GET /api/companies/search?q=<query>&limit=<limit>
// =============================================================================
const searchCompanies = async (req, res) => {
  try {
    const rawQ = (req.query.q || '').trim();
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);

    // Empty query: Return curated popular companies
    if (!rawQ) {
      const topDefaults = TOP_COMPANIES.slice(0, 15).map((c) => ({
        name: c.name,
        industry: c.industry,
        headquarters: c.headquarters,
        source: 'verified',
      }));
      return res.status(200).json({
        success: true,
        count: topDefaults.length,
        companies: topDefaults,
      });
    }

    const qLower = rawQ.toLowerCase();

    // Step A: Instant Local Registry Match
    const localScored = [];
    for (const comp of TOP_COMPANIES) {
      const score = scoreCompanyMatch(comp, qLower);
      if (score > 0) {
        localScored.push({
          name: comp.name,
          industry: comp.industry,
          headquarters: comp.headquarters,
          source: 'verified',
          score,
        });
      }
    }

    localScored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

    let combined = [...localScored];

    // Step B: Live Open-Source Wikidata Enrichment if query >= 2 chars & local matches < 10
    if (rawQ.length >= 2 && localScored.length < 10) {
      const wikidataResults = await fetchWikidataCompanies(rawQ);

      const seenNames = new Set(localScored.map((c) => c.name.toLowerCase()));
      for (const w of wikidataResults) {
        const lowerName = w.name.toLowerCase();
        if (!seenNames.has(lowerName)) {
          seenNames.add(lowerName);
          combined.push(w);
        }
      }
    }

    const finalResults = combined.slice(0, limit).map(({ score: _score, ...rest }) => rest);

    res.status(200).json({
      success: true,
      count: finalResults.length,
      companies: finalResults,
    });
  } catch (error) {
    console.error('searchCompanies error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error searching companies.',
      companies: [],
    });
  }
};

module.exports = {
  searchCompanies,
};

const https = require('https');
const fallbackColleges = require('../data/fallbackColleges');

// =============================================================================
// In-Memory Colleges Cache & Normalizer
// =============================================================================
let cachedColleges = [...fallbackColleges];
let isFetching = false;
let hasLoadedRemote = false;

/**
 * Normalizes an entry from either CSV row or JSON record
 */
function normalizeCollege(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const name =
    raw.name ||
    raw['College Name'] ||
    raw['college'] ||
    raw['college_name'] ||
    '';
  const university =
    raw.university ||
    raw['University Name'] ||
    raw['university_name'] ||
    raw['affiliating_university'] ||
    '';
  const state = raw.state || raw['State'] || '';
  const district =
    raw.district ||
    raw['District'] ||
    raw.city ||
    raw['City'] ||
    '';

  const cleanName = String(name).trim();
  if (!cleanName || cleanName.length < 2) return null;

  return {
    name: cleanName,
    university: String(university).trim(),
    district: String(district).trim(),
    state: String(state).trim(),
  };
}

/**
 * Simple CSV parser handling quoted fields with commas
 */
function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  // Parse header
  const headerLine = lines[0].replace(/^\uFEFF/, ''); // strip BOM if present
  const headers = headerLine.split(',').map((h) => h.trim().toLowerCase());

  const records = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    const row = [];
    let insideQuotes = false;
    let field = '';

    for (let c = 0; c < line.length; c++) {
      const char = line[c];
      if (char === '"') {
        insideQuotes = !insideQuotes;
      } else if (char === ',' && !insideQuotes) {
        row.push(field.trim());
        field = '';
      } else {
        field += char;
      }
    }
    row.push(field.trim());

    const item = {};
    headers.forEach((h, idx) => {
      item[h] = row[idx] || '';
    });
    records.push(item);
  }
  return records;
}

/**
 * Asynchronously fetch and merge remote dataset from GitHub
 */
async function fetchRemoteColleges() {
  if (isFetching || hasLoadedRemote) return;
  isFetching = true;

  const urls = [
    'https://raw.githubusercontent.com/PriyanKishoreMS/colleges-api/master/data/colleges.csv',
    'https://raw.githubusercontent.com/PriyanKishoreMS/colleges-api/main/colleges.json',
  ];

  for (const url of urls) {
    try {
      const rawText = await new Promise((resolve, reject) => {
        const req = https.get(url, { timeout: 8000 }, (res) => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(`HTTP ${res.statusCode}`));
          }
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => resolve(data));
        });
        req.on('error', reject);
        req.on('timeout', () => {
          req.destroy();
          reject(new Error('Request timeout'));
        });
      });

      let parsedItems = [];
      if (url.endsWith('.csv')) {
        parsedItems = parseCSV(rawText);
      } else {
        const json = JSON.parse(rawText);
        parsedItems = Array.isArray(json) ? json : json.data || [];
      }

      const normalized = parsedItems.map(normalizeCollege).filter(Boolean);
      if (normalized.length > 0) {
        // Merge with fallback, prioritizing fallback for rich data
        const seen = new Set();
        const merged = [];

        for (const col of fallbackColleges) {
          const key = col.name.toLowerCase().replace(/\s+/g, ' ').trim();
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(col);
          }
        }

        for (const col of normalized) {
          const key = col.name.toLowerCase().replace(/\s+/g, ' ').trim();
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(col);
          }
        }

        cachedColleges = merged;
        hasLoadedRemote = true;
        break;
      }
    } catch {
      // Continue to next URL or rely on fallbackColleges
    }
  }

  isFetching = false;
}

// Warm up cache in background on startup
fetchRemoteColleges().catch(() => {});

// Common Indian city / region aliases for seamless search matching
const CITY_ALIASES = {
  bangalore: 'bengaluru',
  bengaluru: 'bangalore',
  bombay: 'mumbai',
  mumbai: 'bombay',
  calcutta: 'kolkata',
  kolkata: 'calcutta',
  madras: 'chennai',
  chennai: 'madras',
  trivandrum: 'thiruvananthapuram',
  thiruvananthapuram: 'trivandrum',
  mysore: 'mysuru',
  mysuru: 'mysore',
  trichy: 'tiruchirappalli',
  tiruchirappalli: 'trichy',
  vizag: 'visakhapatnam',
  visakhapatnam: 'vizag',
  baroda: 'vadodara',
  vadodara: 'baroda',
  hubli: 'hubballi',
  hubballi: 'hubli',
  cochin: 'kochi',
  kochi: 'cochin',
  calicut: 'kozhikode',
  kozhikode: 'calicut',
};

// =============================================================================
// @desc    Search colleges by query and/or state
// @route   GET /api/colleges/search
// @access  Public
// =============================================================================
const searchColleges = async (req, res) => {
  try {
    // If remote hasn't loaded yet, try in background
    if (!hasLoadedRemote && !isFetching) {
      fetchRemoteColleges().catch(() => {});
    }

    const q = (req.query.q || '').trim().toLowerCase();
    const stateFilter = (req.query.state || '').trim().toLowerCase();
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 25));

    let pool = cachedColleges;

    // Filter by state if specified
    if (stateFilter && stateFilter !== 'all') {
      pool = pool.filter(
        (c) => c.state && c.state.toLowerCase() === stateFilter
      );
    }

    if (!q) {
      const results = pool.slice(0, limit);
      return res.status(200).json({
        success: true,
        count: results.length,
        totalSourceCount: cachedColleges.length,
        colleges: results,
      });
    }

    // Split multi-word query tokens (e.g., "rv college bangalore")
    const tokens = q.split(/\s+/).filter(Boolean);

    // Filter and score matches
    const scored = [];
    for (const item of pool) {
      const nameLower = item.name.toLowerCase();
      const uniLower = (item.university || '').toLowerCase();
      const distLower = (item.district || '').toLowerCase();
      const stateLower = (item.state || '').toLowerCase();

      const combined = `${nameLower} ${uniLower} ${distLower} ${stateLower}`;

      // Every token must match directly or via city alias
      const matchesAllTokens = tokens.every((tok) => {
        if (combined.includes(tok)) return true;
        const alias = CITY_ALIASES[tok];
        return alias && combined.includes(alias);
      });
      if (!matchesAllTokens) continue;

      // Ranking heuristic:
      // 0: exact name match
      // 1: exact word / acronym match in name (e.g. "ritb", "rvce", "bmsce")
      // 2: name starts with full query
      // 3: any word in name starts with query
      // 4: name includes query
      // 5: other fields include query
      const words = nameLower.split(/[\s(),\-\/]+/).filter(Boolean);
      let rank = 5;
      if (nameLower === q) {
        rank = 0;
      } else if (words.some((w) => w === q)) {
        rank = 1;
      } else if (nameLower.startsWith(q)) {
        rank = 2;
      } else if (words.some((w) => w.startsWith(q))) {
        rank = 3;
      } else if (nameLower.includes(q)) {
        rank = 4;
      }

      scored.push({ item, rank });
    }

    // Sort by rank ascending
    scored.sort((a, b) => a.rank - b.rank);

    const colleges = scored.slice(0, limit).map((s) => s.item);

    res.status(200).json({
      success: true,
      count: colleges.length,
      totalSourceCount: cachedColleges.length,
      colleges,
    });
  } catch (error) {
    console.error('searchColleges error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error searching colleges.',
      colleges: fallbackColleges.slice(0, 25),
    });
  }
};

// =============================================================================
// @desc    Get sorted list of unique Indian states available in dataset
// @route   GET /api/colleges/states
// @access  Public
// =============================================================================
const getCollegeStates = async (_req, res) => {
  try {
    const set = new Set();
    for (const c of cachedColleges) {
      if (c.state && c.state.trim().length > 0) {
        set.add(c.state.trim());
      }
    }
    const states = Array.from(set).sort((a, b) => a.localeCompare(b));

    res.status(200).json({
      success: true,
      count: states.length,
      states,
    });
  } catch (error) {
    console.error('getCollegeStates error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error retrieving states.',
      states: [],
    });
  }
};

module.exports = {
  searchColleges,
  getCollegeStates,
};

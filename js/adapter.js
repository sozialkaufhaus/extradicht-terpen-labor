export const DEFAULT_CONFIG = {
  apiUrl: null,
  fallbackUrl: './data/fallback-strains.json',
  timeoutMs: 3500,
};

const TERPENE_ALIASES = {
  myrcen: 'Myrcen',
  myrcene: 'Myrcen',
  'beta-myrcen': 'Myrcen',
  'beta-myrcene': 'Myrcen',
  limonen: 'Limonen',
  limonene: 'Limonen',
  'd-limonen': 'Limonen',
  'd-limonene': 'Limonen',
  'beta-caryophyllen': 'Beta-Caryophyllen',
  'beta-caryophyllene': 'Beta-Caryophyllen',
  'β-caryophyllen': 'Beta-Caryophyllen',
  'β-caryophyllene': 'Beta-Caryophyllen',
  caryophyllen: 'Beta-Caryophyllen',
  caryophyllene: 'Beta-Caryophyllen',
  'alpha-pinen': 'Alpha-Pinen',
  'alpha-pinene': 'Alpha-Pinen',
  'α-pinen': 'Alpha-Pinen',
  'α-pinene': 'Alpha-Pinen',
  pinen: 'Alpha-Pinen',
  pinene: 'Alpha-Pinen',
  linalool: 'Linalool',
  terpinolen: 'Terpinolen',
  terpinolene: 'Terpinolen',
  humulen: 'Humulen',
  humulene: 'Humulen',
  'alpha-humulen': 'Humulen',
  ocimen: 'Ocimen',
  ocimene: 'Ocimen',
  'beta-ocimen': 'Ocimen',
};

function slugify(value) {
  return String(value || 'strain')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'strain';
}

function parsePercent(value, fallback = 0) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.round(value * 10) / 10);
  }
  if (typeof value === 'string') {
    const cleaned = value.replace(',', '.').replace(/[^0-9.-]/g, '');
    const parsed = Number.parseFloat(cleaned);
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.round(parsed * 10) / 10);
    }
  }
  return fallback;
}

function normalizeType(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (raw.includes('indica')) return 'Indica';
  if (raw.includes('sativa')) return 'Sativa';
  if (raw.includes('hybrid')) return 'Hybrid';
  return 'Hybrid';
}

function normalizeTerpeneName(entry) {
  const rawName = typeof entry === 'string'
    ? entry
    : (entry?.name ?? entry?.terpene ?? entry?.label ?? '');
  const trimmed = String(rawName).trim();
  if (!trimmed) return null;
  const key = trimmed.toLowerCase().replace(/\s+/g, '-');
  return TERPENE_ALIASES[key] || TERPENE_ALIASES[trimmed.toLowerCase()] || trimmed;
}

function normalizeTerpenes(value) {
  if (Array.isArray(value)) {
    const list = value.map(normalizeTerpeneName).filter(Boolean);
    return [...new Set(list)];
  }
  if (typeof value === 'string') {
    const list = value
      .split(/[,;|]+/)
      .map(normalizeTerpeneName)
      .filter(Boolean);
    return [...new Set(list)];
  }
  if (value && typeof value === 'object') {
    return normalizeTerpenes(Object.keys(value));
  }
  return [];
}

function normalizeAroma(value) {
  if (Array.isArray(value)) {
    const joined = value.map((item) => String(item).trim()).filter(Boolean).join(', ');
    return joined || 'Kräuter, Erde';
  }
  if (typeof value === 'string' && value.trim()) {
    return value.trim();
  }
  return 'Kräuter, Erde';
}

/**
 * Normalizes a raw strain object from live API or fallback JSON
 * into the canonical ExtraDicht lab schema.
 */
export function normalizeStrain(raw = {}) {
  const name = String(
    raw.name ?? raw.title ?? raw.strain_name ?? raw.full_name ?? raw.strain ?? raw.sorte ?? 'Unbekannte Probe'
  ).trim();

  const id = String(
    raw.id ?? raw._id ?? raw.product_id ?? raw.pharmacy_sku ?? raw.slug ?? raw.strain_id ?? slugify(name)
  ).trim();

  const cultivar = String(
    raw.cultivar ?? raw.lineage ?? raw.kreuzung ?? raw.abstammung ?? raw.parentage ?? raw.manufacturer ?? 'Unbekannte Linie'
  ).trim();

  const type = normalizeType(
    raw.type ?? raw.genetics ?? raw.genetik ?? raw.category ?? raw.typ
  );

  const thc = parsePercent(
    raw.thc ?? raw.thcQuantityTo ?? raw.thc_percent ?? raw.thcPercent ?? raw.thc_gehalt ?? raw.cannabinoids?.thc,
    0
  );

  const cbd = parsePercent(
    raw.cbd ?? raw.cbdQuantityTo ?? raw.cbd_percent ?? raw.cbdPercent ?? raw.cbd_gehalt ?? raw.cannabinoids?.cbd,
    0
  );

  const rawPrice = raw.pricePerGram ?? raw.price_per_gram ?? raw.price_eur ?? raw.price ?? null;
  let pricePerGram = null;
  if (typeof rawPrice === 'number' && Number.isFinite(rawPrice) && rawPrice > 0) {
    pricePerGram = Math.round(rawPrice * 100) / 100;
  } else if (typeof rawPrice === 'string') {
    const parsedPrice = Number.parseFloat(rawPrice.replace(',', '.').replace(/[^0-9.]/g, ''));
    if (Number.isFinite(parsedPrice) && parsedPrice > 0) {
      pricePerGram = Math.round(parsedPrice * 100) / 100;
    }
  }

  const terpenes = normalizeTerpenes(
    raw.terpenes ?? raw.terpene_profile ?? raw.terpeneProfile ?? raw.terpene ?? raw.terps
  );

  const aroma = normalizeAroma(
    raw.aroma ?? raw.aromas ?? raw.flavour ?? raw.flavor ?? raw.geschmack ?? raw.duft
  );

  const imageUrl = raw.imageUrl ?? raw.image_url ?? raw.image ?? raw.img ?? raw.foto ?? null;

  const notes = String(
    raw.notes ?? raw.lab_notes ?? raw.labNotes ?? raw.notizen ?? raw.description ?? raw.beschreibung ?? ''
  ).trim();

  return {
    id,
    name,
    cultivar,
    type,
    thc,
    cbd,
    pricePerGram,
    terpenes,
    aroma,
    imageUrl,
    notes,
  };
}

function extractStrainArray(payload) {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object') {
    if (Array.isArray(payload.strains)) return payload.strains;
    if (Array.isArray(payload.data)) return payload.data;
    if (Array.isArray(payload.items)) return payload.items;
    if (Array.isArray(payload.results)) return payload.results;
  }
  return null;
}

async function fetchJsonWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} (${response.statusText || 'Fehler'})`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Loads strains from `config.apiUrl` if provided, falling back cleanly
 * to `config.fallbackUrl` on network/timeout/parse errors.
 */
export async function loadStrains(config = {}) {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  let liveError = null;

  if (cfg.apiUrl) {
    try {
      const payload = await fetchJsonWithTimeout(cfg.apiUrl, cfg.timeoutMs);
      const rawList = extractStrainArray(payload);
      if (!rawList || rawList.length === 0) {
        throw new Error('Live-API lieferte keine gültige Sortenliste');
      }
      return {
        strains: rawList.map(normalizeStrain),
        source: 'live',
        updatedAt: payload?.updatedAt ?? null,
        totalCatalogCount: payload?.totalCatalogCount ?? null,
        error: null,
      };
    } catch (err) {
      liveError = err?.name === 'AbortError'
        ? `Live-API Zeitüberschreitung nach ${cfg.timeoutMs} ms`
        : (err?.message || 'Live-API nicht erreichbar');
    }
  }

  try {
    const fallbackPayload = await fetchJsonWithTimeout(cfg.fallbackUrl, cfg.timeoutMs);
    const rawFallback = extractStrainArray(fallbackPayload);
    if (!rawFallback) {
      throw new Error('Fallback-Daten haben ein ungültiges Format');
    }
    return {
      strains: rawFallback.map(normalizeStrain),
      source: 'fallback',
      updatedAt: fallbackPayload?.updatedAt ?? null,
      totalCatalogCount: fallbackPayload?.totalCatalogCount ?? null,
      error: liveError,
    };
  } catch (fallbackErr) {
    const fallbackMsg = fallbackErr?.message || 'Fallback-Daten konnten nicht geladen werden';
    return {
      strains: [],
      source: 'fallback',
      error: liveError ? `${liveError}; ${fallbackMsg}` : fallbackMsg,
    };
  }
}

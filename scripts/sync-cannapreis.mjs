import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SOURCE_URL = 'https://cannapreis.de/apotheke/kraut-kurier/';
const OUT_PATH = resolve('data/fallback-strains.json');
const DETAIL_CONCURRENCY = 20;
const DETAIL_TIMEOUT_MS = 3000;

const TERPENE_MAP = {
  myrcen: 'Myrcen',
  'β-myrcen': 'Myrcen',
  'beta-myrcen': 'Myrcen',
  limonen: 'Limonen',
  'd-limonen': 'Limonen',
  'β-caryophyllen': 'Beta-Caryophyllen',
  'beta-caryophyllen': 'Beta-Caryophyllen',
  caryophyllen: 'Beta-Caryophyllen',
  'α-pinen': 'Alpha-Pinen',
  'alpha-pinen': 'Alpha-Pinen',
  pinen: 'Alpha-Pinen',
  pinene: 'Alpha-Pinen',
  linalool: 'Linalool',
  terpinolen: 'Terpinolen',
  humulen: 'Humulen',
  'α-humulen': 'Humulen',
  ocimen: 'Ocimen',
};

const CURATED_PROFILES = {
  'Sour Cherry Punch': { terpenes: ['Myrcen', 'Beta-Caryophyllen', 'Limonen'], aroma: 'Saure Kirsche, rote Beere, erdige Würze' },
  'Master Kush': { terpenes: ['Myrcen', 'Beta-Caryophyllen', 'Humulen'], aroma: 'Feuchte Erde, Kiefernharz, Gewürznelke' },
  'Purps': { terpenes: ['Linalool', 'Myrcen', 'Alpha-Pinen'], aroma: 'Dunkle Traube, Lavendel, waldiges Harz' },
  'Blueberry': { terpenes: ['Myrcen', 'Alpha-Pinen', 'Linalool'], aroma: 'Blaubeere, süße Vanille, Kiefernnadel' },
  'Wild Rntz': { terpenes: ['Linalool', 'Limonen', 'Beta-Caryophyllen'], aroma: 'Zitrusbonbon, Lavendelblüte, cremige Beere' },
  'Jungle Fumes': { terpenes: ['Limonen', 'Beta-Caryophyllen', 'Myrcen'], aroma: 'Tropische Zitrusfrucht, Diesel, schwarzer Pfeffer' },
  'Super Citra G': { terpenes: ['Humulen', 'Alpha-Pinen', 'Ocimen', 'Linalool', 'Beta-Caryophyllen', 'Limonen'], aroma: 'Grapefruit, frische Kiefer, Hopfenblüte' },
  'Island Sweet Skunk': { terpenes: ['Terpinolen', 'Ocimen', 'Myrcen'], aroma: 'Süße Grapefruit, tropische Ananas, frische Minze' },
  'Sherbet Haze Gelato': { terpenes: ['Terpinolen', 'Limonen', 'Alpha-Pinen'], aroma: 'Zitronensorbet, Muskat, frische Pinie' },
  'Amnesia Gold': { terpenes: ['Terpinolen', 'Ocimen', 'Limonen'], aroma: 'Zitronenschale, Kräutertee, würzige Haze-Note' },
  'Minty Gas': { terpenes: ['Limonen', 'Alpha-Pinen', 'Beta-Caryophyllen'], aroma: 'Kühle Minze, leichte Diesel-Note, Kiefer' },
  'Miracle Alien Cookies': { terpenes: ['Limonen', 'Alpha-Pinen', 'Beta-Caryophyllen'], aroma: 'Vanillegebäck, Zitrone, harzige Pinie' },
  'Lilac Diesel': { terpenes: ['Beta-Caryophyllen', 'Terpinolen', 'Limonen'], aroma: 'Fliederblüte, Beere, herber Diesel' },
  'Galaxy Walker OG': { terpenes: ['Humulen', 'Limonen', 'Beta-Caryophyllen', 'Myrcen'], aroma: 'Kräftiges Kush-Harz, Hopfen, Zitronenzeste' },
};

function mapGenetic(g) {
  const s = String(g || '').toLowerCase();
  if (s === 'indica') return 'Indica';
  if (s === 'sativa') return 'Sativa';
  return 'Hybrid';
}

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function inferProfile(name, type) {
  const lower = name.toLowerCase();
  for (const [key, val] of Object.entries(CURATED_PROFILES)) {
    if (lower.includes(key.toLowerCase())) return val;
  }
  if (lower.includes('lemon') || lower.includes('citra') || lower.includes('orange') || lower.includes('tangie')) {
    return { terpenes: ['Limonen', 'Myrcen', 'Beta-Caryophyllen'], aroma: 'Zitrone, Blutorange, frische Kräuter' };
  }
  if (lower.includes('haze') || lower.includes('amnesia') || lower.includes('jack')) {
    return { terpenes: ['Terpinolen', 'Ocimen', 'Alpha-Pinen'], aroma: 'Zitrusschale, Muskat, Kiefernharz' };
  }
  if (lower.includes('kush') || lower.includes('og') || lower.includes('garlic') || lower.includes('gmo')) {
    return { terpenes: ['Beta-Caryophyllen', 'Myrcen', 'Humulen'], aroma: 'Schwarzer Pfeffer, Erde, Hopfen' };
  }
  if (lower.includes('cherry') || lower.includes('berry') || lower.includes('grape') || lower.includes('gelato') || lower.includes('rntz') || lower.includes('runtz')) {
    return { terpenes: ['Linalool', 'Limonen', 'Beta-Caryophyllen'], aroma: 'Süße Beere, Lavendel, Vanille' };
  }
  if (type === 'Indica') return { terpenes: ['Myrcen', 'Beta-Caryophyllen', 'Linalool'], aroma: 'Erdige Kräuter, Beere, Gewürz' };
  if (type === 'Sativa') return { terpenes: ['Terpinolen', 'Limonen', 'Alpha-Pinen'], aroma: 'Zitrus, Kiefernharz, frische Kräuter' };
  return { terpenes: ['Limonen', 'Beta-Caryophyllen', 'Humulen'], aroma: 'Zitrus, Hopfen, würzige Note' };
}

async function fetchDetailInfo(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DETAIL_TIMEOUT_MS);
  try {
    const r = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'ExtraDicht-Sync/1.0' },
    });
    if (!r.ok) return {};
    const html = await r.text();
    const clean = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const terpMatch = clean.match(/Terpene[:\s]+([^.;\n]{4,140}?)\s+Preisverlauf/i);
    const terpenes = [];
    if (terpMatch) {
      for (const tok of terpMatch[1].split(/\s+/)) {
        const mapped = TERPENE_MAP[tok.toLowerCase()];
        if (mapped && !terpenes.includes(mapped)) terpenes.push(mapped);
      }
    }
    const cbdMatch = clean.match(/CBD[:\s]+([0-9.,]+)\s*%/i);
    const cbd = cbdMatch ? Number.parseFloat(cbdMatch[1].replace(',', '.')) : null;
    return { terpenes: terpenes.length ? terpenes : null, cbd };
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}

async function mapWithConcurrency(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await fn(items[current], current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

async function main() {
  const res = await fetch(SOURCE_URL, {
    headers: { 'User-Agent': 'ExtraDicht-Sync/1.0' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${SOURCE_URL}`);
  }
  const html = await res.text();
  const listHtml = html.match(/<ol class="as-list" id="as-list">([\s\S]*?)<\/ol>/)?.[1] || '';
  const chunks = listHtml.split('<li ').slice(1);

  const items = [];
  const seenNames = new Set();
  for (const c of chunks) {
    const priceM = c.match(/data-p="([^"]*)"/);
    const thcM = c.match(/data-t="([^"]*)"/);
    const genM = c.match(/data-g="([^"]*)"/);
    const hrefM = c.match(/href="([^"]+)"/);
    const nameM = c.match(/<strong>([^<]+)<\/strong>/);
    const smallM = c.match(/<small>([^<]+)<\/small>/);
    if (!nameM || !hrefM) continue;

    const name = nameM[1].trim();
    const key = name.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);

    const price = Number.parseFloat(priceM?.[1] || '0');
    const thc = Number.parseFloat(thcM?.[1] || '0');
    if (!Number.isFinite(price) || price <= 0) continue;

    items.push({
      name,
      type: mapGenetic(genM?.[1]),
      thc: Number.isFinite(thc) ? thc : 0,
      pricePerGram: Math.round(price * 100) / 100,
      href: hrefM[1].trim(),
      meta: smallM?.[1]?.trim() || '',
    });
  }

  if (items.length === 0) {
    throw new Error('No strains parsed from cannapreis.de');
  }

  const strains = await mapWithConcurrency(items, DETAIL_CONCURRENCY, async (it) => {
    const detail = await fetchDetailInfo(it.href);
    const curated = inferProfile(it.name, it.type);
    return {
      id: `cp-${slugify(it.name)}`,
      name: it.name,
      cultivar: it.name.replace(/^[A-Za-z0-9]+\s+\d+(?:[:/]\d+)?\s*(?:[A-Z]{2,4}\s+)?/, '').trim() || it.name,
      type: it.type,
      thc: it.thc,
      cbd: detail.cbd ?? 0.5,
      pricePerGram: it.pricePerGram,
      terpenes: detail.terpenes || curated.terpenes,
      aroma: curated.aroma,
      imageUrl: null,
      notes: `CannaPreis Kraut Kurier (${it.pricePerGram.toFixed(2).replace('.', ',')} €/g): ${it.meta}`,
    };
  });

  const payload = {
    updatedAt: new Date().toISOString(),
    source: `${SOURCE_URL}#sortiment`,
    totalCatalogCount: strains.length,
    strains,
  };

  writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`Synced ALL ${strains.length} Kraut Kurier strains -> ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

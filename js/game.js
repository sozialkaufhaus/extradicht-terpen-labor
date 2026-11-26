import { loadStrains } from './adapter.js?v=20261126';
import { renderStrainDex } from './straindex.js';
import { generateVisitorPortrait, generateMacroBudImage } from './pixel-art.js';
import { soundFX } from './audio.js';

const VISITORS_PER_SHIFT = 6;
const LOUPE_ZOOM = 2.5;

const VISITOR_NAMES = [
  'K. Weber',
  'M. Lindner',
  'S. Kowalski',
  'T. Richter',
  'A. Bergmann',
  'J. Hartmann',
  'L. Neumann',
  'D. Brandt',
  'N. Vogel',
  'F. Sommer',
  'R. Krämer',
  'E. Hoffmann',
];

const VISITOR_ROLES = [
  'STAMMGAST',
  'FORSCHERIN',
  'BOTANIKER',
  'APOTHEKER',
  'GUTACHTER',
  'SAMMLER',
];

const ALL_TERPENES = [
  'Myrcen',
  'Limonen',
  'Beta-Caryophyllen',
  'Alpha-Pinen',
  'Linalool',
  'Terpinolen',
  'Humulen',
  'Ocimen',
];

const state = {
  strains: [],
  dataSource: 'fallback',
  shift: 1,
  difficulty: 1,
  visitorIndex: 0,
  score: 0,
  reputation: 100,
  firstTrySolves: 0,
  hadMistakeOnVisitor: false,
  visitorResolved: false,
  currentRequest: null,
  lastTargetId: null,
  selectedStrainId: null,
  rejectedStrainIds: new Set(),
  activeTerpeneFilter: null,
  shelfSearchQuery: '',
  macroCache: new Map(),
};

const els = {
  body: document.body,
  hudShift: document.getElementById('hud-shift'),
  hudVisitor: document.getElementById('hud-visitor'),
  hudScore: document.getElementById('hud-score'),
  hudReputation: document.getElementById('hud-reputation'),
  difficultySelect: document.getElementById('difficulty-select'),
  btnCrtToggle: document.getElementById('btn-crt-toggle'),
  btnSoundToggle: document.getElementById('btn-sound-toggle'),
  dataSourceBadge: document.getElementById('data-source-badge'),

  visitorPortrait: document.getElementById('visitor-portrait'),
  visitorName: document.getElementById('visitor-name'),
  visitorRole: document.getElementById('visitor-role'),
  visitorMoodBadge: document.getElementById('visitor-mood-badge'),
  visitorSpeech: document.getElementById('visitor-speech'),
  requestCriteria: document.getElementById('request-criteria'),
  feedbackBanner: document.getElementById('feedback-banner'),
  btnRejectImpossible: document.getElementById('btn-reject-impossible'),
  btnNextVisitor: document.getElementById('btn-next-visitor'),

  deskStatus: document.getElementById('desk-status'),
  macroViewport: document.getElementById('macro-viewport'),
  macroImage: document.getElementById('macro-image'),
  macroPlaceholder: document.getElementById('macro-placeholder'),
  zoomLoupe: document.getElementById('zoom-loupe'),
  datasheetBody: document.getElementById('datasheet-body'),
  deskStampOverlay: document.getElementById('desk-stamp-overlay'),

  shelfCount: document.getElementById('shelf-count'),
  shelfSearch: document.getElementById('shelf-search'),
  activeTerpenePill: document.getElementById('active-terpene-pill'),
  activeTerpeneLabel: document.getElementById('active-terpene-label'),
  btnClearTerpene: document.getElementById('btn-clear-terpene'),
  strainShelf: document.getElementById('strain-shelf'),

  btnStampApprove: document.getElementById('btn-stamp-approve'),
  btnStampReject: document.getElementById('btn-stamp-reject'),
  strainDexContainer: document.getElementById('straindex-container'),

  shiftModal: document.getElementById('shift-modal'),
  modalGrade: document.getElementById('modal-grade'),
  modalShift: document.getElementById('modal-shift'),
  modalAccuracy: document.getElementById('modal-accuracy'),
  modalScore: document.getElementById('modal-score'),
  modalReputation: document.getElementById('modal-reputation'),
  modalNote: document.getElementById('modal-note'),
  btnNextShift: document.getElementById('btn-next-shift'),
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function randomInt(max) {
  return Math.floor(Math.random() * max);
}

function pickRandom(list) {
  return list[randomInt(list.length)];
}

function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function round1(num) {
  return Math.round(num * 10) / 10;
}

/**
 * Evaluates a strain against an array of visitor criteria.
 * Returns { passed: boolean, failures: string[] } with concrete German feedback.
 */
export function evaluateStrain(strain, criteria) {
  const failures = [];
  const strainTerpenes = Array.isArray(strain.terpenes) ? strain.terpenes : [];

  for (const c of criteria) {
    switch (c.kind) {
      case 'type': {
        if (String(strain.type).toLowerCase() !== String(c.value).toLowerCase()) {
          failures.push(`Genetik passt nicht (${strain.type} ≠ ${c.value})`);
        }
        break;
      }
      case 'thcMax': {
        if (strain.thc > c.value) {
          failures.push(`THC zu hoch (${strain.thc}% > max. ${c.value}%)`);
        }
        break;
      }
      case 'thcMin': {
        if (strain.thc < c.value) {
          failures.push(`THC zu niedrig (${strain.thc}% < min. ${c.value}%)`);
        }
        break;
      }
      case 'cbdMin': {
        if (strain.cbd < c.value) {
          failures.push(`CBD zu niedrig (${strain.cbd}% < min. ${c.value}%)`);
        }
        break;
      }
      case 'cbdMax': {
        if (strain.cbd > c.value) {
          failures.push(`CBD zu hoch (${strain.cbd}% > max. ${c.value}%)`);
        }
        break;
      }
      case 'terpene': {
        const hasTerp = strainTerpenes.some(
          (t) => t.toLowerCase() === String(c.value).toLowerCase()
        );
        if (!hasTerp) {
          failures.push(`Terpen ${c.value} fehlt`);
        }
        break;
      }
      case 'excludeTerpene': {
        const hasExcluded = strainTerpenes.some(
          (t) => t.toLowerCase() === String(c.value).toLowerCase()
        );
        if (hasExcluded) {
          failures.push(`Unerwünschtes Terpen ${c.value} enthalten`);
        }
        break;
      }
      case 'priceMax': {
        if (typeof strain.pricePerGram === 'number' && strain.pricePerGram > c.value) {
          failures.push(
            `Preis zu hoch (${formatPrice(strain.pricePerGram)} > max. ${formatPrice(c.value)})`
          );
        }
        break;
      }
      default:
        break;
    }
  }

  return {
    passed: failures.length === 0,
    failures,
  };
}

function findMatchingStrainIds(strains, criteria) {
  return strains.filter((s) => evaluateStrain(s, criteria).passed).map((s) => s.id);
}

function buildCriteriaFromStrain(target, difficulty) {
  const criteria = [];
  const terps = Array.isArray(target.terpenes) && target.terpenes.length > 0
    ? shuffle(target.terpenes)
    : ['Myrcen'];

  if (difficulty === 1) {
    const mode = randomInt(4);
    if (mode === 0) {
      criteria.push({
        kind: 'terpene',
        value: terps[0],
        label: `Enthält Terpen: ${terps[0]}`,
      });
    } else if (mode === 1) {
      criteria.push({
        kind: 'type',
        value: target.type,
        label: `Genetik: ${target.type}`,
      });
    } else if (mode === 2) {
      const thcFloor = Math.max(1, Math.floor(target.thc - 2));
      criteria.push({
        kind: 'thcMin',
        value: thcFloor,
        label: `THC mindestens ${thcFloor}%`,
      });
    } else {
      const thcCeil = Math.min(30, Math.ceil(target.thc + 2));
      criteria.push({
        kind: 'thcMax',
        value: thcCeil,
        label: `THC maximal ${thcCeil}%`,
      });
    }
    return criteria;
  }

  if (difficulty === 2) {
    criteria.push({
      kind: 'type',
      value: target.type,
      label: `Genetik: ${target.type}`,
    });
    criteria.push({
      kind: 'terpene',
      value: terps[0],
      label: `Enthält Terpen: ${terps[0]}`,
    });
    if (target.cbd >= 4) {
      const cbdMin = Math.max(1, Math.floor(target.cbd - 1));
      criteria.push({
        kind: 'cbdMin',
        value: cbdMin,
        label: `CBD mindestens ${cbdMin}%`,
      });
    } else if (typeof target.pricePerGram === 'number' && Math.random() < 0.45) {
      const priceMax = Math.ceil((target.pricePerGram + 0.5) * 2) / 2;
      criteria.push({
        kind: 'priceMax',
        value: priceMax,
        label: `Preis maximal ${formatPrice(priceMax)}`,
      });
    } else if (Math.random() < 0.5) {
      const thcMax = Math.ceil(target.thc + 2);
      criteria.push({
        kind: 'thcMax',
        value: thcMax,
        label: `THC maximal ${thcMax}%`,
      });
    } else if (terps.length > 1) {
      criteria.push({
        kind: 'terpene',
        value: terps[1],
        label: `Enthält Terpen: ${terps[1]}`,
      });
    }
    return criteria;
  }

  // Difficulty 3: strict edge-case criteria
  criteria.push({
    kind: 'type',
    value: target.type,
    label: `Genetik: ${target.type}`,
  });
  criteria.push({
    kind: 'terpene',
    value: terps[0],
    label: `Enthält Terpen: ${terps[0]}`,
  });

  const thcMin = round1(Math.max(0.2, target.thc - 2.2));
  const thcMax = round1(target.thc + 2.2);
  criteria.push({
    kind: 'thcMin',
    value: thcMin,
    label: `THC mindestens ${thcMin}%`,
  });
  criteria.push({
    kind: 'thcMax',
    value: thcMax,
    label: `THC maximal ${thcMax}%`,
  });

  const absentTerps = ALL_TERPENES.filter(
    (t) => !terps.some((st) => st.toLowerCase() === t.toLowerCase())
  );
  if (absentTerps.length > 0) {
    const excluded = pickRandom(absentTerps);
    criteria.push({
      kind: 'excludeTerpene',
      value: excluded,
      label: `Ohne Terpen: ${excluded}`,
    });
  }

  return criteria;
}

function buildImpossibleRequest(strains) {
  // Construct a plausible-looking combination that matches zero strains in the current DB.
  const candidates = [
    [
      { kind: 'type', value: 'Indica', label: 'Genetik: Indica' },
      { kind: 'thcMax', value: 1.0, label: 'THC maximal 1%' },
      { kind: 'cbdMin', value: 15.0, label: 'CBD mindestens 15%' },
      { kind: 'terpene', value: 'Terpinolen', label: 'Enthält Terpen: Terpinolen' },
    ],
    [
      { kind: 'type', value: 'Sativa', label: 'Genetik: Sativa' },
      { kind: 'thcMin', value: 25.5, label: 'THC mindestens 25.5%' },
      { kind: 'cbdMin', value: 8.0, label: 'CBD mindestens 8%' },
    ],
    [
      { kind: 'type', value: 'Hybrid', label: 'Genetik: Hybrid' },
      { kind: 'terpene', value: 'Ocimen', label: 'Enthält Terpen: Ocimen' },
      { kind: 'terpene', value: 'Linalool', label: 'Enthält Terpen: Linalool' },
      { kind: 'thcMin', value: 26.5, label: 'THC mindestens 26.5%' },
    ],
  ];

  for (const criteria of shuffle(candidates)) {
    if (findMatchingStrainIds(strains, criteria).length === 0) {
      return criteria;
    }
  }
  return null;
}

function generateRequest(strains, difficulty) {
  const seed = `${state.shift}-${state.visitorIndex}-${Date.now()}-${randomInt(9999)}`;
  const visitorName = pickRandom(VISITOR_NAMES);
  const visitorRole = pickRandom(VISITOR_ROLES);

  // In Schicht 3, ~25% chance of an impossible request (if we can verify 0 matches).
  if (difficulty === 3 && Math.random() < 0.25) {
    const impossibleCriteria = buildImpossibleRequest(strains);
    if (impossibleCriteria) {
      return {
        seed,
        visitorName,
        visitorRole,
        speechIntro: 'Sonderauftrag aus dem Zentralarchiv. Prüfen Sie bitte genau:',
        criteria: impossibleCriteria,
        isImpossible: true,
        matchingIds: [],
      };
    }
  }

  const pool = strains.filter((s) => s.id !== state.lastTargetId);
  const target = pickRandom(pool.length > 0 ? pool : strains);
  state.lastTargetId = target.id;

  const criteria = buildCriteriaFromStrain(target, difficulty);
  const matchingIds = findMatchingStrainIds(strains, criteria);

  const intros = [
    'Guten Tag. Ich benötige eine Probe mit diesen Spezifikationen:',
    'Bitte prüfen Sie Ihren Bestand auf folgende Laborwerte:',
    'Für eine klinische Vergleichsreihe suche ich exakt diese Merkmale:',
    'Hier ist mein Anforderungsschein. Haben Sie etwas Passendes?',
  ];

  return {
    seed,
    visitorName,
    visitorRole,
    speechIntro: pickRandom(intros),
    criteria,
    isImpossible: matchingIds.length === 0,
    matchingIds,
  };
}

function getSelectedStrain() {
  return state.strains.find((s) => s.id === state.selectedStrainId) || null;
}

function getMacroImageForStrain(strain) {
  if (!strain) return '';
  if (!state.macroCache.has(strain.id)) {
    state.macroCache.set(strain.id, generateMacroBudImage(strain));
  }
  return state.macroCache.get(strain.id);
}

function updateHud() {
  els.hudShift.textContent = String(state.shift);
  els.hudVisitor.textContent = `${Math.min(state.visitorIndex + 1, VISITORS_PER_SHIFT)} / ${VISITORS_PER_SHIFT}`;
  els.hudScore.textContent = String(state.score);
  els.hudReputation.textContent = `${state.reputation}%`;
}

function setFeedback(type, message) {
  if (!message) {
    els.feedbackBanner.className = 'feedback-banner hidden';
    els.feedbackBanner.textContent = '';
    return;
  }
  els.feedbackBanner.className = `feedback-banner feedback-${type}`;
  els.feedbackBanner.textContent = message;
}

function setVisitorMood(mood) {
  const req = state.currentRequest;
  if (!req) return;
  els.visitorPortrait.src = generateVisitorPortrait(req.seed, mood);

  els.visitorMoodBadge.className = 'visitor-tag';
  if (mood === 'happy') {
    els.visitorMoodBadge.textContent = 'ZUFRIEDEN';
    els.visitorMoodBadge.classList.add('mood-happy');
  } else if (mood === 'annoyed') {
    els.visitorMoodBadge.textContent = 'VERÄRGERT';
    els.visitorMoodBadge.classList.add('mood-annoyed');
  } else {
    els.visitorMoodBadge.textContent = 'WARTEND';
  }
}

function showDeskStamp(type, label) {
  const el = els.deskStampOverlay;
  el.textContent = label;
  el.className = `stamp-overlay ${
    type === 'approve' ? 'stamp-approve-ink' : 'stamp-reject-ink'
  }`;
  // Trigger reflow to restart slam animation
  void el.offsetWidth;
  el.classList.add('animate-slam');
}

function clearDeskStamp() {
  els.deskStampOverlay.className = 'stamp-overlay hidden';
  els.deskStampOverlay.textContent = '';
}

function renderVisitor() {
  const req = state.currentRequest;
  if (!req) return;

  els.visitorName.textContent = `${req.visitorName} // #${String(state.visitorIndex + 1).padStart(3, '0')}`;
  els.visitorRole.textContent = req.visitorRole;
  els.visitorSpeech.textContent = req.speechIntro;

  els.requestCriteria.innerHTML = req.criteria
    .map((c) => `<li>${escapeHtml(c.label)}</li>`)
    .join('');

  setVisitorMood('neutral');
  setFeedback(null, '');
  els.btnNextVisitor.disabled = true;
  els.btnRejectImpossible.disabled = false;
}

function formatPrice(val) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
  return `${val.toFixed(2).replace('.', ',')} €/g`;
}

function renderInspectionDesk() {
  const strain = getSelectedStrain();
  clearDeskStamp();
  hideZoomLoupe();

  if (!strain) {
    els.deskStatus.textContent = 'KEINE PROBE AUF DEM TISCH';
    els.macroImage.classList.add('hidden');
    els.macroImage.removeAttribute('src');
    els.macroPlaceholder.classList.remove('hidden');
    els.datasheetBody.innerHTML = `
      <div class="datasheet-empty">
        Wähle eine Sorte aus dem Sortenregal unten, um Analysewerte, Terpenprofil und Makro-Struktur zu prüfen.
      </div>
    `;
    return;
  }

  els.deskStatus.textContent = `AKTIVE PROBE: ${strain.name.toUpperCase()}`;
  const macroUrl = getMacroImageForStrain(strain);
  els.macroImage.src = macroUrl;
  els.macroImage.classList.remove('hidden');
  els.macroPlaceholder.classList.add('hidden');

  const typeClass = `type-${String(strain.type || 'hybrid').toLowerCase()}`;
  const terpenesHtml = (strain.terpenes || [])
    .map((t) => `<span class="terpene-chip">${escapeHtml(t)}</span>`)
    .join('');
  const aromasText = Array.isArray(strain.aroma)
    ? strain.aroma.join(', ')
    : String(strain.aroma || '—');

  els.datasheetBody.innerHTML = `
    <div class="doc-title-row">
      <h2 class="doc-strain-name">${escapeHtml(strain.name)}</h2>
      <span class="type-badge ${escapeHtml(typeClass)}">${escapeHtml(strain.type)}</span>
    </div>
    <div class="doc-cultivar">Cultivar: ${escapeHtml(strain.cultivar)}</div>
    <div class="doc-metrics">
      <div class="metric-box">
        <span>THC</span>
        <span>${escapeHtml(strain.thc)}%</span>
      </div>
      <div class="metric-box">
        <span>CBD</span>
        <span>${escapeHtml(strain.cbd)}%</span>
      </div>
      <div class="metric-box">
        <span>PREIS / G</span>
        <span>${escapeHtml(formatPrice(strain.pricePerGram))}</span>
      </div>
    </div>
    <div>
      <div class="doc-field-label">Dominante Terpene</div>
      <div class="chip-row">${terpenesHtml}</div>
    </div>
    <div>
      <div class="doc-field-label">Aromen</div>
      <div>${escapeHtml(aromasText)}</div>
    </div>
    <div class="doc-notes">
      <strong>Labornotiz:</strong> ${escapeHtml(strain.notes)}
    </div>
  `;

  if (state.rejectedStrainIds.has(strain.id)) {
    showDeskStamp('reject', 'ABGELEHNT');
  }
}

function getFilteredStrains() {
  const query = state.shelfSearchQuery.trim().toLowerCase();
  return state.strains.filter((s) => {
    if (state.activeTerpeneFilter) {
      const hasTerp = (s.terpenes || []).some(
        (t) => t.toLowerCase() === state.activeTerpeneFilter.toLowerCase()
      );
      if (!hasTerp) return false;
    }
    if (!query) return true;
    const haystack = [
      s.name,
      s.cultivar,
      s.type,
      ...(s.terpenes || []),
      ...(Array.isArray(s.aroma) ? s.aroma : [s.aroma]),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });
}

function renderShelf() {
  const filtered = getFilteredStrains();
  els.shelfCount.textContent = String(filtered.length);

  if (state.activeTerpeneFilter) {
    els.activeTerpenePill.classList.remove('hidden');
    els.activeTerpeneLabel.textContent = `Terpen: ${state.activeTerpeneFilter}`;
  } else {
    els.activeTerpenePill.classList.add('hidden');
    els.activeTerpeneLabel.textContent = '';
  }

  if (filtered.length === 0) {
    els.strainShelf.innerHTML =
      '<div class="datasheet-empty">Keine Sorten für diesen Filter gefunden.</div>';
    return;
  }

  els.strainShelf.innerHTML = filtered
    .map((s) => {
      const isSelected = s.id === state.selectedStrainId;
      const isRejected = state.rejectedStrainIds.has(s.id);
      const classes = ['strain-card'];
      if (isSelected) classes.push('selected');
      if (isRejected) classes.push('rejected');

      return `
        <button
          type="button"
          class="${classes.join(' ')}"
          data-strain-id="${escapeHtml(s.id)}"
          role="option"
          aria-selected="${isSelected}"
        >
          <div class="strain-card-top">
            <span class="strain-card-name">${escapeHtml(s.name)}</span>
            <span class="strain-card-type">${escapeHtml(s.type)}</span>
          </div>
          <div class="strain-card-stats">THC ${escapeHtml(s.thc)}% | CBD ${escapeHtml(s.cbd)}% | ${escapeHtml(formatPrice(s.pricePerGram))}</div>
          <div class="strain-card-terpenes">${escapeHtml((s.terpenes || []).join(' · '))}</div>
          ${isRejected ? '<span class="rejected-badge">ABGELEHNT</span>' : ''}
        </button>
      `;
    })
    .join('');
}

function renderStrainDexPanel() {
  renderStrainDex(els.strainDexContainer, {
    activeTerpene: state.activeTerpeneFilter,
    onSelectTerpene: (terpeneName) => {
      soundFX.click();
      state.activeTerpeneFilter = terpeneName || null;
      renderShelf();
    },
  });
}

/* ==========================================================================
   2.5x Hover Zoom Loupe on Macro Monitor
   ========================================================================== */

function updateZoomLoupe(clientX, clientY) {
  const strain = getSelectedStrain();
  if (!strain) return;

  const rect = els.macroViewport.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
  const y = Math.max(0, Math.min(rect.height, clientY - rect.top));

  const loupe = els.zoomLoupe;
  const loupeW = loupe.offsetWidth || 116;
  const loupeH = loupe.offsetHeight || 116;

  loupe.classList.remove('hidden');
  loupe.style.left = `${x - loupeW / 2}px`;
  loupe.style.top = `${y - loupeH / 2}px`;

  const macroUrl = getMacroImageForStrain(strain);
  loupe.style.backgroundImage = `url("${macroUrl}")`;
  loupe.style.backgroundSize = `${rect.width * LOUPE_ZOOM}px ${rect.height * LOUPE_ZOOM}px`;
  loupe.style.backgroundPosition = `${-(x * LOUPE_ZOOM - loupeW / 2)}px ${-(y * LOUPE_ZOOM - loupeH / 2)}px`;
}

function hideZoomLoupe() {
  els.zoomLoupe.classList.add('hidden');
}

/* ==========================================================================
   Stamp & Gameplay Actions
   ========================================================================== */

function handleApproveStamp() {
  if (state.visitorResolved) return;
  const strain = getSelectedStrain();

  if (!strain) {
    soundFX.error();
    setFeedback('info', 'Keine Probe auf dem Prüftisch! Wähle zuerst eine Sorte aus dem Regal.');
    return;
  }

  soundFX.stampApprove();
  const result = evaluateStrain(strain, state.currentRequest.criteria);

  if (result.passed && !state.currentRequest.isImpossible) {
    showDeskStamp('approve', 'FREIGEGEBEN');
    soundFX.success();
    setVisitorMood('happy');

    const basePoints = 100 * state.difficulty;
    const cleanBonus = state.hadMistakeOnVisitor ? 0 : 50;
    state.score += basePoints + cleanBonus;
    state.reputation = Math.min(100, state.reputation + 5);
    if (!state.hadMistakeOnVisitor) {
      state.firstTrySolves += 1;
    }

    state.visitorResolved = true;
    els.btnNextVisitor.disabled = false;
    els.btnRejectImpossible.disabled = true;

    setFeedback(
      'success',
      `Freigabe korrekt! ${strain.name} erfüllt alle Kriterien (+${basePoints + cleanBonus} Pkt.).`
    );
    updateHud();
  } else {
    state.hadMistakeOnVisitor = true;
    state.reputation = Math.max(0, state.reputation - 15);
    soundFX.error();
    setVisitorMood('annoyed');
    showDeskStamp('reject', 'FEHLER');

    const reasons = result.failures.length > 0
      ? result.failures.join(' • ')
      : 'Anfrage ist unlösbar — keine Sorte passt.';
    setFeedback('error', `Abweichung festgestellt: ${reasons}`);
    updateHud();

    if (state.reputation <= 0) {
      finishShift('Ruf auf 0% gefallen — Schicht vorzeitig beendet.');
    }
  }
}

function handleRejectStamp() {
  if (state.visitorResolved) return;
  const strain = getSelectedStrain();

  if (!strain) {
    handleRejectImpossible();
    return;
  }

  soundFX.stampReject();
  if (state.rejectedStrainIds.has(strain.id)) {
    state.rejectedStrainIds.delete(strain.id);
    clearDeskStamp();
  } else {
    state.rejectedStrainIds.add(strain.id);
    showDeskStamp('reject', 'ABGELEHNT');
  }
  renderShelf();
}

function handleRejectImpossible() {
  if (state.visitorResolved) return;
  const req = state.currentRequest;
  if (!req) return;

  soundFX.stampReject();
  if (req.matchingIds.length === 0) {
    soundFX.success();
    setVisitorMood('happy');
    const points = 150 * state.difficulty;
    state.score += points;
    state.reputation = Math.min(100, state.reputation + 5);
    if (!state.hadMistakeOnVisitor) {
      state.firstTrySolves += 1;
    }
    state.visitorResolved = true;
    els.btnNextVisitor.disabled = false;
    els.btnRejectImpossible.disabled = true;
    setFeedback(
      'success',
      `Korrekt abgelehnt! Keine Sorte im Bestand erfüllt alle Kriterien (+${points} Pkt.).`
    );
    updateHud();
  } else {
    state.hadMistakeOnVisitor = true;
    state.reputation = Math.max(0, state.reputation - 15);
    soundFX.error();
    setVisitorMood('annoyed');
    setFeedback(
      'error',
      'Fehleinschätzung! Mindestens eine Sorte im Sortenregal erfüllt alle Kriterien.'
    );
    updateHud();

    if (state.reputation <= 0) {
      finishShift('Ruf auf 0% gefallen — Schicht vorzeitig beendet.');
    }
  }
}

function startVisitor() {
  state.visitorResolved = false;
  state.hadMistakeOnVisitor = false;
  state.selectedStrainId = null;
  state.rejectedStrainIds.clear();
  state.currentRequest = generateRequest(state.strains, state.difficulty);

  updateHud();
  renderVisitor();
  renderInspectionDesk();
  renderShelf();
}

function handleNextVisitor() {
  if (!state.visitorResolved) return;
  soundFX.nextVisitor();

  if (state.visitorIndex + 1 >= VISITORS_PER_SHIFT) {
    finishShift();
    return;
  }
  state.visitorIndex += 1;
  startVisitor();
}

function finishShift(customNote = '') {
  const totalProcessed = Math.min(state.visitorIndex + 1, VISITORS_PER_SHIFT);
  const accuracy = totalProcessed > 0
    ? Math.round((state.firstTrySolves / totalProcessed) * 100)
    : 0;

  let grade = 'SOLIDE ARBEIT';
  if (state.reputation <= 0) {
    grade = 'SCHICHT ABGEBROCHEN';
  } else if (accuracy >= 85 && state.reputation >= 85) {
    grade = 'MUSTER-LABORANT';
  } else if (state.reputation < 50) {
    grade = 'ABMAHNUNG ERTEILT';
  }

  els.modalGrade.textContent = grade;
  els.modalShift.textContent = String(state.shift);
  els.modalAccuracy.textContent = `${accuracy}%`;
  els.modalScore.textContent = String(state.score);
  els.modalReputation.textContent = `${state.reputation}%`;
  els.modalNote.textContent =
    customNote ||
    'Alle Besucher-Protokolle der aktuellen Schicht wurden archiviert. Bereit für die nächste Schicht.';

  els.shiftModal.classList.remove('hidden');
}

function startNextShift() {
  soundFX.click();
  els.shiftModal.classList.add('hidden');
  state.shift += 1;
  state.visitorIndex = 0;
  if (state.reputation <= 0) {
    state.reputation = 100;
    state.score = 0;
  }
  state.firstTrySolves = 0;
  startVisitor();
}

/* ==========================================================================
   Event Wiring & Initialization
   ========================================================================== */

function bindEvents() {
  els.difficultySelect.addEventListener('change', () => {
    soundFX.click();
    state.difficulty = Number(els.difficultySelect.value) || 1;
    state.visitorIndex = 0;
    state.firstTrySolves = 0;
    startVisitor();
  });

  els.btnCrtToggle.addEventListener('click', () => {
    soundFX.click();
    const enabled = els.body.classList.toggle('crt-enabled');
    els.btnCrtToggle.textContent = enabled ? 'CRT: AN' : 'CRT: AUS';
    els.btnCrtToggle.classList.toggle('active', enabled);
    els.btnCrtToggle.setAttribute('aria-pressed', String(enabled));
  });

  els.btnSoundToggle.addEventListener('click', () => {
    const muted = soundFX.toggleMute();
    if (!muted) soundFX.click();
    els.btnSoundToggle.textContent = muted ? 'TON: AUS' : 'TON: AN';
    els.btnSoundToggle.classList.toggle('active', !muted);
    els.btnSoundToggle.setAttribute('aria-pressed', String(muted));
  });

  els.shelfSearch.addEventListener('input', () => {
    state.shelfSearchQuery = els.shelfSearch.value;
    renderShelf();
  });

  els.btnClearTerpene.addEventListener('click', () => {
    soundFX.click();
    state.activeTerpeneFilter = null;
    renderShelf();
    renderStrainDexPanel();
  });

  els.strainShelf.addEventListener('click', (event) => {
    const card = event.target.closest('.strain-card');
    if (!card) return;
    const id = card.dataset.strainId;
    if (!id) return;

    soundFX.placeItem();
    state.selectedStrainId = id;
    renderInspectionDesk();
    renderShelf();
  });

  els.btnStampApprove.addEventListener('click', handleApproveStamp);
  els.btnStampReject.addEventListener('click', handleRejectStamp);
  els.btnRejectImpossible.addEventListener('click', handleRejectImpossible);
  els.btnNextVisitor.addEventListener('click', handleNextVisitor);
  els.btnNextShift.addEventListener('click', startNextShift);

  // Macro 2.5x Hover Zoom Loupe
  els.macroViewport.addEventListener('mousemove', (e) => {
    updateZoomLoupe(e.clientX, e.clientY);
  });
  els.macroViewport.addEventListener('mouseleave', hideZoomLoupe);
  els.macroViewport.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length > 0) {
        updateZoomLoupe(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: true }
  );
  els.macroViewport.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length > 0) {
        updateZoomLoupe(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    { passive: true }
  );
  els.macroViewport.addEventListener('touchend', hideZoomLoupe);
}

async function init() {
  bindEvents();
  const result = await loadStrains();
  state.strains = result.strains || [];
  state.dataSource = result.source === 'live' ? 'live' : 'fallback';

  if (state.dataSource === 'live') {
    els.dataSourceBadge.textContent = 'LIVE';
    els.dataSourceBadge.className = 'source-badge source-live';
  } else if (result.updatedAt) {
    const d = new Date(result.updatedAt);
    const dateLabel = Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('de-DE');
    els.dataSourceBadge.textContent = dateLabel ? `STAND ${dateLabel}` : 'CANNAPREIS';
    els.dataSourceBadge.className = 'source-badge source-live';
    els.dataSourceBadge.title = `Täglicher CannaPreis-Sync (${result.totalCatalogCount || state.strains.length} Sorten)`;
  } else {
    els.dataSourceBadge.textContent = 'LOKAL';
    els.dataSourceBadge.className = 'source-badge source-local';
  }

  renderStrainDexPanel();

  if (state.strains.length === 0) {
    setFeedback('error', 'Keine Sortendaten geladen. Bitte Datenquelle prüfen.');
    return;
  }

  startVisitor();
}

init();

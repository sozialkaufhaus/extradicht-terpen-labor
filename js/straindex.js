export const TERPENE_LEXICON = [
  {
    id: 'myrcen',
    name: 'Myrcen',
    aroma: 'Erdig, moschusartig, reife Mango, Nelke',
    effects: 'Beruhigend, muskelentspannend, sedierend',
    botanicalNote: 'Häufigstes Monoterpen in Cannabis; kommt auch in Hopfen, Mango und Zitronengras vor.',
    boilingPoint: '166–168 °C',
    color: '#7cb342',
  },
  {
    id: 'limonen',
    name: 'Limonen',
    aroma: 'Frische Zitrone, Grapefruit, Orangenschale',
    effects: 'Stimmungsaufhellend, belebend, stresslösend',
    botanicalNote: 'Zyklisches Monoterpen aus Zitrusschalen; zeigt im Labor hohe Flüchtigkeit bei Wärme.',
    boilingPoint: '176 °C',
    color: '#fdd835',
  },
  {
    id: 'beta-caryophyllen',
    name: 'Beta-Caryophyllen',
    aroma: 'Schwarzer Pfeffer, Gewürznelke, warmes Holz',
    effects: 'Ausgleichend, entzündungshemmend, körperlich entspannend',
    botanicalNote: 'Einziges bekanntes Sesquiterpen mit direkter Bindung an CB2-Rezeptoren.',
    boilingPoint: '119 °C',
    color: '#ef6c00',
  },
  {
    id: 'alpha-pinen',
    name: 'Alpha-Pinen',
    aroma: 'Kiefernnadeln, Tannenharz, Rosmarin',
    effects: 'Fokussierend, klärend, atemwegserweiternd',
    botanicalNote: 'Weit verbreitetes Bicyclo-Monoterpen in Nadelbäumen; kann Kurzzeitgedächtnis-Effekte abmildern.',
    boilingPoint: '155–156 °C',
    color: '#2e7d32',
  },
  {
    id: 'linalool',
    name: 'Linalool',
    aroma: 'Lavendelblüte, Koriander, leichte Zitrusnote',
    effects: 'Angstlösend, beruhigend, schlaffördernd',
    botanicalNote: 'Terpenalkohol aus Lavendel und Basilikum; häufig gekoppelt mit anthocyanreichen Linien.',
    boilingPoint: '198 °C',
    color: '#ab47bc',
  },
  {
    id: 'terpinolen',
    name: 'Terpinolen',
    aroma: 'Muskat, Fichte, frische Kräuter, Limette',
    effects: 'Anregend, geistig wach, kreativ',
    botanicalNote: 'Selteneres Hauptterpen, typisch für klassische Sativa- und Haze-Zuchtlinien.',
    boilingPoint: '185 °C',
    color: '#26a69a',
  },
  {
    id: 'humulen',
    name: 'Humulen',
    aroma: 'Bitterhopfen, Salbei, Zedernholz',
    effects: 'Appetitzügelnd, ausgleichend, entzündungshemmend',
    botanicalNote: 'Auch als Alpha-Caryophyllen bekannt; prägt das typische Hopfen-Aroma.',
    boilingPoint: '106 °C',
    color: '#8d6e63',
  },
  {
    id: 'ocimen',
    name: 'Ocimen',
    aroma: 'Süße Kräuter, grüner Apfel, Orangenblüte',
    effects: 'Erfrischend, leicht aktivierend, klärend',
    botanicalNote: 'Hochflüchtiges Monoterpen mit natürlicher Abwehrfunktion gegen Schadinsekten.',
    boilingPoint: '100 °C',
    color: '#ec407a',
  },
];

function createEl(tag, className, textContent) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (textContent !== undefined) el.textContent = textContent;
  return el;
}

/**
 * Renders the searchable/filterable StrainDex terpene reference into `containerEl`.
 * Clicking a terpene card invokes `onSelectTerpene(terpeneName)` or `null` when toggled off.
 */
export function renderStrainDex(containerEl, { onSelectTerpene, activeTerpene } = {}) {
  if (!containerEl) return;

  let currentQuery = '';
  let currentActive = activeTerpene || null;

  containerEl.innerHTML = '';

  const root = createEl('section', 'straindex-panel');
  root.setAttribute('aria-label', 'Terpen-Lexikon');

  const header = createEl('div', 'straindex-header');
  const title = createEl('h3', 'straindex-title', 'Terpen-Lexikon');
  const countBadge = createEl('span', 'straindex-count', `${TERPENE_LEXICON.length} / ${TERPENE_LEXICON.length}`);
  header.append(title, countBadge);

  const controls = createEl('div', 'straindex-controls');
  const searchInput = createEl('input', 'straindex-search');
  searchInput.type = 'search';
  searchInput.placeholder = 'Terpen, Aroma oder Wirkung suchen...';
  searchInput.setAttribute('aria-label', 'Terpen-Lexikon durchsuchen');

  const clearBtn = createEl('button', 'straindex-clear-btn', 'Filter zurücksetzen');
  clearBtn.type = 'button';

  controls.append(searchInput, clearBtn);

  const listEl = createEl('div', 'straindex-list');
  root.append(header, controls, listEl);
  containerEl.appendChild(root);

  function updateClearVisibility() {
    clearBtn.hidden = !currentQuery && !currentActive;
  }

  function renderCards() {
    listEl.innerHTML = '';
    const q = currentQuery.trim().toLowerCase();

    const filtered = TERPENE_LEXICON.filter((terp) => {
      if (!q) return true;
      return (
        terp.name.toLowerCase().includes(q) ||
        terp.aroma.toLowerCase().includes(q) ||
        terp.effects.toLowerCase().includes(q) ||
        terp.botanicalNote.toLowerCase().includes(q)
      );
    });

    countBadge.textContent = `${filtered.length} / ${TERPENE_LEXICON.length}`;
    updateClearVisibility();

    if (filtered.length === 0) {
      listEl.appendChild(
        createEl('p', 'straindex-empty', 'Keine Terpene für diese Suche gefunden.')
      );
      return;
    }

    for (const terp of filtered) {
      const isActive = currentActive === terp.name;
      const card = createEl('button', `straindex-card${isActive ? ' is-active' : ''}`);
      card.type = 'button';
      card.dataset.terpene = terp.name;
      card.setAttribute('aria-pressed', String(isActive));
      card.style.setProperty('--terp-color', terp.color);

      const topRow = createEl('div', 'straindex-card-top');
      const nameWrap = createEl('span', 'straindex-card-name-wrap');
      const swatch = createEl('span', 'straindex-swatch');
      swatch.style.backgroundColor = terp.color;
      const nameEl = createEl('strong', 'straindex-card-name', terp.name);
      nameWrap.append(swatch, nameEl);

      const bpEl = createEl('span', 'straindex-bp', `Sdp. ${terp.boilingPoint}`);
      topRow.append(nameWrap, bpEl);

      const aromaEl = createEl('div', 'straindex-meta', `Aroma: ${terp.aroma}`);
      const effectsEl = createEl('div', 'straindex-meta', `Wirkung: ${terp.effects}`);
      const noteEl = createEl('div', 'straindex-note', terp.botanicalNote);

      card.append(topRow, aromaEl, effectsEl, noteEl);

      card.addEventListener('click', () => {
        const nextTerpene = currentActive === terp.name ? null : terp.name;
        currentActive = nextTerpene;
        renderCards();
        if (typeof onSelectTerpene === 'function') {
          onSelectTerpene(nextTerpene);
        }
      });

      listEl.appendChild(card);
    }
  }

  searchInput.addEventListener('input', (event) => {
    currentQuery = event.target.value;
    renderCards();
  });

  clearBtn.addEventListener('click', () => {
    const hadActive = Boolean(currentActive);
    currentQuery = '';
    currentActive = null;
    searchInput.value = '';
    renderCards();
    if (hadActive && typeof onSelectTerpene === 'function') {
      onSelectTerpene(null);
    }
  });

  renderCards();
}

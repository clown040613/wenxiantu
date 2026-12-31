'use strict';

/* =========================================================
   问仙途 · 洞府卷（界面与六大面板）
   ========================================================= */

function setText(id, text) {
  const el = document.getElementById(id);
  if (el && el.textContent !== text) el.textContent = text;
}

function setWidth(id, percent) {
  const el = document.getElementById(id);
  if (el) el.style.width = `${clamp(percent, 0, 100)}%`;
}

function syncTabs() {
  $$('.tab').forEach(tab => {
    const active = tab.dataset.tab === ui.tab;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  $$('.panel').forEach(panel => {
    panel.hidden = panel.dataset.panel !== ui.tab;
  });
}

function switchTab(tab) {
  if (!state || battle) return;
  const changed = ui.tab !== tab;
  ui.tab = tab;
  syncTabs();
  if (tab !== 'home') renderTab(tab);
  if (tab === 'home' && typeof resizeHeroCanvas === 'function') requestAnimationFrame(resizeHeroCanvas);
  if (changed) sfx('click');
}

function renderTab(tab) {
  if (tab === 'explore') renderExplore();
  else if (tab === 'alchemy') renderAlchemy();
  else if (tab === 'skills') renderSkills();
  else if (tab === 'market') renderMarket();
  else if (tab === 'bag') renderBag();
}

function renderCurrentTab() {
  if (!state) return;
  if (ui.tab !== 'home') renderTab(ui.tab);
}

function refreshUI() {
  if (!state) return;
  updateVitals();
  renderLog();
  renderCurrentTab();
  saveGame();
}

function flashOrbit() {
  const orbit = $('#hero-orbit');
  if (!orbit) return;
  orbit.classList.remove('is-absorbing');
  void orbit.offsetWidth;
  orbit.classList.add('is-absorbing');
  setTimeout(() => orbit.classList.remove('is-absorbing'), 700);
}

function showHeroFloat(text) {
  if (ui.tab !== 'home') return;
  const hero = $('#hero');
  if (!hero) return;
  const rect = hero.getBoundingClientRect();
  let x = rect.width * 0.72;
  let y = rect.height * 0.3;
  const orbit = $('#hero-orbit');
  if (orbit) {
    const o = orbit.getBoundingClientRect();
    x = o.left - rect.left + o.width * 0.5;
    y = o.top - rect.top + o.height * 0.25;
  }
  const el = document.createElement('span');
  el.className = 'float-qi';
  el.textContent = text;
  el.style.left = `${x + (Math.random() * 36 - 18)}px`;
  el.style.top = `${y}px`;
  hero.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function computeTip() {
  if (!state) return '';
  const st = getStage();
  const stats = getPlayerStats();
  const next = STAGES[state.stageIndex + 1];
  if (st.isFinal) return '道友已臻真仙，逍遥无拘。可继续游历山河，或在天机卷中重新开始。';
  if (state.cult >= st.cost) {
    return next.isMajorStart
      ? '修为已满，气机圆融。叩问天门前，可先备好筑基丹或破境丹，并将气血调息至充盈。'
      : `修为已满，可点击左侧「冲击${next.name}」继续精进。`;
  }
  if (state.hp < stats.maxHp * 0.4) return '气血不足四成。先在洞府调息疗伤或服一枚回春丹，莫要带伤涉险。';
  const gearId = Object.keys(state.gearInv).find(id => (state.gearInv[id] || 0) > 0);
  if (gearId) return `行囊中有法宝「${GEAR[gearId].name}」尚未认主，可在行囊中装备。`;
  const learnable = SKILLS.find(sk => sk.price > 0 && !state.learned.includes(sk.id) && state.stageIndex >= sk.req && state.stones >= sk.price);
  if (learnable) return `灵石已足，可去功法阁研习「${learnable.name}」。`;
  const craftable = RECIPES.find(recipe => recipeUnlocked(recipe) && canCraft(recipe).ok);
  if (craftable) return `丹房炉火已备，可炼制「${craftable.name}」。`;
  if (!state.equipment.weapon && state.stones >= 50) return '坊市里的青锋剑只需五十灵石，不妨先买一柄防身。';
  return '修为自行增长，闲时可去历练采药、积累灵石，或去丹房炼几炉丹药。';
}

/* ---------- 道牌与顶栏数值 ---------- */
function updateVitals() {
  if (!state) return;
  const st = getStage();
  const stats = getPlayerStats();
  const origin = stats.origin;
  const maxCult = st.cost;
  state.cult = st.isFinal ? 0 : clamp(state.cult, 0, maxCult);
  state.hp = clamp(state.hp, 1, stats.maxHp);

  setText('res-stones', fmt(state.stones));
  setText('res-days', `第 ${fmt(state.day)} 日`);
  setText('res-life', `${fmt(getAge())} / ${fmt(getLifespan())} 载`);

  setText('char-glyph', origin.glyph);
  setText('char-name', state.name);
  setText('char-origin', `${origin.name} · ${origin.kind}`);
  setText('char-realm', st.name);
  $('#char-realm')?.classList.toggle('is-long', st.name.length >= 5);
  setText('char-power', `战力 ${fmt(stats.power)}`);
  setText('char-realm-sub', st.isFinal
    ? '逍遥无拘，长生久视'
    : (state.cult >= maxCult ? '修为圆满，可叩问新境' : `距下一境尚需 ${fmt(maxCult - state.cult)} 修为`));

  const cultPct = maxCult > 0 ? clamp(state.cult / maxCult * 100, 0, 100) : 100;
  setText('char-cult-num', st.isFinal ? '道法自然' : `${fmt(state.cult)} / ${fmt(maxCult)}`);
  setWidth('char-cult-fill', cultPct);
  const cultBar = $('#char-cult-fill')?.parentElement;
  if (cultBar) {
    cultBar.classList.toggle('is-full', !st.isFinal && state.cult >= maxCult);
    cultBar.setAttribute('aria-valuenow', String(Math.round(cultPct)));
  }
  setText('char-rate', st.isFinal ? '已臻真仙，修为不再增长' : `每息 +${fmtRate(stats.cultRate)} 修为`);

  const btnBreak = $('#btn-break');
  const next = STAGES[state.stageIndex + 1];
  if (btnBreak) {
    btnBreak.classList.remove('ready', 'major');
    if (st.isFinal) {
      btnBreak.disabled = true;
      btnBreak.textContent = '已臻真仙 · 逍遥无拘';
    } else if (state.cult >= maxCult && next) {
      btnBreak.disabled = false;
      let label = next.isMajorStart ? `叩问天门 · ${next.name}` : `冲击「${next.name}」`;
      btnBreak.textContent = label;
      btnBreak.classList.add('ready');
      if (next.isMajorStart) btnBreak.classList.add('major');
    } else {
      btnBreak.disabled = true;
      btnBreak.textContent = '修为未满';
    }
  }

  const hpPct = clamp(state.hp / stats.maxHp * 100, 0, 100);
  setText('char-hp-num', `${fmt(state.hp)} / ${fmt(stats.maxHp)}`);
  setWidth('char-hp-fill', hpPct);
  const hpBar = $('#char-hp-fill')?.parentElement;
  if (hpBar) hpBar.setAttribute('aria-valuenow', String(Math.round(hpPct)));

  setText('stat-atk', fmt(stats.atk));
  setText('stat-def', fmt(stats.def));
  setText('stat-qi', fmt(stats.maxQi));
  setText('stat-comp', fmt(state.comprehension));
  setText('stat-luck', fmt(stats.luck));
  setText('stat-crit', `${Math.round(stats.crit * 100)}%`);

  const age = getAge();
  const life = getLifespan();
  const lifePct = clamp(age / life * 100, 0, 100);
  setText('char-life-num', `${fmt(age)} / ${fmt(life)} 载`);
  setWidth('char-life-fill', Math.max(1.5, lifePct));
  const lifeBar = $('#char-life-fill')?.parentElement;
  if (lifeBar) lifeBar.setAttribute('aria-valuenow', String(Math.round(lifePct)));
  setText('char-days', `道历 · 第 ${fmt(state.day)} 日`);

  setText('hero-realm', st.name);
  setText('hero-rate', st.isFinal ? '道法自然 · 已臻真仙' : `每息 +${fmtRate(stats.cultRate)} 修为 · 周天自行运转`);
  const gain = st.isFinal ? 0 : Math.max(1, Math.round(stats.cultRate * 5));
  setText('breathe-gain', st.isFinal ? '道法自然' : `+${fmt(gain)} 修为`);
  const btnBreathe = $('#btn-breathe');
  if (btnBreathe) {
    btnBreathe.disabled = st.isFinal;
    btnBreathe.title = st.isFinal ? '已臻真仙，无需再纳' : '点击吐纳，引气入体（空格键）';
  }
  const btnRest = $('#btn-rest');
  if (btnRest) btnRest.disabled = state.hp >= stats.maxHp;

  const sndBtn = $('#btn-sound');
  if (sndBtn) {
    sndBtn.classList.toggle('is-off', !state.sound);
    sndBtn.textContent = state.sound ? '音' : '静';
    sndBtn.title = state.sound ? '音效：开' : '音效：关';
    sndBtn.setAttribute('aria-pressed', state.sound ? 'true' : 'false');
  }
  setText('home-tip-text', computeTip());
}

function renderLog() {
  const list = $('#log-list');
  if (!list) return;
  if (!state || !state.logs.length) {
    list.innerHTML = '<div class="log-empty"><span>录</span><p>道途尚静，落笔待君。</p></div>';
    return;
  }
  list.innerHTML = state.logs.map(entry => {
    const meta = LOG_LABELS[entry.t] || LOG_LABELS.system;
    return `<article class="log-item">
      <div class="log-meta"><span class="log-type ${meta.cls}">${meta.label}</span><span class="log-day">第 ${fmt(entry.d)} 日</span></div>
      <p>${esc(entry.x)}</p>
    </article>`;
  }).join('');
}

/* ---------- 洞府操作 ---------- */
function breathe() {
  if (!state || battle) return;
  const now = performance.now();
  if (now < ui.breatheReadyAt) return;
  const st = getStage();
  if (st.isFinal) return;
  if (state.cult >= st.cost) {
    const next = STAGES[state.stageIndex + 1];
    toast(`修为已满，${next.isMajorStart ? '可叩问天门' : '可冲击新境'}`, 'gold');
    return;
  }
  const stats = getPlayerStats();
  const before = state.cult;
  const gain = Math.max(1, Math.round(stats.cultRate * 5));
  state.cult = Math.min(st.cost, before + gain);
  const actual = Math.max(0.1, Math.round((state.cult - before) * 10) / 10);
  const actualText = Number.isInteger(actual) ? fmt(actual) : actual.toFixed(1);
  ui.breatheReadyAt = now + 260;

  flashOrbit();
  if (typeof triggerHeroBurst === 'function') triggerHeroBurst();
  showHeroFloat(`+${actualText} 修为`);
  const btn = $('#btn-breathe');
  if (btn) {
    btn.classList.add('is-cooling');
    setTimeout(() => btn.classList.remove('is-cooling'), 180);
  }
  sfx('breathe');
  updateVitals();
  if (before < st.cost && state.cult >= st.cost) onCultFull();
}

function onCultFull() {
  if (!state) return;
  const next = STAGES[state.stageIndex + 1];
  if (!next) return;
  addLog(state, 'cult', `修为圆满，气机充盈，已可冲击「${next.name}」。`);
  sfx('full');
  renderLog();
  saveGame();
}

function restHeal() {
  if (!state || battle) return;
  const stats = getPlayerStats();
  if (state.hp >= stats.maxHp) {
    toast('气血充盈，无需调息', 'info');
    return;
  }
  const before = state.hp;
  state.day += 2;
  state.hp = Math.min(stats.maxHp, state.hp + Math.round(stats.maxHp * 0.35));
  const healed = state.hp - before;
  addLog(state, 'cult', `于洞府中调息两日，气血回复 ${fmt(healed)}。`);
  sfx('heal');
  toast(`调息完毕 · 气血 +${fmt(healed)}`, 'good');
  refreshUI();
}

/* ---------- 历练 ---------- */
function renderExplore() {
  const panel = $('#panel-explore');
  if (!panel || !state) return;
  const cards = LOCATIONS.map(loc => {
    const locked = state.stageIndex < loc.unlockStage;
    const reqName = STAGES[loc.unlockStage].name;
    const enemies = loc.enemies.filter(enemy => !enemy.eventOnly);
    const enemyTags = enemies.map(enemy => `<span class="tag tag--enemy">${esc(enemy.name)}</span>`).join('');
    const herbTags = loc.drops.slice().sort((a, b) => b.chance - a.chance).slice(0, 3)
      .map(drop => `<span class="tag tag--herb">${esc(MATERIALS[drop.id].name)}</span>`).join('');
    return `<article class="loc-card ${locked ? 'is-locked' : ''}">
      <div class="loc-top">
        <div class="loc-badge" aria-hidden="true">${esc(loc.glyph)}</div>
        <span class="loc-stage">${locked ? `${reqName}可入` : `${reqName} · 已开放`}</span>
      </div>
      <h3 class="loc-name">${esc(loc.name)}</h3>
      <p class="loc-desc">${esc(loc.desc)}</p>
      <div class="loc-tags" aria-label="可能遭遇与掉落">${enemyTags}${herbTags}</div>
      <div class="loc-foot">
        <span class="loc-cost">耗时 <b>${loc.days} 日</b> · 或遇奇缘</span>
        <button class="loc-btn" type="button" data-explore="${loc.id}" ${locked ? 'disabled' : ''}>${locked ? '尚未解锁' : '前往历练'}</button>
      </div>
    </article>`;
  }).join('');

  panel.innerHTML = `
    <div class="panel-head">
      <div>
        <div class="panel-kicker">历练 · 寻缘</div>
        <h1 class="panel-title">山门外</h1>
        <p class="panel-desc">山高水远，机缘与凶险同在。择一处前往历练，可能遭遇妖兽、奇遇，或拾得灵材。妖兽不会留情，记得先整备气血与法宝。</p>
      </div>
    </div>
    <div class="explore-grid">${cards}</div>
    <div class="panel-note">每次历练都会推进道历。战败并不会身死道消——你会被过路修士救回洞府，但会损失部分灵石与修为，并需调息数日。</div>`;

  $$('[data-explore]', panel).forEach(btn => {
    btn.addEventListener('click', () => exploreLocation(btn.dataset.explore));
  });
}

function exploreLocation(locId) {
  if (!state || battle || ui.modal) return;
  const loc = LOCATIONS.find(item => item.id === locId);
  if (!loc || state.stageIndex < loc.unlockStage) return;
  state.day += loc.days;
  addLog(state, 'explore', `你进入「${loc.name}」，寻幽探秘。`);
  updateVitals();
  renderLog();
  saveGame();

  const roll = Math.random();
  if (roll < 0.50) {
    const pool = loc.enemies.filter(enemy => !enemy.eventOnly);
    openBattle({ loc, enemyDef: pick(pool), title: loc.name, subtitle: '山野遭遇' });
  } else if (roll < 0.80) {
    let ev = pick(loc.events);
    if (loc.events.length > 1 && ev.id === ui.lastEventId) {
      ev = loc.events[(loc.events.indexOf(ev) + 1) % loc.events.length];
    }
    ui.lastEventId = ev.id;
    openNarrativeEvent(loc, ev);
  } else {
    openDiscovery(loc, pick(loc.discoveries));
  }
}

/* ---------- 丹房 ---------- */
function cauldronSvg() {
  return `<svg class="furnace" viewBox="0 0 240 220" role="img" aria-label="玄铁三足丹炉">
    <defs>
      <radialGradient id="fGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0" stop-color="#ffd88a" stop-opacity=".9"/>
        <stop offset=".55" stop-color="#f39a4c" stop-opacity=".35"/>
        <stop offset="1" stop-color="#f39a4c" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="fBronze" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#e6c58b"/><stop offset=".42" stop-color="#aa7f48"/><stop offset="1" stop-color="#553b1f"/>
      </linearGradient>
      <linearGradient id="fBody" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#8f6b3d"/><stop offset=".45" stop-color="#5d4224"/><stop offset="1" stop-color="#2d1f10"/>
      </linearGradient>
      <linearGradient id="fDark" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#c59a5b"/><stop offset="1" stop-color="#4a331b"/>
      </linearGradient>
      <filter id="fBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>
    </defs>
    <ellipse cx="120" cy="202" rx="86" ry="10" fill="#04100d" opacity=".65"/>
    <ellipse cx="120" cy="176" rx="64" ry="17" fill="url(#fGlow)" filter="url(#fBlur)"/>
    <g class="flame f1"><path d="M103 176 C94 164 106 154 101 142 C113 149 118 163 114 176 Z" fill="#f6a44d" opacity=".9"/></g>
    <g class="flame f2"><path d="M116 177 C107 161 122 150 119 134 C132 146 136 162 130 177 Z" fill="#ffcf76" opacity=".95"/></g>
    <g class="flame f3"><path d="M131 177 C128 168 138 160 136 149 C146 157 150 168 146 177 Z" fill="#f08d3f" opacity=".88"/></g>
    <g class="smoke s1" fill="none" stroke="#f0dcb7" stroke-width="4" stroke-linecap="round"><path d="M113 44 C105 34 121 28 114 14"/></g>
    <g class="smoke s2" fill="none" stroke="#f0dcb7" stroke-width="4" stroke-linecap="round"><path d="M129 42 C137 32 122 24 130 10"/></g>
    <g class="smoke s3" fill="none" stroke="#f0dcb7" stroke-width="3" stroke-linecap="round"><path d="M122 43 C117 35 127 29 123 19"/></g>
    <g fill="none" stroke="url(#fBronze)" stroke-width="11" stroke-linecap="round">
      <path d="M73 82 C48 84 45 109 68 113"/>
      <path d="M167 82 C192 84 195 109 172 113"/>
      <path d="M99 165 L91 194"/><path d="M141 165 L149 194"/><path d="M120 168 L120 198"/>
    </g>
    <path d="M62 76 C62 94 74 108 88 126 C96 137 103 146 103 155 L137 155 C137 146 144 137 152 126 C166 108 178 94 178 76 Z" fill="url(#fBody)"/>
    <path d="M62 80 C76 91 98 98 120 98 C142 98 164 91 178 80 L178 73 L62 73 Z" fill="url(#fBronze)"/>
    <path d="M82 94 C88 118 104 140 112 152" fill="none" stroke="#f4d7a4" stroke-width="2.5" stroke-linecap="round" opacity=".32"/>
    <path d="M154 92 C149 110 138 126 130 135" fill="none" stroke="#f4d7a4" stroke-width="2" stroke-linecap="round" opacity=".16"/>
    <rect x="54" y="62" width="132" height="17" rx="8.5" fill="url(#fBronze)"/>
    <rect x="64" y="66" width="112" height="3" rx="1.5" fill="#fff2d7" opacity=".28"/>
    <path d="M83 52 C89 35 151 35 157 52 C146 60 94 60 83 52 Z" fill="url(#fDark)"/>
    <rect x="92" y="44" width="56" height="3" rx="1.5" fill="#fff2d7" opacity=".22"/>
    <circle cx="120" cy="35" r="8.5" fill="url(#fBronze)"/>
    <circle cx="117" cy="32" r="2.2" fill="#fff2d7" opacity=".35"/>
    <circle cx="120" cy="112" r="23" fill="none" stroke="#e6c58b" stroke-width="1.2" opacity=".3"/>
    <path d="M108 112 C108 105 113 101 120 101 C127 101 132 105 132 112 C132 119 127 123 120 123 C113 123 108 119 108 112 Z" fill="none" stroke="#f0d29c" stroke-width="1.4" opacity=".45"/>
    <circle cx="120" cy="112" r="3" fill="#f3d59d" opacity=".6"/>
  </svg>`;
}

function canCraft(recipe, s = state) {
  if (s.stageIndex < recipe.req) return { ok: false, reason: 'stage' };
  for (const [id, need] of Object.entries(recipe.materials)) {
    if ((s.materials[id] || 0) < need) return { ok: false, reason: 'materials' };
  }
  return { ok: true, reason: '' };
}

function renderAlchemy() {
  const panel = $('#panel-alchemy');
  if (!panel || !state) return;
  if (!ui.selectedRecipe || !RECIPES.some(recipe => recipe.id === ui.selectedRecipe)) {
    ui.selectedRecipe = RECIPES[0].id;
  }
  const selected = RECIPES.find(recipe => recipe.id === ui.selectedRecipe);
  const unlocked = recipeUnlocked(selected);
  const chance = getAlchemyChance(selected);
  const craftable = canCraft(selected);
  const matsHtml = Object.entries(selected.materials).map(([id, need]) => {
    const have = state.materials[id] || 0;
    return `<div class="mat-row ${have >= need ? 'ok' : 'lack'}"><span>${MATERIALS[id].name}</span><b>${have} / ${need}</b></div>`;
  }).join('');
  const listHtml = RECIPES.map(recipe => {
    const open = recipeUnlocked(recipe);
    const ready = open && canCraft(recipe).ok;
    const isSelected = recipe.id === selected.id;
    const stateLabel = !open ? `需${STAGES[recipe.req].name}` : (ready ? '可炼制' : '灵材不足');
    return `<button type="button" class="recipe-item ${open ? '' : 'is-locked'} ${isSelected ? 'is-selected' : ''}" data-recipe="${recipe.id}">
      <div class="recipe-glyph" aria-hidden="true">${recipe.glyph}</div>
      <div class="recipe-body">
        <div class="recipe-name">${recipe.name}<span class="recipe-state ${ready ? 'is-craftable' : ''}">${stateLabel}</span></div>
        <div class="recipe-sub">${recipe.desc}</div>
      </div>
    </button>`;
  }).join('');
  const last = ui.lastAlchemy && ui.lastAlchemy.recipe === selected.id ? ui.lastAlchemy : null;
  const resultHtml = last
    ? `<div class="cauldron-result ${last.ok ? 'ok' : 'fail'}"><b>${last.ok ? '丹成' : '炉火失控'}</b> · ${esc(last.text)}</div>`
    : '';
  const buttonLabel = !unlocked ? '境界未至' : (craftable.ok ? '开炉炼丹' : '灵材不足');

  panel.innerHTML = `
    <div class="panel-head">
      <div>
        <div class="panel-kicker">丹房 · 炉火</div>
        <h1 class="panel-title">一炉风月</h1>
        <p class="panel-desc">灵材入炉，成与不成，七分火候，三分天意。品阶越高、悟性越深，丹成之机越稳。</p>
      </div>
    </div>
    <div class="alchemy-layout">
      <section class="cauldron-card" aria-label="丹炉">
        <div class="cauldron-art">${cauldronSvg()}</div>
        <div class="cauldron-kicker">丹炉 · 玄铁三足鼎</div>
        <h2 class="cauldron-name">${selected.name}</h2>
        <p class="cauldron-desc">${unlocked ? selected.desc : `境界不足，需达到「${STAGES[selected.req].name}」方可开炉炼制。`}</p>
        <div class="recipe-mats">${matsHtml}</div>
        <div class="chance-row"><span>成丹之机（悟性加成已计入）</span><b>${pct(chance)}</b></div>
        <button type="button" class="btn btn-gold" id="btn-craft" ${(!unlocked || !craftable.ok) ? 'disabled' : ''}>${buttonLabel}</button>
        ${resultHtml}
      </section>
      <section class="recipe-side" aria-label="丹方">
        <div class="side-heading">丹方 <small>共 ${RECIPES.length} 卷 · 点击查看</small></div>
        <div class="recipe-list">${listHtml}</div>
      </section>
    </div>
    <div class="panel-note">炼丹耗时 2–5 日不等，失败会损耗全部灵材。洗髓丹与延寿丹可在行囊中服用；筑基丹、破境丹留待叩问天门时使用。</div>`;

  $$('[data-recipe]', panel).forEach(btn => {
    btn.addEventListener('click', () => {
      if (ui.selectedRecipe !== btn.dataset.recipe) {
        ui.selectedRecipe = btn.dataset.recipe;
        ui.lastAlchemy = null;
        sfx('click');
        renderAlchemy();
      }
    });
  });
  const craftBtn = $('#btn-craft', panel);
  if (craftBtn) craftBtn.addEventListener('click', craftSelected);
}

function craftSelected() {
  if (!state || battle) return;
  const recipe = RECIPES.find(item => item.id === ui.selectedRecipe);
  if (!recipe) return;
  if (!recipeUnlocked(recipe)) {
    toast(`需达到「${STAGES[recipe.req].name}」方可炼制${recipe.name}`, 'warn');
    sfx('fail');
    return;
  }
  const check = canCraft(recipe);
  if (!check.ok) {
    toast('灵材不足，先去看看丹方所需', 'warn');
    sfx('fail');
    return;
  }
  Object.entries(recipe.materials).forEach(([id, need]) => {
    state.materials[id] -= need;
    if (state.materials[id] <= 0) delete state.materials[id];
  });
  state.day += recipe.days;
  state.record.alchemy += 1;
  const chance = getAlchemyChance(recipe);
  const ok = Math.random() < chance;
  if (ok) {
    addConsumable(state, recipe.id, 1);
    state.record.crafted += 1;
    ui.lastAlchemy = { recipe: recipe.id, ok: true, text: recipe.successText };
    addLog(state, 'alchemy', `开炉炼制「${recipe.name}」，丹成，已收入行囊。`);
    sfx('success');
    toast(`丹成 · ${recipe.name} ×1`, 'gold');
  } else {
    ui.lastAlchemy = { recipe: recipe.id, ok: false, text: `炉中黑烟骤起，${recipe.name}未能成形，灵材尽数化为灰烬。` };
    addLog(state, 'alchemy', `开炉炼制「${recipe.name}」，火候失控，灵材尽毁。`);
    sfx('fail');
    toast(`炼丹失败 · ${recipe.name}`, 'warn');
  }
  refreshUI();
}

/* ---------- 功法 ---------- */
function skillCardHtml(skill) {
  const learned = state.learned.includes(skill.id);
  const unlocked = state.stageIndex >= skill.req;
  const affordable = state.stones >= skill.price;
  const isPassive = skill.type === 'passive';
  const badge = skill.basic ? '本命' : (isPassive ? '心法' : '术法');
  let left;
  let right;
  if (learned) {
    left = '已修习';
    right = `<span class="skill-learned-tag">${skill.basic ? '本命法诀' : (isPassive ? '心法常驻' : (skill.qi ? `耗真气 ${skill.qi}` : '无消耗'))}</span>`;
  } else if (!unlocked) {
    left = `需达到 ${STAGES[skill.req].name}`;
    right = `<button type="button" class="skill-btn" disabled>境界未至</button>`;
  } else {
    left = affordable ? '灵石充足' : `尚缺 ${fmt(skill.price - state.stones)} 灵石`;
    right = `<button type="button" class="skill-btn ${affordable ? 'gold' : ''}" data-learn="${skill.id}">研习 · ${fmt(skill.price)} 灵石</button>`;
  }
  return `<article class="skill-card ${isPassive ? 'is-passive' : ''} ${learned ? 'is-learned' : ''}">
    <div class="skill-icon" aria-hidden="true">${skill.glyph}</div>
    <div class="skill-body">
      <div class="skill-title-row"><span class="skill-name">${skill.name}</span><span class="skill-badge ${isPassive ? 'passive' : 'active'}">${badge}</span></div>
      <p class="skill-desc">${skill.desc}</p>
      <div class="skill-foot"><span class="skill-req">${left}</span>${right}</div>
    </div>
  </article>`;
}

function renderSkills() {
  const panel = $('#panel-skills');
  if (!panel || !state) return;
  const active = SKILLS.filter(skill => skill.type === 'active');
  const passive = SKILLS.filter(skill => skill.type === 'passive');
  panel.innerHTML = `
    <div class="panel-head">
      <div>
        <div class="panel-kicker">功法 · 传承</div>
        <h1 class="panel-title">法由心生</h1>
        <p class="panel-desc">术法可在斗法中消耗真气施展，心法研习后永久生效。境界到了，功法阁的门自然会为你打开；研习耗时 1 日。</p>
      </div>
    </div>
    <section class="skills-group" aria-label="术法">
      <div class="skills-group-title">术法 <small>战中催动 · 真气为引</small></div>
      <div class="skill-grid">${active.map(skillCardHtml).join('')}</div>
    </section>
    <section class="skills-group" aria-label="心法">
      <div class="skills-group-title">心法 <small>研习后自行生效</small></div>
      <div class="skill-grid">${passive.map(skillCardHtml).join('')}</div>
    </section>
    <div class="panel-note">已修习 ${state.learned.length} / ${SKILLS.length} 门功法。功法越往后越贵，但每一门都会陪你走到最后。</div>`;

  $$('[data-learn]', panel).forEach(btn => {
    btn.addEventListener('click', () => learnSkill(btn.dataset.learn));
  });
}

function learnSkill(id) {
  if (!state || battle) return;
  const skill = SKILL_BY_ID[id];
  if (!skill || skill.price <= 0 || state.learned.includes(id)) return;
  if (state.stageIndex < skill.req) {
    toast(`需达到「${STAGES[skill.req].name}」方可研习${skill.name}`, 'warn');
    sfx('fail');
    return;
  }
  if (state.stones < skill.price) {
    toast(`灵石不足，尚缺 ${fmt(skill.price - state.stones)} 灵石`, 'warn');
    sfx('fail');
    return;
  }
  state.stones -= skill.price;
  state.learned.push(id);
  state.day += 1;
  addLog(state, 'skill', `研习「${skill.name}」有成。${skill.type === 'active' ? '自此可于斗法中施展。' : '心法自行运转，根基渐厚。'}`);
  sfx('success');
  toast(`已修习 · ${skill.name}`, 'gold');
  refreshUI();
}

/* ---------- 坊市 ---------- */
function renderMarket() {
  const panel = $('#panel-market');
  if (!panel || !state) return;
  const tabs = [
    { id: 'pills', label: '丹药铺' },
    { id: 'materials', label: '灵材行' },
    { id: 'gear', label: '万宝阁' }
  ];
  if (!tabs.some(tab => tab.id === ui.marketTab)) ui.marketTab = 'pills';

  let rows = '';
  let emptyText = '';
  if (ui.marketTab === 'pills') {
    rows = Object.values(CONSUMABLES).filter(item => item.price > 0).map(item => {
      const owned = state.consumables[item.id] || 0;
      const can = state.stones >= item.price;
      return `<article class="shop-row">
        <div class="shop-glyph" aria-hidden="true">${item.glyph}</div>
        <div class="shop-info"><div class="shop-name">${item.name}</div><div class="shop-desc">${item.desc}</div></div>
        <div class="shop-buy">
          <div class="shop-owned">已拥有 ${fmt(owned)}</div>
          <span class="price">${fmt(item.price)} 灵石</span>
          <button type="button" class="buy-btn" data-buy="pill" data-id="${item.id}" ${can ? '' : 'disabled'}>购买</button>
        </div>
      </article>`;
    }).join('');
  } else if (ui.marketTab === 'materials') {
    rows = Object.values(MATERIALS).filter(item => item.priceBuy > 0).map(item => {
      const owned = state.materials[item.id] || 0;
      const can = state.stones >= item.priceBuy;
      return `<article class="shop-row">
        <div class="shop-glyph" aria-hidden="true">${item.glyph}</div>
        <div class="shop-info"><div class="shop-name">${item.name}</div><div class="shop-desc">${item.desc}</div></div>
        <div class="shop-buy">
          <div class="shop-owned">现有 ${fmt(owned)}</div>
          <span class="price">${fmt(item.priceBuy)} 灵石</span>
          <button type="button" class="buy-btn" data-buy="material" data-id="${item.id}" ${can ? '' : 'disabled'}>购买</button>
        </div>
      </article>`;
    }).join('');
  } else {
    const gearList = Object.values(GEAR).sort((a, b) => (a.req - b.req) || (a.price - b.price));
    rows = gearList.map(gear => {
      const owned = state.gearInv[gear.id] || 0;
      const stageOk = state.stageIndex >= gear.req;
      const can = stageOk && state.stones >= gear.price;
      const reqText = gear.req > 0 ? `需 ${STAGES[gear.req].name}` : '炼气一层即可驾驭';
      return `<article class="shop-row rarity-${gear.rarity}">
        <div class="shop-glyph" aria-hidden="true">${gear.glyph}</div>
        <div class="shop-info">
          <div class="shop-name">${gear.name}<span class="rarity-label ${RARITY[gear.rarity].cls}">${RARITY[gear.rarity].name}</span><span class="rarity-label">${SLOTS[gear.slot].name}</span></div>
          <div class="shop-desc">${gear.desc}</div>
          <div class="gear-stats">${gearStatParts(gear).map(part => `<span>${part}</span>`).join('')}</div>
          <div class="shop-req ${stageOk ? 'is-met' : ''}">${reqText}${stageOk ? ' · 已可驾驭' : ''}</div>
        </div>
        <div class="shop-buy">
          <div class="shop-owned">已拥有 ${fmt(owned)}</div>
          <span class="price">${fmt(gear.price)} 灵石</span>
          <button type="button" class="buy-btn" data-buy="gear" data-id="${gear.id}" ${can ? '' : 'disabled'}>购买</button>
        </div>
      </article>`;
    }).join('');
  }

  const descMap = {
    pills: '疗伤、养气，皆在此处。丹药铺只卖最寻常的两种丹药，珍稀丹丸还需自己开炉炼制。',
    materials: '灵材行只做筑基前的寻常生意：凝露草、赤阳花、血灵芝与玄冰草，明码标价，童叟无欺。',
    gear: '法宝有灵，择主而事。境界不足时，即便买下也难以驾驭；每一件都会即时改变你的属性。'
  };
  const subTabs = tabs.map(tab => `<button type="button" class="sub-tab ${ui.marketTab === tab.id ? 'is-active' : ''}" data-market-tab="${tab.id}">${tab.label}</button>`).join('');
  panel.innerHTML = `
    <div class="panel-head">
      <div>
        <div class="panel-kicker">坊市 · 青石集</div>
        <h1 class="panel-title">人间烟火</h1>
        <p class="panel-desc">${descMap[ui.marketTab]}</p>
      </div>
    </div>
    <div class="sub-tabs" role="tablist" aria-label="坊市分类">${subTabs}</div>
    <div class="shop-list">${rows || `<div class="empty-state"><span>市</span><p>${emptyText || '此处暂无一物。'}</p></div>`}</div>
    <div class="panel-note">灵石来自历练、奇遇与出售多余法宝。凡骨道心的「灵石获取 +15%」同样作用于历练所得。</div>`;

  $$('[data-market-tab]', panel).forEach(btn => {
    btn.addEventListener('click', () => {
      if (ui.marketTab === btn.dataset.marketTab) return;
      ui.marketTab = btn.dataset.marketTab;
      sfx('click');
      renderMarket();
    });
  });
  $$('[data-buy]', panel).forEach(btn => {
    btn.addEventListener('click', () => buyItem(btn.dataset.buy, btn.dataset.id));
  });
}

function buyItem(kind, id) {
  if (!state || battle) return;
  if (kind === 'pill') {
    const item = CONSUMABLES[id];
    if (!item || !item.price) return;
    if (state.stones < item.price) { toast('灵石不足', 'warn'); sfx('fail'); return; }
    state.stones -= item.price;
    addConsumable(state, id, 1);
    addLog(state, 'market', `于坊市购得「${item.name}」×1，耗灵石 ${fmt(item.price)}。`);
    sfx('coin');
    toast(`购得 · ${item.name} ×1`, 'good');
    refreshUI();
  } else if (kind === 'material') {
    const item = MATERIALS[id];
    if (!item || !item.priceBuy) return;
    if (state.stones < item.priceBuy) { toast('灵石不足', 'warn'); sfx('fail'); return; }
    state.stones -= item.priceBuy;
    addMaterial(state, id, 1);
    addLog(state, 'market', `于坊市购得「${item.name}」×1，耗灵石 ${fmt(item.priceBuy)}。`);
    sfx('coin');
    toast(`购得 · ${item.name} ×1`, 'good');
    refreshUI();
  } else if (kind === 'gear') {
    const gear = GEAR[id];
    if (!gear) return;
    if (state.stageIndex < gear.req) {
      toast(`需达到「${STAGES[gear.req].name}」方可驾驭${gear.name}`, 'warn');
      sfx('fail');
      return;
    }
    if (state.stones < gear.price) { toast('灵石不足', 'warn'); sfx('fail'); return; }
    state.stones -= gear.price;
    addGear(state, id, 1);
    addLog(state, 'market', `于坊市购得法宝「${gear.name}」，耗灵石 ${fmt(gear.price)}。`);
    sfx('coin');
    toast(`购得法宝 · ${gear.name}`, 'gold');
    refreshUI();
  }
}

/* ---------- 行囊 ---------- */
function pillUseInfo(id) {
  const stats = getPlayerStats();
  const st = getStage();
  if (id === 'huichun') {
    const full = state.hp >= stats.maxHp;
    return { disabled: full, label: full ? '气血已满' : '服用', title: full ? '气血充盈，无需服用' : '回复 55% 气血' };
  }
  if (id === 'juqi') {
    const full = st.isFinal || state.cult >= st.cost;
    return { disabled: full, label: full ? '修为已满' : '服用', title: full ? '修为已满，先突破境界' : '增加当前境界所需 12% 修为' };
  }
  if (id === 'zhuji' || id === 'pojing') {
    return { disabled: true, label: '破境时用', title: '叩问天门时服用' };
  }
  return { disabled: false, label: '服用', title: '' };
}

function renderBag() {
  const panel = $('#panel-bag');
  if (!panel || !state) return;
  const tabs = [
    { id: 'pills', label: '丹药' },
    { id: 'materials', label: '灵材' },
    { id: 'gear', label: '法宝' }
  ];
  if (!tabs.some(tab => tab.id === ui.bagTab)) ui.bagTab = 'pills';

  const slotHtml = ['weapon', 'robe', 'accessory'].map(slot => {
    const id = state.equipment[slot];
    const gear = id ? GEAR[id] : null;
    if (!gear) {
      return `<div class="equip-slot">
        <div class="slot-label"><span>${SLOTS[slot].name}</span><span aria-hidden="true">${SLOTS[slot].glyph}</span></div>
        <div class="slot-empty">尚未装备</div>
      </div>`;
    }
    return `<div class="equip-slot is-filled">
      <div class="slot-label"><span>${SLOTS[slot].name}</span><button type="button" class="slot-unequip" data-unequip="${slot}">卸下</button></div>
      <div class="slot-body">
        <div class="slot-glyph rarity-${gear.rarity}" aria-hidden="true">${gear.glyph}</div>
        <div class="slot-text">
          <div class="slot-name">${gear.name}</div>
          <div class="slot-stats">${gearStatParts(gear).join('<br>')}</div>
        </div>
      </div>
    </div>`;
  }).join('');

  const pillCount = Object.values(state.consumables).reduce((sum, n) => sum + n, 0);
  const materialKinds = Object.values(state.materials).filter(n => n > 0).length;
  const gearCount = Object.values(state.gearInv).reduce((sum, n) => sum + n, 0);
  const countMap = { pills: pillCount, materials: materialKinds, gear: gearCount };
  const subTabs = tabs.map(tab => `<button type="button" class="sub-tab ${ui.bagTab === tab.id ? 'is-active' : ''}" data-bag-tab="${tab.id}">${tab.label}<em>${fmt(countMap[tab.id])}</em></button>`).join('');

  let content = '';
  if (ui.bagTab === 'pills') {
    const rows = Object.values(CONSUMABLES).filter(item => (state.consumables[item.id] || 0) > 0).map(item => {
      const count = state.consumables[item.id];
      const info = pillUseInfo(item.id);
      return `<article class="bag-row">
        <div class="bag-glyph" aria-hidden="true">${item.glyph}</div>
        <div class="bag-info"><div class="bag-name">${item.name}</div><div class="bag-desc">${item.desc}</div></div>
        <div class="bag-actions">
          <div class="bag-count"><span>持有</span><b>×${fmt(count)}</b></div>
          <div class="bag-actions-row">
            <button type="button" class="use-btn" data-use="${item.id}" ${info.disabled ? 'disabled' : ''} title="${esc(info.title)}">${info.label}</button>
          </div>
        </div>
      </article>`;
    }).join('');
    content = rows || `<div class="empty-state"><span>丹</span><p>丹瓶空空。可去丹房炼制，或在坊市丹药铺买几枚应急。</p></div>`;
  } else if (ui.bagTab === 'materials') {
    const cards = Object.values(MATERIALS).filter(item => (state.materials[item.id] || 0) > 0).map(item => {
      const count = state.materials[item.id];
      return `<article class="material-card">
        <div class="material-glyph" aria-hidden="true">${item.glyph}</div>
        <div class="material-body">
          <div class="material-name">${item.name}<b>×${fmt(count)}</b></div>
          <div class="material-desc">${item.desc}</div>
        </div>
      </article>`;
    }).join('');
    content = cards ? `<div class="material-grid">${cards}</div>` : `<div class="empty-state"><span>材</span><p>灵材尚缺。去山门外历练采药，或到坊市灵材行看看。</p></div>`;
  } else {
    const rank = { tian: 5, di: 4, xuan: 3, ling: 2, fan: 1 };
    const gearList = Object.values(GEAR)
      .filter(gear => (state.gearInv[gear.id] || 0) > 0)
      .sort((a, b) => (rank[b.rarity] - rank[a.rarity]) || (b.price - a.price));
    const rows = gearList.map(gear => {
      const count = state.gearInv[gear.id];
      const sell = gearSellPrice(gear);
      return `<article class="bag-row rarity-${gear.rarity}">
        <div class="bag-glyph" aria-hidden="true">${gear.glyph}</div>
        <div class="bag-info">
          <div class="bag-name">${gear.name}<span class="rarity-label ${RARITY[gear.rarity].cls}">${RARITY[gear.rarity].name}</span><span class="rarity-label">${SLOTS[gear.slot].name}</span><span class="rarity-label">×${fmt(count)}</span></div>
          <div class="bag-desc">${gear.desc}</div>
          <div class="gear-stats">${gearStatParts(gear).map(part => `<span>${part}</span>`).join('')}</div>
        </div>
        <div class="bag-actions">
          <div class="bag-actions-row">
            <button type="button" class="equip-btn" data-equip="${gear.id}">装备</button>
            <button type="button" class="sell-btn" data-sell="${gear.id}" title="出售一件，获得 ${sell} 灵石">出售 +${fmt(sell)}</button>
          </div>
        </div>
      </article>`;
    }).join('');
    content = rows || `<div class="empty-state"><span>宝</span><p>尚无多余法宝。山门外历练、坊市万宝阁，皆有缘法。</p></div>`;
  }

  panel.innerHTML = `
    <div class="panel-head">
      <div>
        <div class="panel-kicker">行囊 · 随身之物</div>
        <h1 class="panel-title">袖里乾坤</h1>
        <p class="panel-desc">装备法宝会即时改变属性；多余的凡品法宝可在此出售换取灵石。丹药与灵材分门别类，随取随用。</p>
      </div>
    </div>
    <div class="equip-grid" aria-label="已装备法宝">${slotHtml}</div>
    <div class="sub-tabs" role="tablist" aria-label="行囊分类">${subTabs}</div>
    ${content}
    <div class="panel-note">气血上限变化时，当前气血不会自动补满；更换装备后若气血超限，会自然回落至新上限。</div>`;

  $$('[data-bag-tab]', panel).forEach(btn => {
    btn.addEventListener('click', () => {
      if (ui.bagTab === btn.dataset.bagTab) return;
      ui.bagTab = btn.dataset.bagTab;
      sfx('click');
      renderBag();
    });
  });
  $$('[data-unequip]', panel).forEach(btn => btn.addEventListener('click', () => unequipSlot(btn.dataset.unequip)));
  $$('[data-use]', panel).forEach(btn => btn.addEventListener('click', () => useConsumable(btn.dataset.use)));
  $$('[data-equip]', panel).forEach(btn => btn.addEventListener('click', () => equipGear(btn.dataset.equip)));
  $$('[data-sell]', panel).forEach(btn => btn.addEventListener('click', () => sellGear(btn.dataset.sell)));
}

function useConsumable(id) {
  if (!state || battle) return;
  const item = CONSUMABLES[id];
  if (!item || (state.consumables[id] || 0) <= 0) return;
  const stats = getPlayerStats();
  const st = getStage();

  if (id === 'huichun') {
    if (state.hp >= stats.maxHp) { toast('气血充盈，无需服用', 'info'); return; }
    const before = state.hp;
    state.hp = Math.min(stats.maxHp, state.hp + Math.round(stats.maxHp * 0.55 * stats.healMult));
    state.consumables[id] -= 1;
    if (!state.consumables[id]) delete state.consumables[id];
    addLog(state, 'loot', `服下一枚回春丹，气血回复 ${fmt(state.hp - before)}。`);
    sfx('heal');
    toast(`回春丹 · 气血 +${fmt(state.hp - before)}`, 'good');
  } else if (id === 'juqi') {
    if (st.isFinal || state.cult >= st.cost) { toast('修为已满，先突破境界再服用吧', 'info'); return; }
    const before = state.cult;
    state.cult = Math.min(st.cost, state.cult + Math.max(12, Math.round(st.cost * 0.12)));
    state.consumables[id] -= 1;
    if (!state.consumables[id]) delete state.consumables[id];
    addLog(state, 'cult', `服下一枚聚气丹，修为增长 ${fmt(state.cult - before)}。`);
    sfx('breathe');
    toast(`聚气丹 · 修为 +${fmt(state.cult - before)}`, 'gold');
  } else if (id === 'xisui') {
    const extra = Math.max(8, Math.round(stats.maxHp * 0.02));
    state.bonusHp = (state.bonusHp || 0) + extra;
    state.comprehension += 1;
    state.consumables[id] -= 1;
    if (!state.consumables[id]) delete state.consumables[id];
    addLog(state, 'break', `服下洗髓丹，伐毛洗髓，悟性 +1，气血上限 +${fmt(extra)}。`);
    sfx('success');
    toast(`洗髓丹 · 悟性 +1 · 气血上限 +${fmt(extra)}`, 'gold');
  } else if (id === 'yanshou') {
    state.lifeBonus = (state.lifeBonus || 0) + 30;
    state.consumables[id] -= 1;
    if (!state.consumables[id]) delete state.consumables[id];
    addLog(state, 'break', '服下延寿丹，寿元增加 30 载。');
    sfx('success');
    toast('延寿丹 · 寿元 +30 载', 'gold');
  } else {
    toast('此丹需在叩问天门时服用', 'info');
    return;
  }
  refreshUI();
}

function equipGear(id) {
  if (!state || battle) return;
  const gear = GEAR[id];
  if (!gear || (state.gearInv[id] || 0) <= 0) return;
  const slot = gear.slot;
  const oldId = state.equipment[slot];
  state.gearInv[id] -= 1;
  if (state.gearInv[id] <= 0) delete state.gearInv[id];
  if (oldId) {
    state.gearInv[oldId] = (state.gearInv[oldId] || 0) + 1;
  }
  state.equipment[slot] = id;
  const stats = getPlayerStats();
  state.hp = Math.max(1, Math.min(state.hp, stats.maxHp));
  addLog(state, 'market', `将「${gear.name}」认主，佩于${SLOTS[slot].name}。`);
  sfx('click');
  toast(`已装备 · ${gear.name}`, 'good');
  refreshUI();
}

function unequipSlot(slot) {
  if (!state || battle) return;
  const id = state.equipment[slot];
  if (!id) return;
  const gear = GEAR[id];
  state.equipment[slot] = null;
  addGear(state, id, 1);
  const stats = getPlayerStats();
  state.hp = Math.max(1, Math.min(state.hp, stats.maxHp));
  addLog(state, 'market', `解下${SLOTS[slot].name}「${gear.name}」，收入行囊。`);
  sfx('click');
  toast(`已卸下 · ${gear.name}`, 'good');
  refreshUI();
}

function sellGear(id) {
  if (!state || battle) return;
  const gear = GEAR[id];
  if (!gear || (state.gearInv[id] || 0) <= 0) return;
  state.gearInv[id] -= 1;
  if (state.gearInv[id] <= 0) delete state.gearInv[id];
  const price = gearSellPrice(gear);
  state.stones += price;
  addLog(state, 'market', `将多余的「${gear.name}」售予坊市，得灵石 ${fmt(price)}。`);
  sfx('coin');
  toast(`出售 · ${gear.name} +${fmt(price)} 灵石`, 'good');
  refreshUI();
}

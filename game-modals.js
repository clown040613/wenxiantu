'use strict';

/* =========================================================
   问仙途 · 天机卷（弹层、角色创建、奇遇、破境、存档）
   ========================================================= */

/* ---------- 音效 ---------- */
function ensureAudio() {
  if (ui.audioCtx) {
    if (ui.audioCtx.state === 'suspended') {
      try { ui.audioCtx.resume(); } catch (error) { /* ignore */ }
    }
    return ui.audioCtx;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ui.audioCtx = new AC();
  } catch (error) {
    ui.audioCtx = null;
  }
  return ui.audioCtx;
}

function sfx(type) {
  if (state && state.sound === false) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime + 0.012;
  const play = (freq, delay, dur, wave = 'sine', vol = 0.03, endFreq = 0) => {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, t0 + delay);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + delay + dur);
      gain.gain.setValueAtTime(0.0001, t0 + delay);
      gain.gain.exponentialRampToValueAtTime(vol, t0 + delay + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0 + delay);
      osc.stop(t0 + delay + dur + 0.04);
    } catch (error) { /* ignore audio failures */ }
  };
  switch (type) {
    case 'click': play(520, 0, 0.05, 'triangle', 0.016); break;
    case 'coin': play(880, 0, 0.06, 'triangle', 0.022); play(1320, 0.05, 0.08, 'triangle', 0.018); break;
    case 'breathe': play(392, 0, 0.35, 'sine', 0.03, 587); play(587, 0.08, 0.45, 'sine', 0.022, 784); break;
    case 'full': play(659, 0, 0.25, 'sine', 0.028); play(988, 0.12, 0.4, 'sine', 0.023); break;
    case 'break': [523, 659, 784].forEach((f, i) => play(f, i * 0.09, 0.36, 'sine', 0.03)); break;
    case 'major': [392, 523, 659, 784, 1047].forEach((f, i) => play(f, i * 0.11, 0.55, 'sine', 0.032)); break;
    case 'success': [659, 784, 988].forEach((f, i) => play(f, i * 0.08, 0.3, 'sine', 0.028)); break;
    case 'fail': play(330, 0, 0.26, 'sawtooth', 0.02, 170); break;
    case 'lose': [392, 330, 262].forEach((f, i) => play(f, i * 0.13, 0.35, 'triangle', 0.026)); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => play(f, i * 0.1, 0.4, 'sine', 0.03)); break;
    case 'sword': play(880, 0, 0.12, 'sawtooth', 0.017, 440); play(660, 0.03, 0.15, 'triangle', 0.018, 330); break;
    case 'fire': play(220, 0, 0.25, 'sawtooth', 0.02, 520); break;
    case 'ice': play(1047, 0, 0.2, 'sine', 0.022, 1319); play(784, 0.06, 0.3, 'sine', 0.016, 659); break;
    case 'thunder': play(196, 0, 0.12, 'sawtooth', 0.03, 98); play(392, 0.02, 0.28, 'triangle', 0.022, 784); break;
    case 'heal': play(523, 0, 0.25, 'sine', 0.022, 659); play(784, 0.1, 0.35, 'sine', 0.018, 988); break;
    case 'flee': play(440, 0, 0.15, 'triangle', 0.018, 300); play(300, 0.08, 0.2, 'triangle', 0.014, 200); break;
    default: play(520, 0, 0.05, 'triangle', 0.014);
  }
}

function toggleSound() {
  if (!state) return;
  state.sound = !state.sound;
  sfx('click');
  saveGame();
  updateVitals();
  toast(state.sound ? '音效已开启' : '音效已关闭', 'info', 1800);
}

/* ---------- 轻提示 ---------- */
function toast(message, kind = 'info', duration = 3200) {
  const root = $('#toast-root');
  if (!root) return;
  while (root.children.length >= 3) root.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = `toast ${kind ? `toast--${kind}` : ''}`;
  el.innerHTML = message;
  root.appendChild(el);
  setTimeout(() => {
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 320);
  }, duration);
}

/* ---------- 弹层基础 ---------- */
function mountModal(contentHtml, options = {}) {
  const root = $('#modal-root');
  if (!root) return null;
  root.innerHTML = `<div class="overlay ${options.overlay || ''}" data-overlay="1"><div class="${options.modalClass || 'modal'}" role="dialog" aria-modal="true">${contentHtml}</div></div>`;
  document.body.classList.add('modal-open');
  ui.modal = {
    type: options.type || 'modal',
    dismissible: !!options.dismissible,
    overlayClass: options.overlay || ''
  };
  const overlay = root.firstElementChild;
  if (options.dismissible && overlay) {
    overlay.addEventListener('click', event => {
      if (event.target === overlay) {
        closeModal();
        if (state) refreshUI();
      }
    });
  }
  return overlay ? overlay.firstElementChild : null;
}

function closeModal() {
  const root = $('#modal-root');
  if (root) root.innerHTML = '';
  ui.modal = null;
  document.body.classList.remove('modal-open');
}

function resetUiForNewState() {
  ui.marketTab = 'pills';
  ui.bagTab = 'pills';
  ui.selectedRecipe = null;
  ui.lastEventId = null;
  ui.lastAlchemy = null;
  ui.breakPill = 'none';
  ui.confirmResetArmed = false;
  ui.breatheReadyAt = 0;
}

/* ---------- 创建角色 ---------- */
function openCreateModal() {
  const origins = Object.values(ORIGINS);
  let chosenOrigin = ui.createOrigin && ORIGINS[ui.createOrigin] ? ui.createOrigin : 'qinglian';
  ui.createOrigin = chosenOrigin;
  const cards = origins.map(origin => `<button type="button" class="origin-card ${origin.id === chosenOrigin ? 'is-selected' : ''}" data-origin="${origin.id}" aria-pressed="${origin.id === chosenOrigin ? 'true' : 'false'}">
      <div class="origin-top">
        <div class="origin-seal" aria-hidden="true">${origin.glyph}</div>
        <span class="origin-tag">${origin.tag}</span>
      </div>
      <div class="origin-kind">${origin.kind}</div>
      <h3>${origin.name}</h3>
      <p>${origin.desc}</p>
      <ul class="origin-bonus">${origin.bonuses.map(bonus => `<li>${bonus}</li>`).join('')}</ul>
      <div class="origin-gift">入门馈赠：${origin.gift}</div>
    </button>`).join('');

  const modal = mountModal(`
    <div class="create-head">
      <div class="modal-kicker">青冥界 · 东荒 · 青云山</div>
      <h2>凡人一念，可问长生</h2>
      <p>你于青云山下醒来，灵台方寸之间，隐有灵根初显。择一处根基，取一个道号，自此踏上问仙之路。</p>
    </div>
    <label class="name-field"><span>道号</span><input id="create-name" type="text" maxlength="8" placeholder="无名散修" autocomplete="off" aria-label="道号"></label>
    <div class="origin-grid">${cards}</div>
    <div class="create-foot">
      <span>择定灵根后，即可踏入仙途。往后每一步，皆由你亲手写下。</span>
      <button type="button" class="btn btn-gold" id="create-start">踏入仙途</button>
    </div>
  `, { modalClass: 'modal modal--wide create-modal', type: 'create', dismissible: false });

  if (!modal) return;
  $$('.origin-card', modal).forEach(card => {
    card.addEventListener('click', () => {
      chosenOrigin = card.dataset.origin;
      ui.createOrigin = chosenOrigin;
      $$('.origin-card', modal).forEach(item => {
        const on = item.dataset.origin === chosenOrigin;
        item.classList.toggle('is-selected', on);
        item.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      sfx('click');
    });
  });
  const startBtn = $('#create-start', modal);
  const nameInput = $('#create-name', modal);
  if (startBtn) startBtn.addEventListener('click', () => startNewGame(chosenOrigin));
  if (nameInput) {
    nameInput.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        event.preventDefault();
        startNewGame(chosenOrigin);
      }
    });
    requestAnimationFrame(() => nameInput.focus());
  }
}

function startNewGame(originId) {
  const input = $('#create-name');
  const rawName = input ? input.value : '';
  state = createInitialState(originId, rawName);
  resetUiForNewState();
  ui.tab = 'home';
  syncTabs();
  closeModal();
  refreshUI();
  if (typeof resizeHeroCanvas === 'function') resizeHeroCanvas();
  sfx('break');
  toast(`道途已启 · <b>${esc(state.name)}</b>`, 'gold', 3600);
  flashOrbit();
}

/* ---------- 设置与存档 ---------- */
function exportSave() {
  if (!state) return false;
  saveGame();
  const safeName = state.name.replace(/[\\/:*?"<>|]/g, '_');
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `问仙途-${safeName}-${todayStamp()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  sfx('success');
  toast('天机卷已导出，好好收着', 'good');
  return true;
}

function handleImportFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const raw = JSON.parse(String(reader.result));
      if (!raw || typeof raw !== 'object' || !('stageIndex' in raw) || !('origin' in raw) || !('stones' in raw) || !('day' in raw)) {
        throw new Error('存档格式不符');
      }
      const imported = normalizeState(raw);
      if (!imported) throw new Error('存档无法读取');
      state = imported;
      state.lastSeen = Date.now();
      resetUiForNewState();
      ui.tab = 'home';
      syncTabs();
      closeModal();
      refreshUI();
      if (typeof resizeHeroCanvas === 'function') resizeHeroCanvas();
      sfx('success');
      toast('天机卷已接续，道途再启', 'gold');
    } catch (error) {
      console.warn('导入失败', error);
      sfx('fail');
      toast('天机卷破损，无法读取', 'warn');
    }
  };
  reader.onerror = () => toast('读取存档失败', 'warn');
  reader.readAsText(file);
}

function openSettingsModal() {
  if (!state || battle) return;
  const modal = mountModal(`
    <button type="button" class="modal-close" id="settings-close" aria-label="关闭天机卷">✕</button>
    <div class="modal-kicker">天机卷 · 存档与设置</div>
    <h2 class="modal-title">掌中天机</h2>
    <p class="modal-text">道途中的每一步都会自动记于此方天地。你也可以将天机卷带走，或换一处洞府重新开始。</p>
    <div class="setting-list">
      <div class="setting-row">
        <div class="setting-copy"><div class="setting-title">音效</div><div class="setting-desc">清音辅助，静心修行。</div></div>
        <button type="button" class="btn btn-outline btn-sm" id="setting-sound">${state.sound ? '已开启' : '已关闭'}</button>
      </div>
      <div class="setting-row">
        <div class="setting-copy"><div class="setting-title">手动存档</div><div class="setting-desc">把此刻的修行进度立刻录入本机。</div></div>
        <button type="button" class="btn btn-outline btn-sm" id="setting-save">录入天机</button>
      </div>
      <div class="setting-row">
        <div class="setting-copy"><div class="setting-title">导出存档</div><div class="setting-desc">将天机卷存为 JSON 文件，换设备也能接着修行。</div></div>
        <button type="button" class="btn btn-outline btn-sm" id="setting-export">导出</button>
      </div>
      <div class="setting-row">
        <div class="setting-copy"><div class="setting-title">导入存档</div><div class="setting-desc">读取此前导出的天机卷。当前进度会被覆盖。</div></div>
        <button type="button" class="btn btn-outline btn-sm" id="setting-import">导入</button>
      </div>
      <div class="setting-row">
        <div class="setting-copy"><div class="setting-title">重新开始</div><div class="setting-desc">忘却此世因果，以新的灵根重入仙途。此操作不可撤销。</div></div>
        <button type="button" class="btn btn-outline btn-sm btn-danger" id="setting-reset">重新开始</button>
      </div>
    </div>
    <p class="panel-note" style="margin-top:14px;">存档保存在当前浏览器本机。清理浏览器数据或更换设备前，请先导出备份。</p>
  `, { modalClass: 'modal settings-modal', type: 'settings', dismissible: true });
  if (!modal) return;
  const closeSettings = () => { closeModal(); refreshUI(); };
  $('#settings-close', modal)?.addEventListener('click', closeSettings);
  $('#setting-sound', modal)?.addEventListener('click', event => {
    toggleSound();
    event.currentTarget.textContent = state.sound ? '已开启' : '已关闭';
  });
  $('#setting-save', modal)?.addEventListener('click', event => {
    const ok = saveGame();
    event.currentTarget.textContent = ok ? '已录入' : '保存失败';
    sfx(ok ? 'success' : 'fail');
    toast(ok ? '天机已录入本机' : '此方天地无法落笔，请检查浏览器存储设置', ok ? 'good' : 'warn');
  });
  $('#setting-export', modal)?.addEventListener('click', exportSave);
  $('#setting-import', modal)?.addEventListener('click', () => {
    const input = $('#import-file');
    if (input) { input.value = ''; input.click(); }
  });
  let resetArmed = false;
  let resetTimer = null;
  $('#setting-reset', modal)?.addEventListener('click', event => {
    const btn = event.currentTarget;
    if (!resetArmed) {
      resetArmed = true;
      btn.textContent = '再点一次，确认重开';
      btn.classList.add('is-armed');
      resetTimer = setTimeout(() => {
        resetArmed = false;
        btn.textContent = '重新开始';
        btn.classList.remove('is-armed');
      }, 4200);
      sfx('click');
      return;
    }
    clearTimeout(resetTimer);
    sfx('click');
    closeModal();
    clearSavedGame();
    state = null;
    resetUiForNewState();
    ui.tab = 'home';
    syncTabs();
    renderLog();
    openCreateModal();
  });
}

/* ---------- 离线闭关 ---------- */
function openOfflineModal(seconds, gained, full, remaining) {
  const modal = mountModal(`
    <div class="modal-kicker">闭关归来</div>
    <div class="offline-seal" aria-hidden="true">归</div>
    <h2 class="modal-title">洞府依旧</h2>
    <p class="offline-note">你离开了 ${formatDuration(seconds)}。山中无甲子，周身灵气自行运转周天，修为悄然增长。</p>
    <div class="offline-gain">修为 +${fmt(gained)}</div>
    <p class="offline-note">${full ? '当前境界已至圆满，可以冲击新境。' : `距离当前境界圆满，还差 ${fmt(remaining)} 修为。`}${seconds >= MAX_OFFLINE_SECONDS ? '（离线修炼最多计入 8 小时）' : ''}</p>
    <div class="modal-actions" style="justify-content:center">
      <button type="button" class="btn btn-gold" id="btn-offline-close">收功</button>
    </div>
  `, { modalClass: 'modal offline-modal', type: 'offline', dismissible: true });
  if (!modal) return;
  $('#btn-offline-close', modal)?.addEventListener('click', () => {
    sfx('click');
    closeModal();
    refreshUI();
  });
}

/* ---------- 奇遇与结果 ---------- */
function canAffordCost(cost) {
  if (!cost) return true;
  if (cost.type === 'stones') return state.stones >= cost.qty;
  if (cost.type === 'item') return (state.consumables[cost.id] || 0) >= cost.qty;
  return true;
}

function deductCost(cost) {
  if (!cost) return;
  if (cost.type === 'stones') state.stones = Math.max(0, state.stones - cost.qty);
  else if (cost.type === 'item') {
    state.consumables[cost.id] = Math.max(0, (state.consumables[cost.id] || 0) - cost.qty);
    if (!state.consumables[cost.id]) delete state.consumables[cost.id];
  }
}

function openNarrativeEvent(loc, ev) {
  if (!state) return;
  const choices = ev.choices.map((choice, index) => {
    const affordable = canAffordCost(choice.cost);
    const hintClass = choice.cost ? (affordable ? 'is-cost' : 'is-cost is-missing') : '';
    const hintText = affordable ? choice.hint : `${choice.hint} · 不足`;
    return `<button type="button" class="choice-btn" data-choice="${index}" ${affordable ? '' : 'disabled'}>
      <span class="choice-label">${esc(choice.label)}</span>
      <span class="choice-hint ${hintClass}">${esc(hintText)}</span>
    </button>`;
  }).join('');
  const modal = mountModal(`
    <div class="modal-kicker">奇遇 · ${esc(loc.name)}</div>
    <div class="event-head">
      <div class="event-glyph" aria-hidden="true">${esc(ev.glyph)}</div>
      <h2>${esc(ev.title)}</h2>
    </div>
    <p class="event-text">${esc(ev.text)}</p>
    <div class="choice-list">${choices}</div>
  `, { modalClass: 'modal event-modal', type: 'event', dismissible: false });
  if (!modal) return;
  $$('[data-choice]', modal).forEach(btn => {
    btn.addEventListener('click', () => resolveChoice(loc, ev, Number(btn.dataset.choice)));
  });
  sfx('open');
}

function resolveChoice(loc, ev, index) {
  if (!state) return;
  const choice = ev.choices[index];
  if (!choice || !canAffordCost(choice.cost)) return;
  if (choice.cost) deductCost(choice.cost);

  let result;
  if (choice.battle) {
    result = {
      title: choice.label, glyph: '战', text: '',
      battle: choice.battle, battleTitle: choice.battleTitle, battleBonus: choice.battleBonus
    };
  } else {
    try {
      result = choice.resolve() || {};
    } catch (error) {
      console.error('奇遇结算失败', error);
      toast('天机紊乱，此事未能落定', 'warn');
      return;
    }
  }

  if (result.battle) {
    const enemyDef = loc.enemies.find(enemy => enemy.key === result.battle);
    if (!enemyDef) {
      console.error('未找到奇遇敌人', result.battle);
      return;
    }
    closeModal();
    openBattle({
      loc, enemyDef,
      title: result.battleTitle || loc.name,
      subtitle: '奇遇斗法',
      intro: result.text || '',
      bonus: result.battleBonus || {}
    });
    return;
  }

  state.record.events += 1;
  const lines = applyRewards(result.rewards || {});
  const customLines = Array.isArray(result.customLines) ? result.customLines : [];
  const summary = [...customLines, ...lines].join('，') || '未取一物';
  addLog(state, 'event', `「${ev.title}」${result.title || ''}：${summary}。`);
  const hadGain = lines.length > 0 || customLines.length > 0 || Object.keys(result.rewards || {}).length > 0;
  refreshUI();
  sfx(hadGain ? 'success' : 'click');
  showResultModal({
    kicker: `奇遇 · ${loc.name}`,
    title: result.title || ev.title,
    glyph: result.glyph || ev.glyph,
    text: result.text || '',
    lines, customLines,
    button: '继续前行'
  });
}

function openDiscovery(loc, discovery) {
  if (!state) return;
  state.record.events += 1;
  const lines = applyRewards(discovery.rewards || {});
  addLog(state, 'loot', `于「${loc.name}」偶有所得：${lines.join('，') || '道心略有精进'}。`);
  refreshUI();
  sfx('success');
  showResultModal({
    kicker: `历练 · ${loc.name}`,
    title: '偶有所得',
    glyph: '缘',
    text: discovery.text,
    lines,
    button: '继续前行'
  });
}

function showResultModal({ kicker, title, glyph, text, lines = [], customLines = [], button = '继续' }) {
  const rewardHtml = lines.length
    ? `<div class="reward-lines">${lines.map(line => `<span class="reward-line">${esc(line)}</span>`).join('')}</div>`
    : '';
  const customHtml = customLines.length
    ? `<p class="result-custom">${customLines.map(line => esc(line)).join(' · ')}</p>`
    : '';
  const modal = mountModal(`
    <div class="modal-kicker">${esc(kicker)}</div>
    <div class="result-head">
      <div class="event-glyph" aria-hidden="true">${esc(glyph)}</div>
      <h2>${esc(title)}</h2>
    </div>
    ${text ? `<p class="event-text">${esc(text)}</p>` : ''}
    ${customHtml}
    ${rewardHtml}
    <div class="modal-actions">
      <button type="button" class="btn btn-primary" id="btn-result-close">${esc(button)}</button>
    </div>
  `, { modalClass: 'modal result-modal', type: 'result', dismissible: false });
  if (!modal) return;
  $('#btn-result-close', modal)?.addEventListener('click', () => {
    sfx('click');
    closeModal();
    refreshUI();
  });
}

/* ---------- 破境 ---------- */
function onBreakButton() {
  if (!state || battle) return;
  const st = getStage();
  if (st.isFinal || state.cult < st.cost) return;
  const next = STAGES[state.stageIndex + 1];
  if (!next) return;
  if (next.isMajorStart) openBreakModal();
  else minorBreakthrough();
}

function minorBreakthrough() {
  if (!state || battle) return;
  const next = STAGES[state.stageIndex + 1];
  if (!next) return;
  state.day += 1;
  state.stageIndex += 1;
  state.cult = 0;
  const stats = getPlayerStats();
  state.hp = stats.maxHp;
  state.record.breakthroughs += 1;
  const unlocks = collectUnlocks(state.stageIndex);
  addLog(state, 'break', `气机贯通，晋入「${next.name}」。${unlocks.length ? `此番突破，开启了${unlocks.join('、')}。` : ''}`);
  refreshUI();
  sfx('break');
  flashOrbit();
  if (typeof triggerHeroBurst === 'function') triggerHeroBurst();
  toast(`破境 · <b>${next.name}</b>`, 'gold', 3000);
  if (unlocks.length) setTimeout(() => toast(`新机缘：${unlocks.join(' · ')}`, 'gold', 4200), 480);
}

function openBreakModal() {
  if (!state || battle) return;
  const st = getStage();
  const next = STAGES[state.stageIndex + 1];
  if (!next || !next.isMajorStart) return;
  ui.breakPill = 'none';
  const info = getBreakBreakdown(state, 'none');
  const zCount = state.consumables.zhuji || 0;
  const pCount = state.consumables.pojing || 0;
  const nextLife = REALM_DEFS[next.realmIdx].life + (state.lifeBonus || 0);
  const pillOptions = `
    <button type="button" class="pill-option is-selected" data-break-pill="none" aria-pressed="true"><b>不用丹药</b><small>凭自身根基一试</small></button>
    <button type="button" class="pill-option" data-break-pill="zhuji" aria-pressed="false" ${zCount > 0 ? '' : 'disabled'}><b>筑基丹 ×${zCount}</b><small>成功率 +25%</small></button>
    <button type="button" class="pill-option" data-break-pill="pojing" aria-pressed="false" ${pCount > 0 ? '' : 'disabled'}><b>破境丹 ×${pCount}</b><small>成功率 +40%</small></button>`;
  const factorRow = (key, label, value, extraClass = '') => `<div class="factor-row ${value === 0 ? 'is-zero' : ''} ${extraClass}"><span>${label}</span><b data-factor="${key}">${key === 'base' ? pct(value) : (value > 0 ? `+${pct(value)}` : '0%')}</b></div>`;

  const modal = mountModal(`
    <button type="button" class="modal-close" id="break-close" aria-label="暂缓突破">✕</button>
    <div class="modal-kicker">大境界瓶颈 · 叩问天门</div>
    <div class="break-route"><span>${st.name}</span><span class="route-arrow" aria-hidden="true">→</span><span class="route-next">${next.name}</span></div>
    <p class="modal-text">气机已至圆满，只差一步便可脱胎换骨。踏入「${next.name}」后，寿元将增至 ${fmt(nextLife)} 载，气血尽复，并可开启新的历练、丹方与功法。</p>
    <div class="break-grid">
      <div class="chance-card">
        <div class="chance-label">突破成功率</div>
        <div class="chance-value" id="break-chance-val" aria-live="polite">${Math.round(info.total * 100)}<small>%</small></div>
        <div class="chance-bar"><span id="break-chance-fill" style="width:${info.total * 100}%"></span></div>
        <div class="chance-note" id="break-chance-note"></div>
      </div>
      <div class="break-factors" aria-label="成功率明细">
        ${factorRow('base', '根基', info.base)}
        ${factorRow('int', '悟性加成', info.intB)}
        ${factorRow('origin', '灵根加成', info.originB)}
        ${factorRow('skill', '功法加成', info.skillB)}
        ${factorRow('equip', '法宝加成', info.equipB)}
        ${factorRow('pill', '丹药加成', info.pillB, 'is-pill')}
      </div>
    </div>
    <div class="section-label">破境丹药 · 每次突破至多服用一枚</div>
    <div class="pill-options">${pillOptions}</div>
    <p class="break-warning">若突破失败，修为将跌落三成，气血受损，并耗费 3 日；但破而后立，悟性 +1。成功率最高九成五。若尚无把握，可先积攒丹药、提升悟性或装备法宝。</p>
    <div class="modal-actions">
      <button type="button" class="btn btn-outline" id="btn-break-cancel">暂缓突破</button>
      <button type="button" class="btn btn-gold" id="btn-break-confirm">叩问天门</button>
    </div>
  `, { modalClass: 'modal break-modal', type: 'break', dismissible: false });
  if (!modal) return;

  const cancel = () => { sfx('click'); closeModal(); refreshUI(); };
  $('#break-close', modal)?.addEventListener('click', cancel);
  $('#btn-break-cancel', modal)?.addEventListener('click', cancel);
  $$('[data-break-pill]', modal).forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      ui.breakPill = btn.dataset.breakPill;
      $$('[data-break-pill]', modal).forEach(item => {
        const on = item.dataset.breakPill === ui.breakPill;
        item.classList.toggle('is-selected', on);
        item.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      refreshBreakNumbers();
      sfx('click');
    });
  });
  $('#btn-break-confirm', modal)?.addEventListener('click', attemptMajorBreak);
  refreshBreakNumbers();
}

function refreshBreakNumbers() {
  if (!ui.modal || ui.modal.type !== 'break') return;
  const info = getBreakBreakdown(state, ui.breakPill);
  const valEl = $('#break-chance-val');
  if (valEl) valEl.innerHTML = `${Math.round(info.total * 100)}<small>%</small>`;
  const fill = $('#break-chance-fill');
  if (fill) fill.style.width = `${info.total * 100}%`;
  const factors = { base: info.base, int: info.intB, origin: info.originB, skill: info.skillB, equip: info.equipB, pill: info.pillB };
  Object.entries(factors).forEach(([key, value]) => {
    const el = $(`[data-factor="${key}"]`);
    if (!el) return;
    el.textContent = key === 'base' ? pct(value) : (value > 0 ? `+${pct(value)}` : '0%');
    const row = el.closest('.factor-row');
    if (row) {
      row.classList.toggle('is-zero', value === 0);
      row.classList.toggle('is-pill', key === 'pill');
    }
  });
  const note = $('#break-chance-note');
  if (note) {
    if (info.capped) note.textContent = '天机推演已至极限，成功率最高九成五。';
    else if (ui.breakPill !== 'none') note.textContent = `已选丹药：${CONSUMABLES[ui.breakPill].name}，无论成败均会消耗。`;
    else note.textContent = '尚未服用丹药；可在下方择一枚破境丹。';
  }
}

function attemptMajorBreak() {
  if (!state || battle) return;
  const st = getStage();
  const next = STAGES[state.stageIndex + 1];
  if (!next || !next.isMajorStart) return;
  const chosenPill = (ui.breakPill !== 'none' && (state.consumables[ui.breakPill] || 0) > 0) ? ui.breakPill : 'none';
  const pillName = chosenPill !== 'none' ? CONSUMABLES[chosenPill].name : '';
  const info = getBreakBreakdown(state, chosenPill);
  if (chosenPill !== 'none') {
    state.consumables[chosenPill] -= 1;
    if (!state.consumables[chosenPill]) delete state.consumables[chosenPill];
  }
  state.day += 3;
  const success = Math.random() < info.total;

  if (success) {
    state.stageIndex += 1;
    state.cult = 0;
    state.record.breakthroughs += 1;
    const stats = getPlayerStats();
    state.hp = stats.maxHp;
    const unlocks = collectUnlocks(state.stageIndex);
    addLog(state, 'break', `叩问天门功成，破境入「${next.name}」${pillName ? `（服${pillName}）` : ''}。寿元增至 ${fmt(getLifespan())} 载。`);
    sfx('major');
    refreshUI();
    flashOrbit();
    if (typeof triggerHeroBurst === 'function') triggerHeroBurst();
    if (next.isFinal) {
      showAscensionModal(next, unlocks);
    } else {
      showBreakResult({ success: true, from: st, next, unlocks, pillName });
    }
  } else {
    state.comprehension += 1;
    state.cult = Math.floor(st.cost * 0.7);
    const stats = getPlayerStats();
    state.hp = Math.max(1, Math.round(stats.maxHp * 0.35));
    addLog(state, 'break', `叩问「${next.name}」失败，道基反噬，修为跌落三成，气血受损。然破而后立，悟性 +1。`);
    sfx('lose');
    refreshUI();
    showBreakResult({ success: false, from: st, next, pillName });
  }
}

function showBreakResult({ success, next, unlocks = [], pillName = '' }) {
  let content;
  if (success) {
    content = `
      <div class="modal-kicker">破境 · 叩问天门</div>
      <div class="result-head">
        <div class="event-glyph" aria-hidden="true">成</div>
        <h2>破境成功 · ${next.name}</h2>
      </div>
      <p class="event-text">周身气机轰然贯通，天地灵气如潮涌来。你已踏入「${next.name}」，寿元增至 ${fmt(getLifespan())} 载，气血尽复。${pillName ? `${pillName}的药力在丹田化开，助你稳固了新境界。` : '凭自身根基破关，道心愈发坚韧。'}</p>
      ${unlocks.length ? `<div class="reward-lines">${unlocks.map(item => `<span class="reward-line">${esc(item)}</span>`).join('')}</div>` : ''}
      <div class="modal-actions"><button type="button" class="btn btn-gold" id="btn-result-close">稳固境界</button></div>`;
  } else {
    content = `
      <div class="modal-kicker">破境 · 道基反噬</div>
      <div class="result-head">
        <div class="event-glyph" aria-hidden="true">挫</div>
        <h2>叩问天门未果</h2>
      </div>
      <p class="event-text">天门紧闭，反震之力沿经脉倒卷而回。你强行压下翻涌的气血，却仍被震得道基受损。${pillName ? `${pillName}的药力已散入经脉，未能助你破关。` : ''}</p>
      <div class="reward-lines"><span class="reward-line">修为跌落三成</span><span class="reward-line">气血受损</span><span class="reward-line">悟性 +1</span></div>
      <p class="modal-text" style="margin-bottom:0">破而后立，未必全是坏事。调息之后，可再备丹药重叩天门。</p>
      <div class="modal-actions"><button type="button" class="btn btn-outline" id="btn-result-close">收功调息</button></div>`;
  }
  const modal = mountModal(content, { modalClass: 'modal result-modal', type: 'result', dismissible: false });
  if (!modal) return;
  const close = () => { sfx('click'); closeModal(); refreshUI(); };
  $('#btn-result-close', modal)?.addEventListener('click', close);
  $('#break-close', modal)?.addEventListener('click', close);
}

function showAscensionModal(next, unlocks = []) {
  const content = `
    <button type="button" class="modal-close" id="btn-victory-x" aria-label="关闭">✕</button>
    <div class="ascend-seal" aria-hidden="true">仙</div>
    <div class="modal-kicker">羽化登仙 · 道途圆满</div>
    <h2 class="modal-title">从此逍遥，不问甲子</h2>
    <p class="modal-text">九重雷劫尽散，天门洞开。你踏碎虚空，回首望去，青云山不过掌心一粒尘。凡人一念，终成长生。</p>
    <div class="ascend-stats">
      <div class="ascend-stat"><span>道历</span><b>${fmt(state.day)} 日</b></div>
      <div class="ascend-stat"><span>胜战</span><b>${fmt(state.record.wins)} 场</b></div>
      <div class="ascend-stat"><span>丹成</span><b>${fmt(state.record.crafted)} 炉</b></div>
      <div class="ascend-stat"><span>破境</span><b>${fmt(state.record.breakthroughs)} 次</b></div>
    </div>
    <p class="modal-text" style="margin:14px 0 0">${unlocks.length ? `天门之后，仍有${unlocks.join('、')}。` : ''}山河仍在，道途无尽。你可以继续游历，也可以在天机卷中再入轮回。</p>
    <div class="modal-actions" style="justify-content:center">
      <button type="button" class="btn btn-gold" id="btn-victory-close">逍遥世间</button>
    </div>`;
  const modal = mountModal(content, { modalClass: 'modal modal--narrow ascend-modal', type: 'ascend', dismissible: false });
  if (!modal) return;
  const close = () => { sfx('click'); closeModal(); refreshUI(); };
  $('#btn-victory-close', modal)?.addEventListener('click', close);
  $('#btn-victory-x', modal)?.addEventListener('click', close);
}

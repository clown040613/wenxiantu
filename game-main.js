'use strict';

/* =========================================================
   问仙途 · 归真卷（启动、周天运转、洞府画卷）
   ========================================================= */

const REDUCED_MOTION = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
let lastTick = performance.now();
let hiddenAt = 0;

const heroState = {
  canvas: null,
  ctx: null,
  w: 0,
  h: 0,
  dpr: 1,
  stars: [],
  motes: [],
  bursts: [],
  focus: { x: 0.72, y: 0.44 },
  orbitR: 120,
  lastT: 0
};

/* ---------- 周天运转 ---------- */
function tick() {
  const now = performance.now();
  const dt = Math.min((now - lastTick) / 1000, 1.5);
  lastTick = now;
  if (!state || document.hidden || ui.modal || battle) return;
  const st = getStage();
  if (st.isFinal || state.cult >= st.cost) return;
  const stats = getPlayerStats();
  const before = state.cult;
  state.cult = Math.min(st.cost, state.cult + stats.cultRate * dt);
  if (state.cult !== before) {
    updateVitals();
    if (before < st.cost && state.cult >= st.cost) onCultFull();
  }
}

function grantAwayCult(seconds) {
  const st = getStage();
  const info = {
    gained: 0,
    capped: Math.min(seconds, MAX_OFFLINE_SECONDS),
    full: state.cult >= st.cost,
    remaining: st.isFinal ? 0 : Math.max(0, st.cost - state.cult)
  };
  if (!state || st.isFinal || state.cult >= st.cost || seconds < 60) return info;
  const stats = getPlayerStats();
  const capped = Math.min(seconds, MAX_OFFLINE_SECONDS);
  const before = state.cult;
  state.cult = Math.min(st.cost, state.cult + stats.cultRate * capped);
  info.gained = Math.max(0, Math.round(state.cult - before));
  info.full = state.cult >= st.cost;
  info.remaining = Math.max(0, st.cost - state.cult);
  if (info.gained > 0) {
    addLog(state, 'cult', `闭关归来，灵气自行运转 ${formatDuration(capped)}，修为增长 ${fmt(info.gained)}。`);
  }
  return info;
}

function startLoadedGame() {
  const elapsed = Math.max(0, (Date.now() - state.lastSeen) / 1000);
  state.lastSeen = Date.now();
  const away = grantAwayCult(elapsed);
  resetUiForNewState();
  ui.tab = 'home';
  syncTabs();
  updateVitals();
  renderLog();
  saveGame();
  if (typeof resizeHeroCanvas === 'function') requestAnimationFrame(resizeHeroCanvas);
  if (away.gained > 0) {
    openOfflineModal(away.capped, away.gained, away.full, away.remaining);
  }
}

/* ---------- 洞府画卷 ---------- */
function initHeroCanvas() {
  heroState.canvas = $('#hero-canvas');
  heroState.ctx = heroState.canvas ? heroState.canvas.getContext('2d') : null;
  if (!heroState.ctx) return;
  let seed = 9173;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 52; i++) {
    heroState.stars.push({ x: rnd(), y: rnd() * 0.56, r: 0.5 + rnd() * 1.15, p: rnd() * Math.PI * 2, s: 0.4 + rnd() * 0.9, a: 0.22 + rnd() * 0.58 });
  }
  for (let i = 0; i < 30; i++) {
    heroState.motes.push({
      x: rnd(), y: 0.12 + rnd() * 0.82, r: 0.8 + rnd() * 1.6, p: rnd() * Math.PI * 2,
      s: 0.3 + rnd() * 0.7, a: 0.22 + rnd() * 0.5, orbit: i < 13, ang: rnd() * Math.PI * 2, rad: 0.58 + rnd() * 0.56
    });
  }
  window.addEventListener('resize', resizeHeroCanvas);
  if (window.ResizeObserver) {
    const hero = $('#hero');
    if (hero) {
      const observer = new ResizeObserver(() => resizeHeroCanvas());
      observer.observe(hero);
    }
  }
  resizeHeroCanvas();
}

function resizeHeroCanvas() {
  const canvas = heroState.canvas;
  const hero = $('#hero');
  if (!canvas || !hero) return;
  const rect = hero.getBoundingClientRect();
  if (rect.width < 10 || rect.height < 10) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  heroState.w = rect.width;
  heroState.h = rect.height;
  heroState.dpr = dpr;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  const orbit = $('#hero-orbit');
  if (orbit) {
    const o = orbit.getBoundingClientRect();
    heroState.focus.x = clamp((o.left + o.width / 2 - rect.left) / rect.width, 0.05, 1.05);
    heroState.focus.y = clamp((o.top + o.height / 2 - rect.top) / rect.height, 0.05, 1.05);
    heroState.orbitR = Math.max(60, o.width / 2);
  }
}

function triggerHeroBurst() {
  if (REDUCED_MOTION || !heroState.w) return;
  const cx = heroState.focus.x * heroState.w;
  const cy = heroState.focus.y * heroState.h;
  const radius = heroState.orbitR;
  for (let i = 0; i < 18; i++) {
    const angle = Math.random() * Math.PI * 2;
    const startRadius = radius * (1.18 + Math.random() * 0.64);
    const x0 = cx + Math.cos(angle) * startRadius;
    const y0 = cy + Math.sin(angle) * startRadius * 0.84;
    const inward = angle + Math.PI + (Math.random() - 0.5) * 0.42;
    const dist = startRadius * (0.72 + Math.random() * 0.18);
    heroState.bursts.push({
      x0, y0,
      x1: cx + Math.cos(inward) * dist,
      y1: cy + Math.sin(inward) * dist * 0.84,
      age: 0,
      delay: Math.random() * 0.16,
      dur: 0.52 + Math.random() * 0.28,
      size: 1.1 + Math.random() * 1.4,
      hue: Math.random() < 0.7 ? '240,214,158' : '160,222,196'
    });
  }
  if (heroState.bursts.length > 90) heroState.bursts.splice(0, heroState.bursts.length - 90);
}

function drawHeroRidge(ctx, w, h, base, amp, topColor, bottomColor, phase, seed) {
  ctx.beginPath();
  ctx.moveTo(-12, h);
  for (let x = -12; x <= w + 12; x += 10) {
    const nx = x / w;
    const profile = 0.48
      + 0.25 * Math.sin(nx * 4.1 + phase)
      + 0.15 * Math.sin(nx * 8.7 + phase * 1.8 + seed)
      + 0.075 * Math.sin(nx * 18.5 + phase * 2.6 + seed * 2)
      + 0.035 * Math.sin(nx * 37 + seed * 3.1);
    const y = h * base - h * amp * Math.max(0.08, profile);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w + 12, h);
  ctx.closePath();
  const gradient = ctx.createLinearGradient(0, h * base - h * amp, 0, h);
  gradient.addColorStop(0, topColor);
  gradient.addColorStop(1, bottomColor);
  ctx.fillStyle = gradient;
  ctx.fill();
}

function drawHeroMist(ctx, w, h, yFrac, alpha, t) {
  const top = h * yFrac - h * 0.07;
  const bottom = h * yFrac + h * 0.07;
  const gradient = ctx.createLinearGradient(0, top, 0, bottom);
  gradient.addColorStop(0, 'rgba(196,219,204,0)');
  gradient.addColorStop(0.5, `rgba(196,219,204,${alpha})`);
  gradient.addColorStop(1, 'rgba(196,219,204,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, top, w, bottom - top);
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const drift = ((t * 0.006 * (i + 1) + i * 0.31) % 1.35) - 0.15;
    const cx = drift * w;
    const cy = h * yFrac + (i - 1) * h * 0.018;
    const rx = w * (0.16 + i * 0.03);
    const ry = h * (0.018 + i * 0.004);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
    g.addColorStop(0, `rgba(203,224,210,${alpha * (i === 1 ? 1.35 : 0.9)})`);
    g.addColorStop(0.6, `rgba(203,224,210,${alpha * 0.35})`);
    g.addColorStop(1, 'rgba(203,224,210,0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawHero(t, dt) {
  const ctx = heroState.ctx;
  const { w, h, dpr } = heroState;
  if (!ctx || !w || !h) return;
  const sec = t / 1000;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const sky = ctx.createLinearGradient(0, 0, w * 0.25, h);
  sky.addColorStop(0, '#0a1d19');
  sky.addColorStop(0.5, '#1c4138');
  sky.addColorStop(1, '#091815');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const mx = w * 0.76;
  const my = h * 0.27;
  const mr = Math.min(w, h) * 0.108;
  const moonGlow = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 4.8);
  moonGlow.addColorStop(0, 'rgba(243,224,181,0.3)');
  moonGlow.addColorStop(0.32, 'rgba(223,196,141,0.1)');
  moonGlow.addColorStop(1, 'rgba(223,196,141,0)');
  ctx.fillStyle = moonGlow;
  ctx.fillRect(0, 0, w, h);
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  const moonFill = ctx.createRadialGradient(mx - mr * 0.25, my - mr * 0.28, mr * 0.1, mx, my, mr);
  moonFill.addColorStop(0, 'rgba(248,234,203,0.92)');
  moonFill.addColorStop(1, 'rgba(222,201,158,0.72)');
  ctx.fillStyle = moonFill;
  ctx.fill();

  ctx.save();
  for (const star of heroState.stars) {
    const alpha = star.a * (0.62 + 0.38 * Math.sin(sec * star.s + star.p));
    ctx.fillStyle = `rgba(236,226,202,${alpha})`;
    ctx.beginPath();
    ctx.arc(star.x * w, star.y * h, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  drawHeroRidge(ctx, w, h, 0.62, 0.24, 'rgba(91,142,124,0.34)', 'rgba(21,55,47,0.10)', 1.2, 0.4);
  drawHeroMist(ctx, w, h, 0.61, 0.055, sec);
  drawHeroRidge(ctx, w, h, 0.76, 0.27, 'rgba(32,79,67,0.72)', 'rgba(11,35,29,0.4)', 2.8, 1.7);
  drawHeroMist(ctx, w, h, 0.74, 0.075, sec + 20);
  drawHeroRidge(ctx, w, h, 0.95, 0.24, 'rgba(11,33,28,0.97)', 'rgba(5,16,13,1)', 4.3, 3.1);

  const ground = ctx.createLinearGradient(0, h * 0.78, 0, h);
  ground.addColorStop(0, 'rgba(5,17,14,0)');
  ground.addColorStop(1, 'rgba(4,13,11,0.86)');
  ctx.fillStyle = ground;
  ctx.fillRect(0, h * 0.76, w, h * 0.26);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const orbitR = heroState.orbitR || Math.min(w, h) * 0.25;
  for (const mote of heroState.motes) {
    let x;
    let y;
    let alpha;
    if (mote.orbit) {
      const ang = mote.ang + sec * (0.1 + mote.s * 0.08);
      x = heroState.focus.x * w + Math.cos(ang) * orbitR * mote.rad;
      y = heroState.focus.y * h + Math.sin(ang) * orbitR * mote.rad * 0.82;
      alpha = mote.a * (0.55 + 0.45 * Math.sin(sec * 0.8 * mote.s + mote.p));
    } else {
      x = mote.x * w + Math.sin(sec * 0.22 * mote.s + mote.p) * w * 0.045;
      y = mote.y * h + Math.cos(sec * 0.31 * mote.s + mote.p * 1.3) * h * 0.04;
      alpha = mote.a * (0.5 + 0.5 * Math.sin(sec * 0.7 * mote.s + mote.p));
    }
    const color = mote.orbit ? '241,216,163' : '172,219,197';
    const glow = ctx.createRadialGradient(x, y, 0, x, y, mote.r * 5);
    glow.addColorStop(0, `rgba(${color},${alpha})`);
    glow.addColorStop(0.35, `rgba(${color},${alpha * 0.28})`);
    glow.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, mote.r * 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,247,225,${alpha * 0.8})`;
    ctx.beginPath();
    ctx.arc(x, y, mote.r * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const bp of heroState.bursts) {
    bp.age += dt;
    if (bp.age < bp.delay) continue;
    const p = clamp((bp.age - bp.delay) / bp.dur, 0, 1);
    const eased = p * p * (3 - 2 * p);
    const x = bp.x0 + (bp.x1 - bp.x0) * eased;
    const y = bp.y0 + (bp.y1 - bp.y0) * eased;
    const alpha = Math.sin(p * Math.PI);
    const halo = ctx.createRadialGradient(x, y, 0, x, y, bp.size * 7);
    halo.addColorStop(0, `rgba(${bp.hue},${alpha * 0.68})`);
    halo.addColorStop(0.45, `rgba(${bp.hue},${alpha * 0.16})`);
    halo.addColorStop(1, `rgba(${bp.hue},0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, bp.size * 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255,246,225,${alpha * 0.9})`;
    ctx.beginPath();
    ctx.arc(x, y, bp.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  heroState.bursts = heroState.bursts.filter(bp => bp.age < bp.delay + bp.dur);
}

function heroLoop(time) {
  requestAnimationFrame(heroLoop);
  if (!heroState.ctx) return;
  if (document.hidden || ui.tab !== 'home' || !heroState.w) {
    heroState.lastT = time;
    return;
  }
  const dt = clamp((time - heroState.lastT) / 1000, 0, 0.05);
  heroState.lastT = time;
  drawHero(REDUCED_MOTION ? 0 : time, REDUCED_MOTION ? 0 : dt);
}

/* ---------- 事件绑定与启动 ---------- */
function bindEvents() {
  const tabs = $('#tabs');
  if (tabs) {
    tabs.addEventListener('click', event => {
      const btn = event.target.closest('.tab');
      if (!btn || !state || battle) return;
      switchTab(btn.dataset.tab);
      btn.blur();
    });
  }

  const brand = $('#brand-home');
  if (brand) {
    brand.addEventListener('click', event => {
      event.preventDefault();
      if (!state || battle) return;
      switchTab('home');
      window.scrollTo({ top: 0, behavior: REDUCED_MOTION ? 'auto' : 'smooth' });
    });
  }

  document.addEventListener('click', event => {
    const goto = event.target.closest ? event.target.closest('[data-goto]') : null;
    if (goto && state && !battle) {
      switchTab(goto.dataset.goto);
      goto.blur();
    }
  });

  $('#btn-breathe')?.addEventListener('click', breathe);
  $('#btn-rest')?.addEventListener('click', restHeal);
  $('#btn-break')?.addEventListener('click', onBreakButton);
  $('#btn-sound')?.addEventListener('click', toggleSound);
  $('#btn-settings')?.addEventListener('click', () => {
    if (!state) return;
    sfx('click');
    openSettingsModal();
  });

  const modalRoot = $('#modal-root');
  if (modalRoot) modalRoot.addEventListener('click', onBattleClick);

  const importInput = $('#import-file');
  if (importInput) {
    importInput.addEventListener('change', event => {
      const file = event.target.files && event.target.files[0];
      handleImportFile(file);
      event.target.value = '';
    });
  }

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (ui.modal && ui.modal.dismissible) {
        closeModal();
        if (state) refreshUI();
      }
      return;
    }
    if (event.code === 'Space' || event.key === ' ') {
      if (!state || ui.modal || battle || ui.tab !== 'home') return;
      const active = document.activeElement;
      const tag = active ? active.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'A') return;
      event.preventDefault();
      breathe();
    }
  });

  window.addEventListener('beforeunload', () => {
    if (state) saveGame();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (state) saveGame();
      hiddenAt = Date.now();
      return;
    }
    lastTick = performance.now();
    if (state && !ui.modal && !battle && hiddenAt) {
      const away = (Date.now() - hiddenAt) / 1000;
      hiddenAt = 0;
      if (away >= 60) {
        const info = grantAwayCult(away);
        updateVitals();
        renderLog();
        saveGame();
        if (info.gained > 0) openOfflineModal(info.capped, info.gained, info.full, info.remaining);
      }
    } else {
      hiddenAt = 0;
    }
  });
}

function init() {
  bindEvents();
  initHeroCanvas();
  const loaded = loadGame();
  if (loaded) {
    startLoadedGame();
  } else {
    renderLog();
    openCreateModal();
  }
  lastTick = performance.now();
  setInterval(tick, 200);
  setInterval(() => {
    if (state) saveGame();
  }, 6000);
  requestAnimationFrame(heroLoop);
}

/* 调试与自动化测试入口：不影响正常游玩 */
window.__WXT__ = {
  get state() { return state; },
  set state(value) { state = value; },
  get battle() { return battle; },
  get ui() { return ui; },
  ORIGINS, STAGES, GEAR, CONSUMABLES, MATERIALS, RECIPES, SKILLS, LOCATIONS, REALM_DEFS,
  getStage, getPlayerStats, getBreakBreakdown, getAlchemyChance, getLifespan, getAge, createInitialState, normalizeState,
  saveGame, loadGame, clearSavedGame, refreshUI, updateVitals, renderLog, breathe, restHeal, closeModal, syncTabs,
  exploreLocation, openBattle, handleBattleAction, finishBattle, openNarrativeEvent, resolveChoice,
  openDiscovery, openBreakModal, attemptMajorBreak, minorBreakthrough, craftSelected, learnSkill,
  buyItem, useConsumable, equipGear, unequipSlot, sellGear, openSettingsModal, openCreateModal
};

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

'use strict';

/* =========================================================
   问仙途 · 道基卷（状态、数值、存档、奖励）
   ========================================================= */

const SAVE_KEY = 'wenxiantu_save_v2';
const MAX_OFFLINE_SECONDS = 8 * 3600;
const FORMATION_START_AGE = 16;

let state = null;
let ui = {
  tab: 'home',
  marketTab: 'pills',
  bagTab: 'pills',
  selectedRecipe: null,
  lastEventId: null,
  lastAlchemy: null,
  breakPill: 'none',
  confirmResetArmed: false,
  breatheReadyAt: 0,
  audioCtx: null
};

/* ---------- 基础工具 ---------- */
function $(selector, root = document) { return root.querySelector(selector); }
function $$(selector, root = document) { return Array.from(root.querySelectorAll(selector)); }

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeName(raw) {
  const name = String(raw == null ? '' : raw)
    .replace(/[<>"'&`\\\u0000-\u001f]/g, '')
    .replace(/\s+/g, '')
    .slice(0, 8);
  return name || '无名散修';
}

function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function pct(value) { return Math.round(value * 100) + '%'; }

function trimTrailingZeros(text) {
  return text.indexOf('.') >= 0 ? text.replace(/0+$/, '').replace(/\.$/, '') : text;
}

function fmt(value) {
  const n = Number(value) || 0;
  const abs = Math.abs(n);
  if (abs >= 1e8) return trimTrailingZeros((n / 1e8).toFixed(2)) + '亿';
  if (abs >= 1e4) return trimTrailingZeros((n / 1e4).toFixed(abs >= 1e6 ? 0 : 1)) + '万';
  return Math.round(n).toLocaleString('zh-CN');
}

function fmtRate(value) {
  const n = Number(value) || 0;
  if (n >= 100) return fmt(Math.round(n));
  if (n >= 10) return trimTrailingZeros(n.toFixed(1));
  return trimTrailingZeros(n.toFixed(1));
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours > 0 && minutes > 0) return `${hours} 小时 ${minutes} 分钟`;
  if (hours > 0) return `${hours} 小时`;
  if (minutes > 0) return `${minutes} 分钟`;
  return `${total} 秒`;
}

function todayStamp() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

/* ---------- 境界与属性 ---------- */
function getStage(index = state.stageIndex) {
  return STAGES[clamp(Number(index) || 0, 0, FINAL_STAGE)];
}

function basePlayerStats(stageIndex) {
  const st = getStage(stageIndex);
  const atkPow = Math.pow(2, st.realmIdx);
  return {
    hp: (130 + 16 * stageIndex) * atkPow,
    atk: (15 + 3.2 * stageIndex) * atkPow,
    def: (5 + 1.3 * stageIndex) * Math.pow(1.75, st.realmIdx)
  };
}

function getPlayerStats(s = state) {
  const origin = ORIGINS[s.origin] || ORIGINS.qinglian;
  const st = getStage(s.stageIndex);
  const atkPow = Math.pow(2, st.realmIdx);
  const defPow = Math.pow(1.75, st.realmIdx);

  const baseHp = (130 + 16 * s.stageIndex) * atkPow;
  const baseAtk = (15 + 3.2 * s.stageIndex) * atkPow;
  const baseDef = (5 + 1.3 * s.stageIndex) * defPow;
  const baseQi = 50 + 4 * s.stageIndex;

  let hpMult = 1;
  let defMult = 1;
  const atkMult = origin.mods.atk || 1;
  let cultBonus = 0;
  let critBonus = 0;
  let breakBonus = origin.mods.break || 0;
  let alchemyBonus = origin.mods.alchemy || 0;
  let flatHp = 0;
  let flatAtk = 0;
  let flatDef = 0;
  let flatQi = 0;
  let gearCrit = 0;
  let gearLuck = 0;
  let gearCult = 0;

  for (const id of s.learned || []) {
    const skill = SKILL_BY_ID[id];
    const p = skill && skill.passive;
    if (!p) continue;
    hpMult += p.hpMult || 0;
    defMult += p.defMult || 0;
    cultBonus += p.cultMult || 0;
    critBonus += p.critBonus || 0;
    breakBonus += p.breakBonus || 0;
    alchemyBonus += p.alchemyBonus || 0;
  }

  for (const slot of ['weapon', 'robe', 'accessory']) {
    const id = s.equipment ? s.equipment[slot] : null;
    const gear = id ? GEAR[id] : null;
    if (!gear) continue;
    flatHp += gear.hp || 0;
    flatAtk += gear.atk || 0;
    flatDef += gear.def || 0;
    flatQi += gear.qiMax || 0;
    gearCrit += gear.crit || 0;
    gearLuck += gear.luck || 0;
    gearCult += gear.cultRate || 0;
    breakBonus += gear.breakBonus || 0;
  }

  const maxHp = Math.round(baseHp * hpMult + flatHp + (s.bonusHp || 0));
  const atk = Math.round(baseAtk * atkMult + flatAtk);
  const def = Math.round(baseDef * defMult + flatDef);
  const maxQi = Math.round(baseQi + flatQi);
  const crit = Math.min(0.75, 0.05 + critBonus + gearCrit);
  const luck = Math.round(10 * (1 + (origin.mods.luck || 0)) + gearLuck);
  const cultBase = st.isFinal ? 0 : (1 + 0.14 * s.stageIndex) * Math.pow(2.2, st.realmIdx);
  const cultMult = (origin.mods.cult || 1) * (1 + cultBonus + gearCult);
  const cultRate = cultBase * cultMult;
  const breakInt = Math.max(0, s.comprehension - 8) * 0.01;
  const alchemyInt = Math.max(0, s.comprehension - 8) * 0.005;
  const healMult = origin.mods.heal || 1;
  const stoneMult = origin.mods.stones || 1;
  const qiRegen = 8 + Math.floor(s.stageIndex / 2);
  const power = Math.round(maxHp * 0.3 + atk * 4.5 + def * 3 + maxQi * 1.1);

  return {
    st, origin, maxHp, atk, def, maxQi, crit, luck, cultBase, cultMult, cultRate,
    breakBonus, breakInt, alchemyBonus, alchemyInt, healMult, stoneMult, qiRegen, power
  };
}

function getLifespan(s = state) {
  const st = getStage(s.stageIndex);
  return REALM_DEFS[st.realmIdx].life + (s.lifeBonus || 0);
}

function getAge(s = state) {
  return FORMATION_START_AGE + Math.floor((s.day || 0) / 365);
}

function getBreakBreakdown(s = state, pillId = 'none') {
  const origin = ORIGINS[s.origin] || ORIGINS.qinglian;
  const base = 0.55;
  const originB = origin.mods.break || 0;
  const intB = Math.max(0, s.comprehension - 8) * 0.01;
  let skillB = 0;
  let equipB = 0;
  for (const id of s.learned || []) {
    const skill = SKILL_BY_ID[id];
    if (skill && skill.passive && skill.passive.breakBonus) skillB += skill.passive.breakBonus;
  }
  for (const slot of ['weapon', 'robe', 'accessory']) {
    const gear = s.equipment ? GEAR[s.equipment[slot]] : null;
    if (gear && gear.breakBonus) equipB += gear.breakBonus;
  }
  const pillB = pillId === 'pojing' ? 0.40 : pillId === 'zhuji' ? 0.25 : 0;
  const raw = base + originB + intB + skillB + equipB + pillB;
  return { base, originB, intB, skillB, equipB, pillB, total: Math.min(0.95, raw), capped: raw > 0.95 };
}

function getAlchemyChance(recipe, s = state) {
  const stats = getPlayerStats(s);
  return Math.min(0.95, recipe.base + stats.alchemyBonus + stats.alchemyInt);
}

function collectUnlocks(stageIndex, s = state) {
  const unlocks = [];
  LOCATIONS.forEach(loc => {
    if (loc.unlockStage === stageIndex) unlocks.push(`历练「${loc.name}」`);
  });
  RECIPES.forEach(recipe => {
    if (recipe.req === stageIndex) unlocks.push(`丹方「${recipe.name}」`);
  });
  SKILLS.forEach(skill => {
    if (skill.req === stageIndex && skill.price > 0) unlocks.push(`功法「${skill.name}」`);
  });
  return unlocks;
}

function recipeUnlocked(recipe, s = state) { return s.stageIndex >= recipe.req; }
function skillUnlocked(skill, s = state) { return s.stageIndex >= skill.req; }

/* ---------- 物品与背包 ---------- */
function gearSellPrice(gear) { return Math.floor((gear.price || 0) * 0.4); }
function addGear(s, id, qty = 1) {
  if (!GEAR[id]) return;
  s.gearInv[id] = (s.gearInv[id] || 0) + qty;
}
function addConsumable(s, id, qty = 1) {
  if (!CONSUMABLES[id]) return;
  s.consumables[id] = (s.consumables[id] || 0) + qty;
}
function addMaterial(s, id, qty = 1) {
  if (!MATERIALS[id]) return;
  s.materials[id] = (s.materials[id] || 0) + qty;
}
function addBonusItemsOfType(s, key, map) {
  Object.entries(map || {}).forEach(([id, qty]) => {
    if (!qty) return;
    if (key === 'materials') addMaterial(s, id, qty);
    else if (key === 'consumables') addConsumable(s, id, qty);
    else if (key === 'gear') {
      (Array.isArray(qty) ? qty : [qty]).forEach(gid => addGear(s, gid, 1));
    }
  });
}

function gearStatParts(gear) {
  const parts = [];
  if (gear.atk) parts.push(`攻击 +${gear.atk}`);
  if (gear.def) parts.push(`防御 +${gear.def}`);
  if (gear.hp) parts.push(`气血 +${gear.hp}`);
  if (gear.qiMax) parts.push(`真气 +${gear.qiMax}`);
  if (gear.crit) parts.push(`暴击 +${pct(gear.crit)}`);
  if (gear.luck) parts.push(`机缘 +${gear.luck}`);
  if (gear.cultRate) parts.push(`修炼速度 +${pct(gear.cultRate)}`);
  if (gear.breakBonus) parts.push(`突破成功率 +${pct(gear.breakBonus)}`);
  return parts;
}
function gearStatsText(gear, sep = ' · ') { return gearStatParts(gear).join(sep); }

function sanitizeCountMap(map, dict) {
  const out = {};
  if (!map || typeof map !== 'object') return out;
  Object.entries(map).forEach(([id, value]) => {
    const count = Math.floor(Number(value) || 0);
    if (dict[id] && count > 0) out[id] = count;
  });
  return out;
}

/* ---------- 日志与奖励 ---------- */
function addLog(s, type, text) {
  if (!s) return;
  if (!Array.isArray(s.logs)) s.logs = [];
  s.logs.unshift({ d: s.day, t: type, x: text });
  if (s.logs.length > 80) s.logs.length = 80;
}

function applyRewards(rewards, s = state) {
  const out = [];
  if (!rewards) return out;
  const stats = getPlayerStats(s);

  if (rewards.stones) {
    const add = Math.round(rewards.stones * stats.stoneMult);
    if (add) {
      s.stones += add;
      out.push(`灵石 +${fmt(add)}`);
    }
  }
  if (rewards.cult) {
    const st = getStage(s.stageIndex);
    if (!st.isFinal) {
      const before = s.cult;
      s.cult = Math.min(st.cost, s.cult + rewards.cult);
      const add = Math.round(s.cult - before);
      if (add > 0) out.push(`修为 +${fmt(add)}`);
    }
  }
  if (rewards.materials) {
    Object.entries(rewards.materials).forEach(([id, qty]) => {
      const n = Math.floor(qty || 0);
      if (!MATERIALS[id] || n <= 0) return;
      addMaterial(s, id, n);
      out.push(`${MATERIALS[id].name} ×${n}`);
    });
  }
  if (rewards.consumables) {
    Object.entries(rewards.consumables).forEach(([id, qty]) => {
      const n = Math.floor(qty || 0);
      if (!CONSUMABLES[id] || n <= 0) return;
      addConsumable(s, id, n);
      out.push(`${CONSUMABLES[id].name} ×${n}`);
    });
  }
  if (Array.isArray(rewards.gear)) {
    rewards.gear.forEach(id => {
      if (!GEAR[id]) return;
      addGear(s, id, 1);
      out.push(`法宝「${GEAR[id].name}」`);
    });
  }
  if (rewards.comprehension) {
    s.comprehension += rewards.comprehension;
    out.push(`悟性 +${rewards.comprehension}`);
  }
  if (rewards.lifeBonus) {
    s.lifeBonus += rewards.lifeBonus;
    out.push(`寿元 +${rewards.lifeBonus} 载`);
  }
  if (rewards.maxHpPct) {
    const before = getPlayerStats(s).maxHp;
    const gain = Math.max(1, Math.round(before * rewards.maxHpPct));
    s.bonusHp = (s.bonusHp || 0) + gain;
    out.push(`气血上限 +${fmt(gain)}`);
  }
  if (rewards.healPct) {
    const maxHp = getPlayerStats(s).maxHp;
    const heal = Math.round(maxHp * rewards.healPct);
    const before = s.hp;
    s.hp = Math.min(maxHp, s.hp + heal);
    if (s.hp > before) out.push(`气血 +${fmt(s.hp - before)}`);
  }
  return out;
}

/* ---------- 存档 ---------- */
function createInitialState(originId, rawName) {
  const origin = ORIGINS[originId] || ORIGINS.qinglian;
  const start = origin.start || { stones: 15, consumables: {}, materials: {} };
  const s = {
    version: 2,
    name: sanitizeName(rawName),
    origin: origin.id,
    stageIndex: 0,
    cult: 0,
    hp: 0,
    stones: start.stones || 0,
    day: 0,
    lifeBonus: 0,
    bonusHp: 0,
    comprehension: 8,
    learned: ['jianqi'],
    equipment: { weapon: null, robe: null, accessory: null },
    gearInv: {},
    consumables: Object.assign({}, start.consumables || {}),
    materials: Object.assign({}, start.materials || {}),
    logs: [],
    record: { battles: 0, wins: 0, losses: 0, alchemy: 0, crafted: 0, events: 0, breakthroughs: 0 },
    sound: true,
    lastSeen: Date.now()
  };
  s.hp = getPlayerStats(s).maxHp;
  addLog(s, 'event', '你自凡尘中醒来，灵根初显。青云山的风里，带着淡淡的灵气。');
  addLog(s, 'cult', `择定「${origin.name}」· ${origin.kind}。道途自此而始，长生可期。`);
  return s;
}

function normalizeState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw;
  if (!ORIGINS[s.origin]) s.origin = 'qinglian';
  s.name = sanitizeName(s.name);
  s.stageIndex = clamp(Number.isInteger(s.stageIndex) ? s.stageIndex : 0, 0, FINAL_STAGE);
  s.cult = Math.max(0, Number(s.cult) || 0);
  s.stones = Math.max(0, Math.floor(Number(s.stones) || 0));
  s.day = Math.max(0, Math.floor(Number(s.day) || 0));
  s.lifeBonus = Math.max(0, Math.floor(Number(s.lifeBonus) || 0));
  s.bonusHp = Math.max(0, Math.floor(Number(s.bonusHp) || 0));
  s.comprehension = Math.max(1, Math.floor(Number(s.comprehension) || 8));
  s.learned = Array.isArray(s.learned) ? Array.from(new Set(s.learned.filter(id => SKILL_BY_ID[id]))) : [];
  if (!s.learned.includes('jianqi')) s.learned.unshift('jianqi');
  const equipment = s.equipment && typeof s.equipment === 'object' ? s.equipment : {};
  s.equipment = { weapon: null, robe: null, accessory: null };
  ['weapon', 'robe', 'accessory'].forEach(slot => {
    const id = equipment[slot];
    if (id && GEAR[id] && GEAR[id].slot === slot) s.equipment[slot] = id;
  });
  s.gearInv = sanitizeCountMap(s.gearInv, GEAR);
  s.consumables = sanitizeCountMap(s.consumables, CONSUMABLES);
  s.materials = sanitizeCountMap(s.materials, MATERIALS);
  s.logs = Array.isArray(s.logs)
    ? s.logs.filter(entry => entry && typeof entry.x === 'string').slice(0, 80).map(entry => ({
        d: Math.max(0, Math.floor(Number(entry.d) || 0)),
        t: LOG_LABELS[entry.t] ? entry.t : 'system',
        x: entry.x
      }))
    : [];
  const defaults = { battles: 0, wins: 0, losses: 0, alchemy: 0, crafted: 0, events: 0, breakthroughs: 0 };
  s.record = Object.assign(defaults, s.record && typeof s.record === 'object' ? s.record : {});
  Object.keys(defaults).forEach(key => {
    s.record[key] = Math.max(0, Math.floor(Number(s.record[key]) || 0));
  });
  s.sound = s.sound !== false;
  s.lastSeen = Number(s.lastSeen) || Date.now();
  s.version = 2;

  const st = getStage(s.stageIndex);
  s.cult = st.isFinal ? 0 : Math.min(s.cult, st.cost);
  const stats = getPlayerStats(s);
  const savedHp = Number(s.hp);
  s.hp = (!Number.isFinite(savedHp) || savedHp <= 0) ? stats.maxHp : Math.min(stats.maxHp, savedHp);
  return s;
}

function loadGame() {
  try {
    const rawText = localStorage.getItem(SAVE_KEY);
    if (!rawText) return null;
    const raw = JSON.parse(rawText);
    state = normalizeState(raw);
    return state;
  } catch (error) {
    console.warn('读取存档失败', error);
    return null;
  }
}

function saveGame() {
  if (!state) return false;
  state.lastSeen = Date.now();
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    setSaveIndicator(false);
    return true;
  } catch (error) {
    console.warn('保存存档失败', error);
    setSaveIndicator(true);
    return false;
  }
}

function setSaveIndicator(failed) {
  const el = $('#char-save');
  if (!el) return;
  if (failed) {
    el.textContent = '天机未能落笔';
    return;
  }
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  el.textContent = `天机已录 · ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function clearSavedGame() {
  try { localStorage.removeItem(SAVE_KEY); } catch (error) { console.warn(error); }
}

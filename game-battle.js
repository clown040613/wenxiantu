'use strict';

/* =========================================================
   问仙途 · 斗法卷（回合制战斗）
   ========================================================= */

let battle = null;

const SKILL_SHORT = {
  jianqi: '造成 100% 攻击伤害',
  liehuo: '165% 伤害 · 灼烧 2 回合',
  xuanbing: '145% 伤害 · 敌方伤害 -28%',
  huichunshu: '回复 32% 气血',
  yujian: '235% 伤害 · 无视 30% 防御',
  wulei: '300% 伤害 · 35% 麻痹',
  wanjian: '410% 伤害 · 暴击率 +20%'
};

function buildEnemy(loc, enemyDef) {
  const stageIndex = Math.min(FINAL_STAGE, loc.unlockStage + (enemyDef.stageOffset || 0));
  const st = getStage(stageIndex);
  const base = basePlayerStats(stageIndex);
  const maxHp = Math.max(1, Math.round(base.hp * (enemyDef.hpMult || 0.8)));
  return {
    def: enemyDef,
    key: enemyDef.key,
    stageIndex,
    stageName: st.name,
    name: enemyDef.name,
    title: enemyDef.title,
    glyph: enemyDef.glyph,
    basic: enemyDef.basic || '攻击',
    maxHp,
    hp: maxHp,
    atk: Math.max(1, Math.round(base.atk * (enemyDef.atkMult || 0.85))),
    defense: Math.max(0, Math.round(base.def * (enemyDef.defMult || 0.6))),
    skills: (enemyDef.skills || []).map(skill => Object.assign({}, skill)),
    rewardMult: enemyDef.rewardMult || 1
  };
}

function rollBattleRewards(loc, enemy, bonus = {}) {
  const stats = getPlayerStats();
  const luckM = clamp(stats.luck / 10, 0.6, 2.2);
  const rewardMult = loc.rewardMult * enemy.rewardMult;
  const rewards = {
    stones: Math.round((10 + 4.2 * enemy.stageIndex) * rewardMult * (0.86 + Math.random() * 0.28)),
    cult: Math.round((10 + 12 * enemy.stageIndex + 0.04 * enemy.maxHp) * rewardMult * (0.9 + Math.random() * 0.2)),
    materials: {},
    consumables: {},
    gear: [],
    comprehension: 0,
    lifeBonus: 0
  };

  loc.drops.forEach(drop => {
    const chance = Math.min(0.95, drop.chance * luckM);
    if (Math.random() < chance) {
      const qty = randInt(drop.min || 1, drop.max || drop.min || 1);
      rewards.materials[drop.id] = (rewards.materials[drop.id] || 0) + qty;
    }
  });
  for (const drop of loc.gearDrops) {
    const chance = Math.min(0.5, drop.chance * luckM);
    if (Math.random() < chance) {
      rewards.gear.push(drop.id);
      break;
    }
  }

  if (bonus.stones) rewards.stones += bonus.stones;
  if (bonus.cult) rewards.cult += bonus.cult;
  if (bonus.materials) {
    Object.entries(bonus.materials).forEach(([id, qty]) => {
      if (MATERIALS[id] && qty > 0) rewards.materials[id] = (rewards.materials[id] || 0) + qty;
    });
  }
  if (bonus.consumables) {
    Object.entries(bonus.consumables).forEach(([id, qty]) => {
      if (CONSUMABLES[id] && qty > 0) rewards.consumables[id] = (rewards.consumables[id] || 0) + qty;
    });
  }
  if (bonus.gear) {
    (Array.isArray(bonus.gear) ? bonus.gear : [bonus.gear]).forEach(id => {
      if (GEAR[id]) rewards.gear.push(id);
    });
  }
  if (bonus.comprehension) rewards.comprehension += bonus.comprehension;
  if (bonus.lifeBonus) rewards.lifeBonus += bonus.lifeBonus;
  return rewards;
}

function openBattle({ loc, enemyDef, title, subtitle, intro, bonus }) {
  if (!state || !loc || !enemyDef) return;
  const enemy = buildEnemy(loc, enemyDef);
  const stats = getPlayerStats();
  const playerHp = clamp(Math.round(state.hp), 1, stats.maxHp);
  battle = {
    locId: loc.id,
    locName: loc.name,
    enemyDef,
    enemy,
    title: title || loc.name,
    subtitle: subtitle || '山野遭遇',
    round: 1,
    stats,
    playerHp,
    playerQi: stats.maxQi,
    guard: false,
    e: { burn: null, stun: 0, shield: 0, weaken: 0, weakenRatio: 0.28 },
    p: { dot: null, freeze: 0 },
    logs: [],
    rewards: rollBattleRewards(loc, enemy, bonus || {}),
    rewardLines: [],
    lossInfo: null,
    outcome: null,
    fx: { enemy: [], player: [] }
  };
  if (intro) bLog(intro, 'b-gold');
  bLog(`你在「${battle.title}」遭遇了${enemy.name}！`, 'b-bad');
  sfx('sword');
  saveGame();
  renderBattle();
}

function bLog(text, cls = '') {
  if (!battle) return;
  battle.logs.push({ text, cls });
  if (battle.logs.length > 50) battle.logs.shift();
}

function bFx(side, text, cls = 'dmg') {
  if (!battle || !battle.fx[side]) return;
  if (battle.fx[side].length < 2) battle.fx[side].push({ text, cls });
}

function calcRawDamage(atk, mult, def) {
  const base = atk * mult - def * 0.6;
  return Math.max(1, Math.round(base * (0.93 + Math.random() * 0.14)));
}

function battleAddQi(b, amount) {
  b.playerQi = clamp(b.playerQi + amount, 0, b.stats.maxQi);
}

function hitEnemy(b, amount) {
  const effects = b.e;
  let remaining = amount;
  let absorbed = 0;
  if (effects.shield > 0) {
    absorbed = Math.min(effects.shield, remaining);
    effects.shield -= absorbed;
    remaining -= absorbed;
    if (effects.shield <= 0) effects.shield = 0;
  }
  b.enemy.hp = Math.max(0, b.enemy.hp - remaining);
  return { dealt: remaining, absorbed };
}

function fleeChance(b) {
  return clamp(0.55 + (b.stats.luck - 10) * 0.02 - (b.enemyDef.eventOnly ? 0.1 : 0), 0.25, 0.85);
}

function playerSkillAction(b, skillId) {
  const skill = SKILL_BY_ID[skillId];
  if (!skill || skill.type !== 'active' || !state.learned.includes(skillId)) return false;
  if (b.playerQi < (skill.qi || 0)) return false;
  b.playerQi -= (skill.qi || 0);
  const frozen = b.p.freeze > 0;
  if (frozen) b.p.freeze -= 1;

  if (skill.healPct && !skill.mult) {
    const heal = Math.min(b.stats.maxHp - b.playerHp, Math.round(b.stats.maxHp * skill.healPct * b.stats.healMult));
    b.playerHp += heal;
    if (heal > 0) bFx('player', `+${fmt(heal)}`, 'heal');
    bLog(`你运转【${skill.name}】，气血回复 ${fmt(heal)} 点。${frozen ? '寒气未散。' : ''}`, 'b-good');
    if (skill.gainQi) battleAddQi(b, skill.gainQi);
    sfx('heal');
    return true;
  }

  const factor = frozen ? 0.75 : 1;
  const pierce = skill.pierce || 0;
  let damage = calcRawDamage(b.stats.atk, skill.mult * factor, b.enemy.defense * (1 - pierce));
  const critChance = b.stats.crit + (skill.bonusCrit || 0);
  const isCrit = Math.random() < critChance;
  if (isCrit) damage = Math.round(damage * 1.6);
  const hit = hitEnemy(b, damage);
  if (hit.dealt > 0) bFx('enemy', `-${fmt(hit.dealt)}`, isCrit ? 'crit' : 'dmg');
  else bFx('enemy', '格挡', 'miss');

  let log = `你使出【${skill.name}】，对${b.enemy.name}造成 ${fmt(hit.dealt)} 点伤害${isCrit ? '（暴击）' : ''}。`;
  if (pierce) log += '剑光穿透了部分护体真气。';
  if (hit.absorbed > 0) log += `护体妖气抵消了 ${fmt(hit.absorbed)} 点伤害。`;
  if (frozen) log += '寒气滞涩经脉，威力打了折扣。';
  bLog(log, 'b-good');
  if (skill.gainQi) battleAddQi(b, skill.gainQi);

  const effect = skill.effect;
  if (effect && (hit.dealt > 0 || hit.absorbed === 0)) {
    if (effect.type === 'burn') {
      const dotDamage = Math.max(1, Math.round(b.stats.atk * (effect.ratio || 0.3)));
      b.e.burn = { turns: effect.turns || 2, dmg: dotDamage };
      bLog(`${b.enemy.name}被灵火缠身，将持续灼烧 ${b.e.burn.turns} 回合。`, 'b-gold');
    } else if (effect.type === 'weaken') {
      b.e.weaken = Math.max(b.e.weaken, effect.turns || 2);
      b.e.weakenRatio = effect.ratio || 0.28;
      bLog(`${b.enemy.name}经脉受寒，攻势减弱。`, 'b-good');
    } else if (effect.type === 'stun') {
      if (Math.random() < (effect.chance || 0.3)) {
        b.e.stun = Math.max(b.e.stun, effect.turns || 1);
        bLog(`雷霆贯体，${b.enemy.name}陷入麻痹！`, 'b-gold');
      }
    }
  }

  if (skill.id === 'liehuo') sfx('fire');
  else if (skill.id === 'xuanbing') sfx('ice');
  else if (skill.id === 'wulei') sfx('thunder');
  else sfx('sword');
  return true;
}

function playerItemAction(b) {
  if ((state.consumables.huichun || 0) <= 0) {
    bLog('行囊中已经没有回春丹了。', 'b-bad');
    return false;
  }
  state.consumables.huichun -= 1;
  if (!state.consumables.huichun) delete state.consumables.huichun;
  const heal = Math.min(b.stats.maxHp - b.playerHp, Math.round(b.stats.maxHp * 0.36 * b.stats.healMult));
  b.playerHp += heal;
  battleAddQi(b, 8);
  if (heal > 0) bFx('player', `+${fmt(heal)}`, 'heal');
  else bFx('player', '真气 +8', 'shield');
  bLog(`你服下一枚回春丹，气血回复 ${fmt(heal)} 点，真气 +8。`, 'b-good');
  sfx('heal');
  return true;
}

function enemyTurn(b) {
  const enemy = b.enemy;
  const effects = b.e;
  if (effects.stun > 0) {
    effects.stun -= 1;
    bLog(`${enemy.name}身陷麻痹，这一回合无法出手。`, 'b-good');
    bFx('enemy', '麻痹', 'shield');
    return;
  }

  let chosen = null;
  for (const candidate of enemy.skills) {
    const chance = candidate.chance != null ? candidate.chance : (candidate.mult === 0 ? 0.2 : 0.3);
    if (Math.random() < chance) {
      chosen = candidate;
      break;
    }
  }
  if (!chosen) chosen = { name: enemy.basic, mult: 1 };

  if (chosen.mult === 0) {
    const effect = chosen.effect || {};
    if (effect.type === 'shield') {
      const amount = Math.round(enemy.atk * (effect.ratio || 1));
      effects.shield += amount;
      bLog(`${enemy.name}施展【${chosen.name}】，护体妖气凝聚，可抵挡 ${fmt(amount)} 点伤害。`, 'b-bad');
      bFx('enemy', `护盾 +${fmt(amount)}`, 'shield');
    } else {
      bLog(`${enemy.name}施展【${chosen.name}】。`, 'b-bad');
    }
    return;
  }

  const weakFactor = effects.weaken > 0 ? (1 - (effects.weakenRatio || 0.28)) : 1;
  const isCrit = Math.random() < 0.05;
  let damage = calcRawDamage(enemy.atk, chosen.mult * weakFactor, b.stats.def);
  if (isCrit) damage = Math.round(damage * 1.5);
  if (b.guard) damage = Math.max(1, Math.round(damage * 0.35));
  b.playerHp = Math.max(0, b.playerHp - damage);
  bFx('player', `-${fmt(damage)}`, isCrit ? 'crit' : 'dmg');
  bLog(`${enemy.name}使出【${chosen.name}】${isCrit ? '，正中要害' : ''}，你受到 ${fmt(damage)} 点伤害${b.guard ? '（守御减伤）' : ''}。${weakFactor < 1 ? '寒冰滞其气机，威力减弱。' : ''}`, 'b-bad');

  const effect = chosen.effect;
  if (effect && effect.type === 'dot') {
    const dotDamage = Math.max(1, Math.round(enemy.atk * (effect.ratio || 0.25)));
    b.p.dot = { name: effect.name || '灼烧', turns: effect.turns || 2, dmg: dotDamage };
    bLog(`你被【${b.p.dot.name}】侵入经脉，将持续受损 ${b.p.dot.turns} 回合。`, 'b-bad');
  } else if (effect && effect.type === 'freeze') {
    b.p.freeze = Math.max(b.p.freeze, effect.turns || 2);
    bLog('寒气侵体，你接下来的攻势将被削弱。', 'b-bad');
  } else if (effect && effect.type === 'lifesteal') {
    const heal = Math.min(enemy.maxHp - enemy.hp, Math.round(damage * (effect.ratio || 0.35)));
    if (heal > 0) {
      enemy.hp += heal;
      bFx('enemy', `+${fmt(heal)}`, 'heal');
      bLog(`${enemy.name}汲取你的气血，回复 ${fmt(heal)} 点。`, 'b-bad');
    }
  }
}

function finishRound(b) {
  if (b.e.burn && b.enemy.hp > 0) {
    const burn = b.e.burn;
    b.enemy.hp = Math.max(0, b.enemy.hp - burn.dmg);
    bFx('enemy', `-${fmt(burn.dmg)}`, 'dot');
    bLog(`${b.enemy.name}受到灼烧，损失 ${fmt(burn.dmg)} 点气血。`, 'b-gold');
    burn.turns -= 1;
    if (burn.turns <= 0) b.e.burn = null;
  }
  if (b.enemy.hp <= 0) return;

  if (b.p.dot && b.playerHp > 0) {
    const dot = b.p.dot;
    b.playerHp = Math.max(0, b.playerHp - dot.dmg);
    bFx('player', `-${fmt(dot.dmg)}`, 'dot');
    bLog(`你受到${dot.name}侵蚀，损失 ${fmt(dot.dmg)} 点气血。`, 'b-bad');
    dot.turns -= 1;
    if (dot.turns <= 0) b.p.dot = null;
  }
  if (b.playerHp <= 0) return;

  if (b.e.weaken > 0) b.e.weaken = Math.max(0, b.e.weaken - 1);
  b.guard = false;
  b.playerQi = Math.min(b.stats.maxQi, b.playerQi + b.stats.qiRegen);
  b.round += 1;
}

function winBattle() {
  const b = battle;
  if (!b || b.outcome) return;
  b.outcome = 'win';
  state.hp = Math.max(1, Math.min(b.stats.maxHp, Math.round(b.playerHp + b.stats.maxHp * 0.06)));
  state.record.battles += 1;
  state.record.wins += 1;
  const lines = applyRewards(b.rewards, state);
  b.rewardLines = lines;
  addLog(state, 'battle', `于「${b.title}」击败${b.enemy.name}。${lines.length ? lines.join('，') + '。' : ''}`);
  sfx('win');
  saveGame();
}

function loseBattle() {
  const b = battle;
  if (!b || b.outcome) return;
  b.outcome = 'lose';
  state.record.battles += 1;
  state.record.losses += 1;
  const lostStones = Math.min(state.stones, Math.round(state.stones * 0.1));
  state.stones -= lostStones;
  const st = getStage();
  const lostCult = Math.min(state.cult, st.isFinal ? 0 : Math.round(st.cost * 0.08));
  state.cult = Math.max(0, state.cult - lostCult);
  state.hp = Math.max(1, Math.round(b.stats.maxHp * 0.35));
  state.day += 2;
  b.lossInfo = { lostStones, lostCult };
  addLog(state, 'battle', `于「${b.title}」不敌${b.enemy.name}，被过路散修救回洞府，损失灵石 ${fmt(lostStones)}，修为跌落 ${fmt(lostCult)}。`);
  sfx('lose');
  saveGame();
}

function handleBattleAction(action, skillId) {
  const b = battle;
  if (!b || b.outcome) return;
  b.fx = { enemy: [], player: [] };
  let acted = false;

  if (action === 'skill') {
    acted = playerSkillAction(b, skillId);
  } else if (action === 'guard') {
    b.guard = true;
    battleAddQi(b, 12);
    bFx('player', '守御', 'shield');
    bLog('你凝神守御，护体真气流转，真气 +12。', 'b-good');
    acted = true;
    sfx('click');
  } else if (action === 'item') {
    acted = playerItemAction(b);
  } else if (action === 'flee') {
    if (Math.random() < fleeChance(b)) {
      b.outcome = 'fled';
      state.hp = Math.max(1, Math.min(b.stats.maxHp, b.playerHp));
      addLog(state, 'battle', `于「${b.title}」与${b.enemy.name}交手，虚晃一招脱身而去。`);
      saveGame();
      sfx('flee');
      renderBattle();
      return;
    }
    bLog('你试图遁走，却被对方拦住去路！', 'b-bad');
    acted = true;
  } else {
    return;
  }
  if (!acted) return;

  if (b.enemy.hp <= 0) {
    winBattle();
    renderBattle();
    return;
  }
  enemyTurn(b);
  if (b.playerHp <= 0) {
    loseBattle();
    renderBattle();
    return;
  }
  finishRound(b);
  if (b.enemy.hp <= 0) {
    winBattle();
    renderBattle();
    return;
  }
  if (b.playerHp <= 0) {
    loseBattle();
    renderBattle();
    return;
  }
  renderBattle();
}

function finishBattle() {
  if (!battle) return;
  battle = null;
  closeModal();
  refreshUI();
}

function onBattleClick(event) {
  const btn = event.target.closest ? event.target.closest('[data-battle-action]') : null;
  if (!btn || !battle) return;
  const action = btn.dataset.battleAction;
  if (action === 'finish') {
    finishBattle();
    return;
  }
  handleBattleAction(action, btn.dataset.skill);
}

function battleResultHtml(b) {
  if (!b.outcome) return '';
  if (b.outcome === 'win') {
    const lines = b.rewardLines || [];
    return `<div class="battle-result is-win">
      <div class="battle-result-seal" aria-hidden="true">胜</div>
      <h3>斗法得胜</h3>
      <p>你击败了「${esc(b.enemy.name)}」，收剑而立，气机渐复。</p>
      ${lines.length ? `<div class="reward-lines">${lines.map(line => `<span class="reward-line">${esc(line)}</span>`).join('')}</div>` : '<p>此行未得战利品，却也磨砺了剑心。</p>'}
      <button type="button" class="btn btn-gold" data-battle-action="finish">收取战利品</button>
    </div>`;
  }
  if (b.outcome === 'lose') {
    const info = b.lossInfo || { lostStones: 0, lostCult: 0 };
    return `<div class="battle-result is-lose">
      <div class="battle-result-seal" aria-hidden="true">败</div>
      <h3>暂避锋芒</h3>
      <p>你不敌「${esc(b.enemy.name)}」，被一位过路散修救回洞府。调养两日后，气血恢复至三成。</p>
      <div class="reward-lines">
        <span class="reward-line">灵石 -${fmt(info.lostStones)}</span>
        <span class="reward-line">修为 -${fmt(info.lostCult)}</span>
        <span class="reward-line">道历 +2 日</span>
      </div>
      <button type="button" class="btn btn-gold" data-battle-action="finish">返回洞府</button>
    </div>`;
  }
  return `<div class="battle-result is-fled">
    <div class="battle-result-seal" aria-hidden="true">遁</div>
    <h3>全身而退</h3>
    <p>你虚晃一招，借着山势脱身而去。修行路上，留得青山在，不怕没柴烧。</p>
    <button type="button" class="btn btn-gold" data-battle-action="finish">离开战场</button>
  </div>`;
}

function battleStatusHtml(b) {
  const enemyStatus = [];
  const playerStatus = [];
  if (b.e.burn) enemyStatus.push(`<span class="status-chip">灼烧 ${b.e.burn.turns}</span>`);
  if (b.e.stun > 0) enemyStatus.push('<span class="status-chip">麻痹</span>');
  if (b.e.shield > 0) enemyStatus.push(`<span class="status-chip buff">护盾 ${fmt(b.e.shield)}</span>`);
  if (b.e.weaken > 0) enemyStatus.push(`<span class="status-chip">迟滞 ${b.e.weaken}</span>`);
  if (b.p.freeze > 0) playerStatus.push(`<span class="status-chip debuff">寒气 ${b.p.freeze}</span>`);
  if (b.p.dot) playerStatus.push(`<span class="status-chip debuff">${esc(b.p.dot.name)} ${b.p.dot.turns}</span>`);
  if (b.guard) playerStatus.push('<span class="status-chip buff">守御</span>');
  return { enemyStatus, playerStatus };
}

function battleContentHtml(b) {
  const enemy = b.enemy;
  const stats = b.stats;
  const enemyPct = clamp(enemy.hp / enemy.maxHp * 100, 0, 100);
  const playerPct = clamp(b.playerHp / stats.maxHp * 100, 0, 100);
  const qiPct = clamp(b.playerQi / stats.maxQi * 100, 0, 100);
  const status = battleStatusHtml(b);
  const fxHtml = side => b.fx[side].map((fx, index) => `<span class="fx ${fx.cls}" style="--i:${index}; left:${50 + (index === 0 ? 0 : (index === 1 ? 34 : -34))}%">${esc(fx.text)}</span>`).join('');
  const enemyHit = b.fx.enemy.some(fx => fx.cls === 'dmg' || fx.cls === 'crit' || fx.cls === 'dot');
  const playerHit = b.fx.player.some(fx => fx.cls === 'dmg' || fx.cls === 'crit' || fx.cls === 'dot');

  const learnedActive = SKILLS.filter(skill => skill.type === 'active' && state.learned.includes(skill.id));
  const skillButtons = learnedActive.map(skill => {
    const disabled = b.playerQi < (skill.qi || 0) || !!b.outcome;
    const costText = skill.qi ? `真气 ${skill.qi}` : (skill.gainQi ? `真气 +${skill.gainQi}` : '无消耗');
    return `<button type="button" class="action-btn ${skill.basic ? 'action-btn--primary' : 'action-btn--skill'}" data-battle-action="skill" data-skill="${skill.id}" ${disabled ? 'disabled' : ''}>
      <b>${skill.name}<em>${costText}</em></b>
      <small>${SKILL_SHORT[skill.id] || ''}</small>
    </button>`;
  }).join('');

  const pillCount = state.consumables.huichun || 0;
  const fleePercent = Math.round(fleeChance(b) * 100);
  const utilityButtons = `
    <button type="button" class="action-btn action-btn--utility" data-battle-action="guard"><b>守御<em>真气 +12</em></b><small>本回合减伤 65%</small></button>
    <button type="button" class="action-btn action-btn--utility" data-battle-action="item" ${pillCount > 0 ? '' : 'disabled'}><b>服回春丹<em>余 ${pillCount}</em></b><small>回复 36% 气血 · 真气 +8</small></button>
    <button type="button" class="action-btn action-btn--utility" data-battle-action="flee"><b>遁走</b><small>${fleePercent}% 机率脱身</small></button>`;

  const logs = b.logs.slice(-8).map(entry => `<p class="${entry.cls || ''}">${esc(entry.text)}</p>`).join('');

  return `<div class="battle-top">
      <span class="battle-loc">${esc(b.title)} · ${esc(b.subtitle)}</span>
      <span class="battle-round">第 ${fmt(b.round)} 回合</span>
    </div>
    <div class="duel">
      <div class="fighter fighter-enemy ${enemyHit ? 'is-hit' : ''} ${enemy.hp <= 0 ? 'is-defeated' : ''}">
        <div class="fx-layer" aria-hidden="true">${fxHtml('enemy')}</div>
        <div class="fighter-medallion" aria-hidden="true">${esc(enemy.glyph)}</div>
        <div class="fighter-name">${esc(enemy.name)}<span class="fighter-title">${esc(enemy.title)}</span></div>
        <div class="battle-bars">
          <div class="battle-bar battle-bar--enemy" role="progressbar" aria-label="敌方气血" aria-valuemin="0" aria-valuemax="${enemy.maxHp}" aria-valuenow="${enemy.hp}">
            <div class="battle-bar-fill" style="width:${enemyPct}%"></div><span>${fmt(enemy.hp)} / ${fmt(enemy.maxHp)}</span>
          </div>
        </div>
        <div class="fighter-meta"><span>攻 ${fmt(enemy.atk)}</span><span>·</span><span>防 ${fmt(enemy.defense)}</span>${status.enemyStatus.join('')}</div>
      </div>
      <div class="duel-center" aria-hidden="true"><span class="duel-mark">斗</span></div>
      <div class="fighter fighter-player ${playerHit ? 'is-hit' : ''} ${b.playerHp <= 0 ? 'is-defeated' : ''}">
        <div class="fx-layer" aria-hidden="true">${fxHtml('player')}</div>
        <div class="fighter-medallion" aria-hidden="true">${esc(stats.origin.glyph)}</div>
        <div class="fighter-name">${esc(state.name)}<span class="fighter-title">${esc(stats.st.name)}</span></div>
        <div class="battle-bars">
          <div class="battle-bar battle-bar--player" role="progressbar" aria-label="自身气血" aria-valuemin="0" aria-valuemax="${stats.maxHp}" aria-valuenow="${b.playerHp}">
            <div class="battle-bar-fill" style="width:${playerPct}%"></div><span>气血 ${fmt(b.playerHp)} / ${fmt(stats.maxHp)}</span>
          </div>
          <div class="battle-bar battle-bar--qi" role="progressbar" aria-label="真气" aria-valuemin="0" aria-valuemax="${stats.maxQi}" aria-valuenow="${b.playerQi}">
            <div class="battle-bar-fill" style="width:${qiPct}%"></div><span>真气 ${fmt(b.playerQi)} / ${fmt(stats.maxQi)}</span>
          </div>
        </div>
        <div class="fighter-meta"><span>攻 ${fmt(stats.atk)}</span><span>·</span><span>防 ${fmt(stats.def)}</span>${status.playerStatus.join('')}</div>
      </div>
    </div>
    <div class="battle-log" id="battle-log" aria-live="polite">${logs}</div>
    <div class="battle-actions" aria-label="斗法招式">${skillButtons}${utilityButtons}</div>
    ${battleResultHtml(b)}`;
}

function renderBattle() {
  if (!battle) return;
  const b = battle;
  const content = battleContentHtml(b);
  const root = $('#modal-root');
  const existing = root ? root.querySelector('.battle-shell') : null;
  if (existing) {
    const prevScroll = existing.scrollTop;
    existing.innerHTML = content;
    existing.scrollTop = prevScroll;
    const logEl = $('#battle-log', existing);
    if (logEl) logEl.scrollTop = logEl.scrollHeight;
    const resultEl = $('.battle-result', existing);
    if (resultEl) resultEl.scrollTop = 0;
    return;
  }
  const modal = mountModal(content, { overlay: 'overlay--battle', modalClass: 'battle-shell', type: 'battle', dismissible: false });
  if (!modal) return;
  const logEl = $('#battle-log', modal);
  if (logEl) logEl.scrollTop = logEl.scrollHeight;
}

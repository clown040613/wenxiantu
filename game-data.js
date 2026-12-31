'use strict';

/* =========================================================
   问仙途 · 数据卷
   ========================================================= */

const ORIGINS = {
  yanyang: {
    id: 'yanyang',
    name: '炎阳灵根',
    kind: '单火灵根',
    glyph: '火',
    tag: '攻伐',
    desc: '天生亲和火灵，剑出如烈日，丹火亦胜常人。',
    bonuses: ['攻击 +15%', '炼丹成功率 +8%'],
    gift: '赤阳花 ×2 · 回春丹 ×1 · 聚气丹 ×1',
    mods: { atk: 1.15, alchemy: 0.08 },
    start: { stones: 15, consumables: { huichun: 1, juqi: 1 }, materials: { chiyang: 2 } }
  },
  qinglian: {
    id: 'qinglian',
    name: '青莲道体',
    kind: '水木双灵根',
    glyph: '莲',
    tag: '稳健之选',
    desc: '心似青莲不染尘，吐纳事半功倍，生机绵长。',
    bonuses: ['修炼速度 +15%', '疗愈效果 +25%'],
    gift: '凝露草 ×3 · 回春丹 ×2',
    mods: { cult: 1.15, heal: 1.25 },
    start: { stones: 15, consumables: { huichun: 2 }, materials: { ninglu: 3 } }
  },
  fangu: {
    id: 'fangu',
    name: '凡骨道心',
    kind: '五行杂灵根',
    glyph: '凡',
    tag: '厚积薄发',
    desc: '资质平平，却道心坚不可摧，福缘深厚，步步为营。',
    bonuses: ['突破成功率 +8%', '机缘 +10%', '灵石获取 +15%'],
    gift: '灵石 ×60 · 回春丹 ×1 · 聚气丹 ×1',
    mods: { break: 0.08, luck: 0.10, stones: 1.15 },
    start: { stones: 75, consumables: { huichun: 1, juqi: 1 } }
  }
};

const REALM_DEFS = [
  { name: '炼气期', short: '炼气', levels: ['一层', '二层', '三层', '四层', '五层', '六层', '七层', '八层', '九层'], baseCost: 55, growth: 1.22, life: 120 },
  { name: '筑基期', short: '筑基', levels: ['初期', '中期', '后期', '圆满'], baseCost: 520, growth: 1.40, life: 200 },
  { name: '金丹期', short: '金丹', levels: ['初期', '中期', '后期', '圆满'], baseCost: 3200, growth: 1.40, life: 400 },
  { name: '元婴期', short: '元婴', levels: ['初期', '中期', '后期', '圆满'], baseCost: 16000, growth: 1.40, life: 800 },
  { name: '化神期', short: '化神', levels: ['初期', '中期', '后期', '圆满'], baseCost: 70000, growth: 1.40, life: 1600 },
  { name: '炼虚期', short: '炼虚', levels: ['初期', '中期', '后期', '圆满'], baseCost: 280000, growth: 1.38, life: 3200 },
  { name: '合体期', short: '合体', levels: ['初期', '中期', '后期', '圆满'], baseCost: 1000000, growth: 1.36, life: 6400 },
  { name: '大乘期', short: '大乘', levels: ['初期', '中期', '后期', '圆满'], baseCost: 3500000, growth: 1.35, life: 12800 },
  { name: '渡劫期', short: '渡劫', levels: ['初期', '中期', '后期', '圆满'], baseCost: 12000000, growth: 1.34, life: 25600 },
  { name: '真仙', short: '真仙', levels: ['逍遥'], baseCost: 0, growth: 1, life: 99999 }
];

const STAGES = [];
REALM_DEFS.forEach((realm, realmIdx) => {
  realm.levels.forEach((levelName, levelIdx) => {
    const isFinal = realmIdx === REALM_DEFS.length - 1;
    const isFirst = realmIdx === 0;
    STAGES.push({
      index: STAGES.length,
      realmIdx,
      levelIdx,
      realmName: realm.name,
      realmShort: realm.short,
      levelName,
      name: isFinal ? '真仙·逍遥' : (isFirst ? realm.short + levelName : realm.short + levelName),
      cost: isFinal ? 0 : Math.round(realm.baseCost * Math.pow(realm.growth, levelIdx)),
      isMajorStart: levelIdx === 0 && realmIdx > 0,
      isFinal
    });
  });
});
const FINAL_STAGE = STAGES.length - 1;

const SLOTS = {
  weapon: { name: '兵刃', glyph: '锋' },
  robe: { name: '法袍', glyph: '衣' },
  accessory: { name: '灵饰', glyph: '佩' }
};

const RARITY = {
  fan: { name: '凡品', cls: 'fan' },
  ling: { name: '灵品', cls: 'ling' },
  xuan: { name: '玄品', cls: 'xuan' },
  di: { name: '地品', cls: 'di' },
  tian: { name: '天品', cls: 'tian' }
};

const GEAR = {
  qingfeng: { id: 'qingfeng', name: '青锋剑', slot: 'weapon', glyph: '锋', rarity: 'fan', price: 50, req: 0, atk: 4, desc: '凡铁百炼，锋芒初露。' },
  budao: { id: 'budao', name: '粗布道袍', slot: 'robe', glyph: '袍', rarity: 'fan', price: 40, req: 0, def: 3, hp: 15, desc: '洗得发白的旧道袍，针脚细密。' },
  qingyu: { id: 'qingyu', name: '青玉坠', slot: 'accessory', glyph: '玉', rarity: 'fan', price: 60, req: 0, cultRate: 0.06, desc: '青玉温润，佩戴时灵气运转略快。' },
  xuantie: { id: 'xuantie', name: '玄铁重剑', slot: 'weapon', glyph: '重', rarity: 'ling', price: 180, req: 3, atk: 10, def: 2, desc: '重逾百斤，一剑落下如黑云压顶。' },
  liuyun: { id: 'liuyun', name: '流云法衣', slot: 'robe', glyph: '云', rarity: 'ling', price: 200, req: 3, def: 7, hp: 45, desc: '轻若无物，云纹随步流转。' },
  yinling: { id: 'yinling', name: '引灵玉佩', slot: 'accessory', glyph: '灵', rarity: 'ling', price: 240, req: 4, cultRate: 0.15, desc: '玉中封着一缕灵脉之气，助人吐纳。' },
  chixiao: { id: 'chixiao', name: '赤霄剑', slot: 'weapon', glyph: '赤', rarity: 'xuan', price: 700, req: 6, atk: 22, crit: 0.08, desc: '剑身赤红如霞，出鞘时隐有凤鸣。' },
  xuanming: { id: 'xuanming', name: '玄冥法袍', slot: 'robe', glyph: '冥', rarity: 'xuan', price: 760, req: 6, def: 14, hp: 110, qiMax: 20, desc: '玄冥寒气织就，心意一动便生护体罡气。' },
  kunlun: { id: 'kunlun', name: '昆仑镜', slot: 'accessory', glyph: '镜', rarity: 'xuan', price: 900, req: 8, crit: 0.06, luck: 3, cultRate: 0.20, desc: '古镜无尘，可照见气机流转之机。' },
  zhuxing: { id: 'zhuxing', name: '斩星剑', slot: 'weapon', glyph: '星', rarity: 'di', price: 3200, req: 9, atk: 55, crit: 0.12, desc: '传闻曾斩落天外流星，剑锋犹带星辉。' },
  taiyi: { id: 'taiyi', name: '太乙玄甲', slot: 'robe', glyph: '甲', rarity: 'di', price: 3200, req: 9, def: 35, hp: 420, desc: '太乙真金铸就，玄甲覆身，万法难侵。' },
  qiankun: { id: 'qiankun', name: '乾坤戒', slot: 'accessory', glyph: '戒', rarity: 'di', price: 3600, req: 10, cultRate: 0.35, luck: 5, qiMax: 30, desc: '芥子纳须弥，戒中自藏一方小天地。' },
  wuji: { id: 'wuji', name: '无极剑', slot: 'weapon', glyph: '极', rarity: 'tian', price: 15000, req: 13, atk: 150, crit: 0.15, desc: '无极生太极，一剑衍万法。' },
  huntian: { id: 'huntian', name: '混天绫', slot: 'robe', glyph: '绫', rarity: 'tian', price: 15000, req: 13, def: 90, hp: 1500, qiMax: 40, desc: '混天绫动，赤霞漫天，水火不侵。' },
  zhoutian: { id: 'zhoutian', name: '周天星盘', slot: 'accessory', glyph: '盘', rarity: 'tian', price: 16000, req: 14, cultRate: 0.50, luck: 8, breakBonus: 0.05, desc: '周天星斗尽在其中，推演天机如观掌纹。' }
};

const CONSUMABLES = {
  huichun: { id: 'huichun', name: '回春丹', glyph: '春', price: 28, desc: '气血回复 55%（战斗中使用回复 36% 并回复 8 点真气）。' },
  juqi: { id: 'juqi', name: '聚气丹', glyph: '聚', price: 34, desc: '修为增加当前境界所需的 12%（战斗中使用回复 35 点真气）。' },
  xisui: { id: 'xisui', name: '洗髓丹', glyph: '髓', price: 0, desc: '永久提升 1 点悟性，并增加当前气血上限的 2%。' },
  zhuji: { id: 'zhuji', name: '筑基丹', glyph: '基', price: 0, desc: '叩问天门时服用，突破成功率 +25%。' },
  pojing: { id: 'pojing', name: '破境丹', glyph: '破', price: 0, desc: '叩问天门时服用，突破成功率 +40%。' },
  yanshou: { id: 'yanshou', name: '延寿丹', glyph: '寿', price: 0, desc: '永久增加 30 载寿元。' }
};

const MATERIALS = {
  ninglu: { id: 'ninglu', name: '凝露草', glyph: '露', priceBuy: 10, desc: '沾着晨露的灵草，最宜温养丹炉。' },
  chiyang: { id: 'chiyang', name: '赤阳花', glyph: '阳', priceBuy: 14, desc: '向阳而生的赤色灵花，火性温和。' },
  xueling: { id: 'xueling', name: '血灵芝', glyph: '芝', priceBuy: 32, desc: '生于阴湿古木，血气充盈。' },
  xuanbing: { id: 'xuanbing', name: '玄冰草', glyph: '冰', priceBuy: 38, desc: '叶覆寒霜，可镇丹火燥气。' },
  xingyun: { id: 'xingyun', name: '星陨铁', glyph: '陨', priceBuy: 0, desc: '天外陨星所化，内蕴星辉。' },
  youming: { id: 'youming', name: '幽冥花', glyph: '幽', priceBuy: 0, desc: '只在幽冥之地盛放的幽蓝奇花。' },
  qiannianlian: { id: 'qiannianlian', name: '千年莲', glyph: '莲', priceBuy: 0, desc: '千年一绽的灵莲，生机盎然。' },
  xingchen: { id: 'xingchen', name: '星辰砂', glyph: '辰', priceBuy: 0, desc: '星辰碎屑凝成的细砂，妙用无穷。' }
};

const RECIPES = [
  { id: 'juqi', name: '聚气丹', glyph: '聚', req: 0, days: 2, base: 0.82, materials: { ninglu: 2, chiyang: 1 }, desc: '凝练灵气，助长修为。', successText: '丹炉轻鸣，一枚圆润的聚气丹滚落炉底，药香清而不散。' },
  { id: 'huichun', name: '回春丹', glyph: '春', req: 1, days: 2, base: 0.80, materials: { ninglu: 2, xueling: 1 }, desc: '温养经脉，回复气血。', successText: '炉中生机氤氲，回春丹色泽如新芽，隐有草木清香。' },
  { id: 'xisui', name: '洗髓丹', glyph: '髓', req: 4, days: 3, base: 0.65, materials: { xueling: 2, xuanbing: 1, xingyun: 1 }, desc: '伐毛洗髓，增益根骨悟性。', successText: '星辉与药力交融，洗髓丹上浮现出细密的云纹。' },
  { id: 'zhuji', name: '筑基丹', glyph: '基', req: 6, days: 4, base: 0.62, materials: { xueling: 3, xuanbing: 2, chiyang: 2 }, desc: '大境界突破时，成功率 +25%。', successText: '丹成之际，一缕霞光冲破炉盖。筑基丹，成了。' },
  { id: 'pojing', name: '破境丹', glyph: '破', req: 9, days: 4, base: 0.55, materials: { youming: 2, xueling: 2, xuanbing: 2 }, desc: '大境界突破时，成功率 +40%。', successText: '幽光与药力在炉中碰撞，破境丹嗡嗡作响，似欲破炉而出。' },
  { id: 'yanshou', name: '延寿丹', glyph: '寿', req: 13, days: 5, base: 0.58, materials: { qiannianlian: 1, youming: 1, xueling: 1 }, desc: '夺天地造化，寿元 +30 载。', successText: '千年莲的生机尽数凝于一丸，延寿丹清香扑鼻，闻之如沐春风。' }
];

const SKILLS = [
  { id: 'jianqi', name: '青木剑气', type: 'active', glyph: '剑', req: 0, price: 0, qi: 0, gainQi: 10, mult: 1.0, basic: true, desc: '凝青木灵气于一剑，造成 100% 攻击伤害，并回复 10 点真气。' },
  { id: 'liehuo', name: '烈火符', type: 'active', glyph: '火', req: 2, price: 80, qi: 18, mult: 1.65, effect: { type: 'burn', turns: 2, ratio: 0.35 }, desc: '掷出赤火灵符，造成 165% 攻击伤害，并令目标灼烧 2 回合。' },
  { id: 'xuanbing', name: '玄冰诀', type: 'active', glyph: '冰', req: 4, price: 160, qi: 22, mult: 1.45, effect: { type: 'weaken', turns: 2, ratio: 0.28 }, desc: '寒冰真气冻滞经脉，造成 145% 攻击伤害，并令目标两回合内伤害降低 28%。' },
  { id: 'huichunshu', name: '回春术', type: 'active', glyph: '愈', req: 5, price: 220, qi: 26, healPct: 0.32, desc: '运转生机，回复 32% 气血。' },
  { id: 'yujian', name: '御剑术', type: 'active', glyph: '御', req: 8, price: 420, qi: 34, mult: 2.35, pierce: 0.30, desc: '人剑合一，造成 235% 攻击伤害，并无视目标 30% 防御。' },
  { id: 'wulei', name: '五雷正法', type: 'active', glyph: '雷', req: 11, price: 1100, qi: 46, mult: 3.0, effect: { type: 'stun', turns: 1, chance: 0.35 }, desc: '引天雷入世，造成 300% 攻击伤害，有 35% 机率令目标麻痹一回合。' },
  { id: 'wanjian', name: '万剑归宗', type: 'active', glyph: '万', req: 15, price: 3200, qi: 60, mult: 4.1, bonusCrit: 0.20, desc: '万剑齐出，造成 410% 攻击伤害，此击暴击率提升 20%。' },
  { id: 'taixu', name: '太虚吐纳诀', type: 'passive', glyph: '息', req: 1, price: 140, passive: { cultMult: 0.20 }, desc: '修炼速度提升 20%。' },
  { id: 'jiuzhuan', name: '九转炼体术', type: 'passive', glyph: '体', req: 3, price: 200, passive: { hpMult: 0.18 }, desc: '气血上限提升 18%。' },
  { id: 'guixi', name: '龟息功', type: 'passive', glyph: '龟', req: 5, price: 260, passive: { defMult: 0.20 }, desc: '防御提升 20%。' },
  { id: 'danxin', name: '丹心录', type: 'passive', glyph: '丹', req: 6, price: 420, passive: { alchemyBonus: 0.12 }, desc: '炼丹成功率提升 12%。' },
  { id: 'jianxin', name: '剑心通明', type: 'passive', glyph: '心', req: 7, price: 480, passive: { critBonus: 0.12 }, desc: '暴击率提升 12%。' },
  { id: 'tianji', name: '天机推演', type: 'passive', glyph: '机', req: 9, price: 1200, passive: { breakBonus: 0.08 }, desc: '大境界突破成功率提升 8%。' }
];
const SKILL_BY_ID = Object.fromEntries(SKILLS.map(skill => [skill.id, skill]));

const LOG_LABELS = {
  cult: { label: '修行', cls: 'log-cult' },
  explore: { label: '历练', cls: 'log-explore' },
  event: { label: '奇遇', cls: 'log-event' },
  battle: { label: '战斗', cls: 'log-battle' },
  loot: { label: '得宝', cls: 'log-loot' },
  alchemy: { label: '丹道', cls: 'log-alchemy' },
  break: { label: '突破', cls: 'log-break' },
  market: { label: '坊市', cls: 'log-market' },
  skill: { label: '功法', cls: 'log-skill' },
  system: { label: '天机', cls: 'log-system' }
};

'use strict';

/* =========================================================
   问仙途 · 山河卷（历练地点、妖兽、奇遇）
   ========================================================= */

function storyCult(frac, flat) {
  const st = getStage(state.stageIndex);
  if (st.isFinal) return 0;
  return Math.round(st.cost * frac) + (flat || 0);
}

const LOCATIONS = [
  {
    id: 'qingyun',
    name: '青云山麓',
    glyph: '山',
    unlockStage: 0,
    days: 3,
    rewardMult: 1.0,
    desc: '松风拂石，灵泉隐现。初入仙途者多在此采药炼心，偶有野兽与山贼出没。',
    enemies: [
      {
        key: 'wolf', name: '灰毛野狼', title: '山中野兽', glyph: '狼', basic: '利爪',
        hpMult: 0.64, atkMult: 0.80, defMult: 0.50,
        skills: [{ name: '扑咬', mult: 1.0 }, { name: '野性撕咬', mult: 1.42, chance: 0.30 }]
      },
      {
        key: 'fox', name: '青纹灵狐', title: '山中灵兽', glyph: '狐', basic: '扑咬',
        hpMult: 0.56, atkMult: 0.86, defMult: 0.45,
        skills: [{ name: '狐火', mult: 1.12, chance: 0.33, effect: { type: 'dot', name: '狐火', turns: 2, ratio: 0.24 } }]
      },
      {
        key: 'bandit', name: '落草山贼', title: '亡命之徒', glyph: '贼', basic: '劈砍',
        hpMult: 0.78, atkMult: 0.82, defMult: 0.64,
        skills: [{ name: '劈山刀', mult: 1.45, chance: 0.30 }]
      }
    ],
    drops: [
      { id: 'ninglu', chance: 0.68, min: 1, max: 2 },
      { id: 'chiyang', chance: 0.55, min: 1, max: 1 },
      { id: 'xueling', chance: 0.06, min: 1, max: 1 }
    ],
    gearDrops: [
      { id: 'qingfeng', chance: 0.035 },
      { id: 'budao', chance: 0.030 },
      { id: 'qingyu', chance: 0.028 }
    ],
    discoveries: [
      { text: '溪水潺潺，你在石缝间发现一株凝露草，叶片上还挂着晨露。', rewards: { materials: { ninglu: 1 } } },
      { text: '一只松鼠从松枝上跃过，落下一枚沾着松脂的灵石晶块。', rewards: { stones: 8 } },
      { text: '你循着水声走到一处背风山坳，灵气比别处浓郁几分，索性坐下调息了片刻。', rewards: { cult: 14 } },
      { text: '崖边开着一朵赤阳花，你小心采下，花蕊尚有余温。', rewards: { materials: { chiyang: 1 } } }
    ],
    events: [
      {
        id: 'qingyun_chess', title: '古松残局', glyph: '棋',
        text: '松荫之下，一方石枰横陈。黑白子错落，竟是一局未竟的残局。石上刻着一行小字：『局中局外，皆是局中人。』',
        choices: [
          {
            label: '静坐观棋', hint: '耗时 1 日 · 参悟残局',
            resolve() {
              state.day += 1;
              const insight = Math.random() < 0.12;
              return {
                title: '观棋悟道', glyph: '悟',
                text: insight
                  ? '你盯着棋盘，忽觉黑白子如日月轮转。一子落下，灵台骤然清明——原来大道至简，不过取舍二字。'
                  : '你在棋盘前坐了一日。风过松梢，棋局依旧，胸中却似有一缕郁气悄然散去。',
                rewards: { cult: storyCult(0.08, 10), comprehension: insight ? 1 : 0 }
              };
            }
          },
          {
            label: '取走玉石棋子', hint: '获得灵石 · 30',
            resolve() {
              return {
                title: '顺手牵羊', glyph: '财',
                text: '你掂了掂棋子，玉质温润，当能换几枚灵石。只是转身时，总觉得背后有谁轻轻叹了口气。',
                rewards: { stones: 30 }
              };
            }
          },
          {
            label: '拂袖而去', hint: '不取一物 · 道心微宁',
            resolve() {
              return {
                title: '不染一尘', glyph: '静',
                text: '你来时如何，去时亦如何。山风拂袖，道心无尘。',
                rewards: { cult: storyCult(0.05, 8) }
              };
            }
          }
        ]
      },
      {
        id: 'qingyun_fox', title: '受伤的灵狐', glyph: '狐',
        text: '灌木丛中传来低低的呜咽。一只青纹灵狐蜷着后腿，雪白皮毛上洇开一片暗红。它望着你，眼里既有戒备，也有一丝哀求。',
        choices: [
          {
            label: '以回春丹救治', hint: '消耗回春丹 ×1', cost: { type: 'item', id: 'huichun', qty: 1 },
            resolve() {
              return {
                title: '灵狐报恩', glyph: '恩',
                text: '丹药入腹，灵狐的伤口以肉眼可见的速度愈合。它绕着你转了三圈，将一株沾着露水的赤阳花放在你脚边，才一瘸一拐地隐入林中。',
                rewards: { materials: { chiyang: 2 }, cult: storyCult(0.07, 6) }
              };
            }
          },
          {
            label: '猎杀灵狐', hint: '与青纹灵狐一战', battle: 'fox', battleTitle: '猎狐'
          },
          {
            label: '悄然离开', hint: '不沾因果',
            resolve() {
              return {
                title: '山中过客', glyph: '行',
                text: '你放轻脚步，绕过那片灌木。弱肉强食本是山中常事，你救不了每一只灵狐。',
                rewards: {}
              };
            }
          }
        ]
      },
      {
        id: 'qingyun_spring', title: '石上清泉', glyph: '泉',
        text: '山道旁有一眼清泉，泉水自石缝中涌出，隐约有灵光流转。水面平静如镜，映出你的面容。',
        choices: [
          {
            label: '掬水饮下', hint: '回复气血 · 修为微增',
            resolve() {
              return {
                title: '清泉洗尘', glyph: '泉',
                text: '泉水入口甘冽，一线凉意顺着喉咙落入丹田，连日来的疲惫被洗去大半。',
                rewards: { healPct: 0.35, cult: storyCult(0.04, 6) }
              };
            }
          },
          {
            label: '临水照心', hint: '静坐片刻 · 修为增长',
            resolve() {
              return {
                title: '水镜照心', glyph: '静',
                text: '你看着水中的自己，忽然想起离家那日。为何修仙？答案还未明晰，但脚下的路已渐渐清楚。',
                rewards: { cult: storyCult(0.07, 10) }
              };
            }
          },
          {
            label: '以瓶取水', hint: '灵气凝露 · 得灵材',
            resolve() {
              return {
                title: '灵泉凝露', glyph: '露',
                text: '你取出玉瓶，接满一瓶灵泉。泉水在瓶中凝成一株半透明的凝露草，灵气氤氲。',
                rewards: { materials: { ninglu: 1 } }
              };
            }
          }
        ]
      }
    ]
  },
  {
    id: 'heifeng',
    name: '黑风林',
    glyph: '林',
    unlockStage: 3,
    days: 3,
    rewardMult: 1.5,
    desc: '古木参天，终年不见日光。林中毒蛛盘踞，黑风寨的散修也常在林边劫道。',
    enemies: [
      {
        key: 'wolfking', name: '黑风狼王', title: '林中之霸', glyph: '王', basic: '利爪',
        stageOffset: 1, hpMult: 0.98, atkMult: 0.90, defMult: 0.66, rewardMult: 1.12,
        skills: [{ name: '黑风爪', mult: 1.58, chance: 0.34 }, { name: '啸月', mult: 0, chance: 0.17, effect: { type: 'shield', ratio: 1.0 } }]
      },
      {
        key: 'spider', name: '噬心毒蛛', title: '林间毒物', glyph: '蛛', basic: '毒牙',
        hpMult: 0.72, atkMult: 0.86, defMult: 0.50,
        skills: [{ name: '毒牙', mult: 1.10, chance: 0.34, effect: { type: 'dot', name: '蛛毒', turns: 2, ratio: 0.28 } }, { name: '扑噬', mult: 1.32, chance: 0.22 }]
      },
      {
        key: 'rogue', name: '黑风寨散修', title: '拦路散修', glyph: '修', basic: '鬼头刀',
        hpMult: 0.82, atkMult: 0.92, defMult: 0.70,
        skills: [{ name: '烈火符', mult: 1.40, chance: 0.30, effect: { type: 'dot', name: '灼烧', turns: 2, ratio: 0.22 } }, { name: '御风步', mult: 0, chance: 0.18, effect: { type: 'shield', ratio: 0.8 } }]
      }
    ],
    drops: [
      { id: 'ninglu', chance: 0.42, min: 1, max: 2 },
      { id: 'chiyang', chance: 0.45, min: 1, max: 1 },
      { id: 'xueling', chance: 0.50, min: 1, max: 2 },
      { id: 'xuanbing', chance: 0.24, min: 1, max: 1 }
    ],
    gearDrops: [
      { id: 'xuantie', chance: 0.035 },
      { id: 'liuyun', chance: 0.032 },
      { id: 'yinling', chance: 0.025 },
      { id: 'qingfeng', chance: 0.020 }
    ],
    discoveries: [
      { text: '你在腐叶下翻出一株血灵芝，芝盖殷红如血，药香扑鼻。', rewards: { materials: { xueling: 1 } } },
      { text: '林间石壁上生着一簇玄冰草，触手生寒。你小心采下两株。', rewards: { materials: { xuanbing: 2 } } },
      { text: '树洞中藏着一只旧储物袋，里面散落着十几枚灵石与一朵赤阳花。', rewards: { stones: 16, materials: { chiyang: 1 } } },
      { text: '你在一处树墩上发现前人刻下的吐纳心得，依言运转周天，气机顺畅了不少。', rewards: { cult: 32 } }
    ],
    events: [
      {
        id: 'heifeng_toll', title: '黑风寨的买路财', glyph: '劫',
        text: '一个满脸横肉的散修从树后转出，手中鬼头刀寒光闪闪：『此山是我开。留下灵石，饶你不死。』',
        choices: [
          {
            label: '破财消灾', hint: '消耗 12 灵石', cost: { type: 'stones', qty: 12 },
            resolve() {
              return {
                title: '破财免灾', glyph: '安',
                text: '你把灵石抛了过去。那人掂了掂，咧嘴一笑，侧身让开了道路。',
                rewards: {}
              };
            }
          },
          {
            label: '拔剑一战', hint: '与黑风寨散修斗法', battle: 'rogue', battleTitle: '黑风寨截道'
          },
          {
            label: '虚张声势', hint: '成则退敌 · 败则动手',
            resolve() {
              const ok = Math.random() < Math.min(0.75, 0.45 + (getPlayerStats().luck - 10) * 0.04);
              if (ok) {
                return {
                  title: '一声惊退', glyph: '威',
                  text: '你目光如剑，缓缓按住剑柄。那散修与你对视片刻，额头竟沁出冷汗，丢下一只钱袋便遁入林中。',
                  rewards: { stones: 22, cult: 12 }
                };
              }
              return {
                title: '虚张声势', glyph: '惊',
                text: '那人眯眼打量你片刻，忽然狞笑：『装神弄鬼！』鬼头刀已当头劈下！',
                battle: 'rogue', battleTitle: '黑风寨截道'
              };
            }
          }
        ]
      },
      {
        id: 'heifeng_lingzhi', title: '古藤血芝', glyph: '芝',
        text: '断崖上，一株血灵芝在古藤间幽幽发亮，芝盖足有巴掌大。一只通体漆黑的蜘蛛伏在藤蔓阴影里，八足轻轻敲击着树皮。',
        choices: [
          {
            label: '强采灵芝', hint: '与噬心毒蛛一战 · 战后必得血灵芝', battle: 'spider', battleTitle: '古藤血芝', battleBonus: { materials: { xueling: 1 } }
          },
          {
            label: '以火驱蛛', hint: '消耗赤阳花 ×1 · 巧取灵芝', cost: { type: 'item', id: 'chiyang', qty: 1 },
            resolve() {
              return {
                title: '火取血芝', glyph: '芝',
                text: '你将赤阳花点燃，掷向古藤。火光与辛辣的烟气惊得毒蛛仓皇后退，你趁机摘下血灵芝，转身便走。',
                rewards: { materials: { xueling: 1 } }
              };
            }
          },
          {
            label: '记下方位离去', hint: '来日再做打算',
            resolve() {
              return {
                title: '来日方长', glyph: '行',
                text: '你默默记下断崖的方位。宝物虽好，也要有命去取。',
                rewards: { cult: 10 }
              };
            }
          }
        ]
      }
    ]
  },
  {
    id: 'luoxing',
    name: '落星谷',
    glyph: '星',
    unlockStage: 6,
    days: 4,
    rewardMult: 2.2,
    desc: '传闻上古有星辰坠于此地，谷中昼夜皆有星辉流转。石傀守谷，妖蛇盘踞，也常有剑修来此悟道。',
    enemies: [
      {
        key: 'golem', name: '石甲傀儡', title: '谷中守卫', glyph: '傀', basic: '石拳',
        hpMult: 1.0, atkMult: 0.82, defMult: 0.95,
        skills: [{ name: '崩山拳', mult: 1.45, chance: 0.30 }, { name: '磐石', mult: 0, chance: 0.20, effect: { type: 'shield', ratio: 1.1 } }]
      },
      {
        key: 'snake', name: '赤鳞妖蛇', title: '星谷妖物', glyph: '蛇', basic: '尾击',
        hpMult: 0.72, atkMult: 0.90, defMult: 0.55,
        skills: [{ name: '赤焰吐息', mult: 1.30, chance: 0.35, effect: { type: 'dot', name: '灼烧', turns: 2, ratio: 0.25 } }]
      },
      {
        key: 'star', name: '星辉精怪', title: '星光所化', glyph: '星', basic: '星芒',
        hpMult: 0.68, atkMult: 0.96, defMult: 0.45,
        skills: [{ name: '星芒', mult: 1.50, chance: 0.38 }]
      },
      {
        key: 'swordguest', name: '白衣剑客', title: '云游剑修', glyph: '客', basic: '平剑',
        eventOnly: true, hpMult: 0.82, atkMult: 0.95, defMult: 0.55,
        skills: [{ name: '流云剑式', mult: 1.48, chance: 0.35 }, { name: '剑意护体', mult: 0, chance: 0.18, effect: { type: 'shield', ratio: 0.9 } }]
      }
    ],
    drops: [
      { id: 'chiyang', chance: 0.40, min: 1, max: 1 },
      { id: 'xueling', chance: 0.45, min: 1, max: 2 },
      { id: 'xuanbing', chance: 0.50, min: 1, max: 2 },
      { id: 'xingyun', chance: 0.40, min: 1, max: 1 }
    ],
    gearDrops: [
      { id: 'liuyun', chance: 0.030 },
      { id: 'yinling', chance: 0.030 },
      { id: 'chixiao', chance: 0.025 },
      { id: 'xuanming', chance: 0.020 },
      { id: 'kunlun', chance: 0.015 }
    ],
    discoveries: [
      { text: '陨坑边散落着几块星陨铁，你挑了一块星辉最亮的收起。', rewards: { materials: { xingyun: 1 } } },
      { text: '谷中有一片星光凝成的湖泊，你在湖边坐了片刻，只觉神清气爽。', rewards: { cult: 78 } },
      { text: '你循着星辉找到一丛玄冰草和一朵赤阳花，一并收入囊中。', rewards: { materials: { xuanbing: 1, chiyang: 1 } } },
      { text: '石缝里卡着一只旧剑匣，匣中虽已无剑，却藏着几十枚灵石。', rewards: { stones: 42 } }
    ],
    events: [
      {
        id: 'luoxing_star', title: '流星坠谷', glyph: '星',
        text: '夜空忽有流星坠入谷中，星辉如雨，落在石上竟发出清越的鸣响。传说引星辉入体可淬炼肉身，只是星力霸道，福祸难料。',
        choices: [
          {
            label: '引星辉淬体', hint: '六成机率成功 · 或可强化根骨',
            resolve() {
              const stats = getPlayerStats();
              const ok = Math.random() < Math.min(0.85, 0.60 + (stats.luck - 10) * 0.02);
              if (ok) {
                return {
                  title: '星辉淬体', glyph: '成',
                  text: '星辉自百会灌入，沿经脉奔涌至四肢百骸。你闷哼一声，只觉得筋骨如被重铸，浑身充满了前所未有的力量。',
                  rewards: { maxHpPct: 0.04, healPct: 1 }
                };
              }
              state.hp = Math.max(1, state.hp - Math.round(stats.maxHp * 0.20));
              return {
                title: '星力反噬', glyph: '伤',
                text: '星力骤然失控，在你经脉中横冲直撞。你忙收功护住心脉，仍被震得气血翻涌，受了些内伤。',
                rewards: {}, customLines: ['气血受损']
              };
            }
          },
          {
            label: '凝神参悟星意', hint: '修为大进 · 或有所悟',
            resolve() {
              const insight = Math.random() < 0.15;
              return {
                title: '星意入梦', glyph: '悟',
                text: insight
                  ? '你闭目静坐，任星辉落在眉心。恍惚间，你看见了星辰生灭、万象轮转，心中似有什么东西悄然破壳。'
                  : '你闭目静坐，任星辉落在眉心。纷乱的念头渐渐沉下去，只剩下呼吸与星光。',
                rewards: { cult: storyCult(0.10, 20), comprehension: insight ? 1 : 0 }
              };
            }
          },
          {
            label: '寻觅星陨铁', hint: '获得星陨铁',
            resolve() {
              return {
                title: '拾星', glyph: '陨',
                text: '你在陨坑边缘仔细翻找，捡到一块仍带着余温的星陨铁。',
                rewards: { materials: { xingyun: 1 } }
              };
            }
          }
        ]
      },
      {
        id: 'luoxing_sword', title: '崖边弃剑', glyph: '剑',
        text: '山崖边坐着一位白衣剑客，膝上横着一柄无鞘长剑。他望着谷中云海，忽然开口：『你说，剑是为何而握？』',
        choices: [
          {
            label: '为护心中所念', hint: '剑心通明 · 修为增长',
            resolve() {
              return {
                title: '剑心通明', glyph: '心',
                text: '白衣剑客怔了怔，随即大笑：『好一个心中所念！』他屈指一弹，一缕剑意没入你的眉心。你只觉灵台清澈，往日滞涩之处豁然贯通。',
                rewards: { cult: storyCult(0.14, 20) }
              };
            }
          },
          {
            label: '为求长生大道', hint: '得赠灵石 · 道心坚定',
            resolve() {
              return {
                title: '各有所执', glyph: '道',
                text: '剑客不置可否，只将一袋灵石推到你面前：『路还长，留着买酒喝吧。』',
                rewards: { stones: 35, cult: storyCult(0.05, 10) }
              };
            }
          },
          {
            label: '不答，只是拔剑', hint: '与他切磋 · 战胜可得赤霄剑', battle: 'swordguest', battleTitle: '崖边问剑', battleBonus: { gear: ['chixiao'] }
          }
        ]
      }
    ]
  },
  {
    id: 'youming',
    name: '幽冥沼泽',
    glyph: '冥',
    unlockStage: 9,
    days: 4,
    rewardMult: 3.2,
    desc: '黑泥没膝，终年弥漫着青灰色瘴气。沼泽之下埋葬着不知多少求道者，也滋养出罕见的幽冥灵花。',
    enemies: [
      {
        key: 'corpse', name: '腐骨尸傀', title: '沼泽行尸', glyph: '尸', basic: '尸爪',
        hpMult: 0.95, atkMult: 0.86, defMult: 0.70,
        skills: [{ name: '尸毒爪', mult: 1.30, chance: 0.35, effect: { type: 'dot', name: '尸毒', turns: 2, ratio: 0.25 } }]
      },
      {
        key: 'ghostspider', name: '幽冥鬼蛛', title: '暗影毒物', glyph: '鬼', basic: '毒螯',
        hpMult: 0.78, atkMult: 0.92, defMult: 0.55,
        skills: [{ name: '缚魂丝', mult: 1.10, chance: 0.30, effect: { type: 'freeze', turns: 2 } }, { name: '噬魂', mult: 1.35, chance: 0.28, effect: { type: 'lifesteal', ratio: 0.35 } }]
      },
      {
        key: 'corpseking', name: '百尸傀王', title: '沼泽凶煞', glyph: '煞', basic: '尸王爪',
        stageOffset: 1, hpMult: 1.12, atkMult: 0.95, defMult: 0.80, rewardMult: 1.12,
        skills: [{ name: '万尸朝宗', mult: 1.60, chance: 0.32 }, { name: '腐骨甲', mult: 0, chance: 0.18, effect: { type: 'shield', ratio: 1.2 } }]
      }
    ],
    drops: [
      { id: 'xueling', chance: 0.40, min: 1, max: 2 },
      { id: 'xuanbing', chance: 0.50, min: 1, max: 2 },
      { id: 'xingyun', chance: 0.35, min: 1, max: 1 },
      { id: 'youming', chance: 0.45, min: 1, max: 1 }
    ],
    gearDrops: [
      { id: 'chixiao', chance: 0.030 },
      { id: 'xuanming', chance: 0.030 },
      { id: 'kunlun', chance: 0.025 },
      { id: 'xuantie', chance: 0.020 }
    ],
    discoveries: [
      { text: '你在枯木根部发现两朵幽蓝的幽冥花，花瓣上凝着细小的露珠。', rewards: { materials: { youming: 2 } } },
      { text: '一具无名残骸旁散落着灵石与星陨铁，你朝残骸行了礼，将遗物收起。', rewards: { stones: 48, materials: { xingyun: 1 } } },
      { text: '沼泽深处有一块青石，你在上面打坐半日，水汽入体，气机反而更加凝练。', rewards: { cult: 180 } }
    ],
    events: [
      {
        id: 'youming_lantern', title: '幽灯引路', glyph: '灯',
        text: '沼泽深处飘来一盏青幽幽的灯笼，灯下似有女子背影，缓缓朝你招手。雾气越来越浓，来时的路已经看不清了。',
        choices: [
          {
            label: '跟随幽灯', hint: '祸福难料 · 或有奇遇',
            resolve() {
              const stats = getPlayerStats();
              const ok = Math.random() < 0.55 + (stats.luck - 10) * 0.02;
              if (ok) {
                return {
                  title: '灯下奇缘', glyph: '缘',
                  text: '你跟着幽灯走了约莫半盏茶工夫，灯笼忽然熄灭，雾中却留下两株开得正盛的幽冥花。',
                  rewards: { materials: { youming: 2 } }
                };
              }
              state.hp = Math.max(1, state.hp - Math.round(stats.maxHp * 0.15));
              return {
                title: '鬼打墙', glyph: '迷',
                text: '你跟着灯火兜兜转转，猛然惊觉自己竟回到了原地。那灯笼化作一张惨白的鬼脸冲你一笑，你气血一阵翻涌。',
                rewards: {}, customLines: ['气血受损']
              };
            }
          },
          {
            label: '以灵石布阵破雾', hint: '消耗 15 灵石 · 安全离开', cost: { type: 'stones', qty: 15 },
            resolve() {
              return {
                title: '一剑破妄', glyph: '破',
                text: '你并指为剑，一道凛冽剑意斩入浓雾。雾中传来一声凄厉尖啸，幽灯碎散，前路重现。你回望了一眼，捡起地上散落的几块灵石。',
                rewards: { stones: 25 }
              };
            }
          },
          {
            label: '默诵清心诀', hint: '原地不动 · 修为微增',
            resolve() {
              return {
                title: '心不动，则不伤', glyph: '定',
                text: '你闭上眼，任那灯火如何引诱，只是默诵清心诀。良久，四周重归寂静，你的道心又坚定了一分。',
                rewards: { cult: storyCult(0.07, 10) }
              };
            }
          }
        ]
      },
      {
        id: 'youming_corpse', title: '古尸遗物', glyph: '尸',
        text: '一具修士古尸半陷在淤泥里，腰间储物袋鼓鼓囊囊，指间还攥着一枚幽光流转的玉简。尸身周围，隐隐有黑气缠绕。',
        choices: [
          {
            label: '取走储物袋', hint: '得灵石 · 或惊动尸傀',
            resolve() {
              const risky = Math.random() < 0.40;
              if (!risky) {
                return {
                  title: '死者遗泽', glyph: '财',
                  text: '你小心地解下储物袋，又取走玉简。古尸没有半分异动。袋中灵石尚存，玉简上刻着一篇粗浅的炼气心得。',
                  rewards: { stones: 40, cult: storyCult(0.06) }
                };
              }
              return {
                title: '黑气骤起', glyph: '惊',
                text: '你的指尖刚碰到储物袋，古尸猛地睁开双眼！黑气翻涌间，腐朽的利爪已朝你抓来！',
                battle: 'corpse', battleTitle: '古尸惊变', battleBonus: { stones: 30 }
              };
            }
          },
          {
            label: '超度亡魂', hint: '耗时 1 日 · 修为增长',
            resolve() {
              state.day += 1;
              return {
                title: '尘归尘', glyph: '渡',
                text: '你盘膝坐下，念了一卷往生咒。黑气渐渐散去，古尸的眉眼舒展开来，化作飞灰。你似有所感，气机又圆融了几分。',
                rewards: { cult: storyCult(0.09, 15) }
              };
            }
          },
          {
            label: '绕道而行', hint: '不惹是非',
            resolve() {
              return {
                title: '明哲保身', glyph: '行',
                text: '你绕开古尸，继续前行。修行路上，并非每一份机缘都要攥在手里。',
                rewards: {}
              };
            }
          }
        ]
      }
    ]
  },
  {
    id: 'yunmeng',
    name: '云梦泽',
    glyph: '泽',
    unlockStage: 13,
    days: 5,
    rewardMult: 4.6,
    desc: '烟波浩渺，水天一色。泽心千年灵莲吞吐月华，水底有蛟龙潜游，雾中时闻琴音。',
    enemies: [
      {
        key: 'dragon', name: '碧鳞水蛟', title: '云梦水兽', glyph: '蛟', basic: '水刃',
        stageOffset: 1, hpMult: 1.08, atkMult: 0.93, defMult: 0.70, rewardMult: 1.12,
        skills: [{ name: '翻江倒海', mult: 1.55, chance: 0.34 }, { name: '寒潭吐息', mult: 1.15, chance: 0.25, effect: { type: 'freeze', turns: 2 } }]
      },
      {
        key: 'turtle', name: '黑水玄龟', title: '万年老龟', glyph: '龟', basic: '重水',
        hpMult: 1.25, atkMult: 0.80, defMult: 1.05,
        skills: [{ name: '玄水护体', mult: 0, chance: 0.25, effect: { type: 'shield', ratio: 1.3 } }, { name: '重水压顶', mult: 1.35, chance: 0.25 }]
      },
      {
        key: 'mist', name: '雾隐妖修', title: '水泽散妖', glyph: '雾', basic: '碧波刃',
        hpMult: 0.85, atkMult: 0.96, defMult: 0.60,
        skills: [{ name: '摄魂雾', mult: 1.15, chance: 0.30, effect: { type: 'freeze', turns: 2 } }, { name: '碧波刃', mult: 1.50, chance: 0.30 }]
      }
    ],
    drops: [
      { id: 'xuanbing', chance: 0.40, min: 1, max: 2 },
      { id: 'xingyun', chance: 0.35, min: 1, max: 1 },
      { id: 'youming', chance: 0.50, min: 1, max: 2 },
      { id: 'qiannianlian', chance: 0.35, min: 1, max: 1 },
      { id: 'xingchen', chance: 0.20, min: 1, max: 1 }
    ],
    gearDrops: [
      { id: 'zhuxing', chance: 0.028 },
      { id: 'taiyi', chance: 0.025 },
      { id: 'qiankun', chance: 0.025 },
      { id: 'chixiao', chance: 0.020 }
    ],
    discoveries: [
      { text: '泽畔浅滩上，一株千年莲静静绽放，你看守了半日，才小心采下一片莲瓣。', rewards: { materials: { qiannianlian: 1 } } },
      { text: '你在雾气中捡到几粒星辰砂，砂粒在掌心流转着微弱星辉。', rewards: { materials: { xingchen: 1 } } },
      { text: '一叶扁舟停在芦苇深处，舟中无人，只留下一壶灵茶与一册手札。你读罢手札，若有所得。', rewards: { cult: 850 } },
      { text: '水边漂来一截雷击木，木心凝结着两朵幽冥花，你一并收起。', rewards: { materials: { youming: 2 } } }
    ],
    events: [
      {
        id: 'yunmeng_lotus', title: '千年莲台', glyph: '莲',
        text: '泽心一株千年灵莲亭亭玉立，花瓣开合间吞吐着月华。莲台之下，一头黑水玄龟缓缓睁开了眼睛，涟漪一圈圈荡开。',
        choices: [
          {
            label: '摘取千年莲', hint: '与黑水玄龟一战 · 战后必得千年莲', battle: 'turtle', battleTitle: '莲台夺宝', battleBonus: { materials: { qiannianlian: 1 } }
          },
          {
            label: '观莲悟道', hint: '耗时 1 日 · 修为大进',
            resolve() {
              state.day += 1;
              return {
                title: '一花一世界', glyph: '悟',
                text: '你在莲台前静坐一日，看花瓣开合、露珠生灭。天地间最细微的声响都清晰起来，你的呼吸与湖面涟漪渐渐合为同一节拍。',
                rewards: { cult: storyCult(0.11, 30) }
              };
            }
          },
          {
            label: '取莲叶灵露', hint: '回复气血 · 得灵材',
            resolve() {
              return {
                title: '灵露洗尘', glyph: '露',
                text: '你以玉瓶接了几滴莲叶上的灵露，一饮而尽，全身经脉如沐春雨。又采了两株泽畔的凝露草，才转身离去。',
                rewards: { healPct: 1, materials: { ninglu: 2 } }
              };
            }
          }
        ]
      },
      {
        id: 'yunmeng_qin', title: '雾中琴音', glyph: '琴',
        text: '雾气深处传来一阵琴声，清越如泉水击石。琴音时远时近，仿佛在邀请你循声而去。',
        choices: [
          {
            label: '驻足聆听', hint: '静心悟道 · 修为增长',
            resolve() {
              const insight = Math.random() < 0.20;
              return {
                title: '知音', glyph: '音',
                text: insight
                  ? '琴声渐入佳境，你忽然听出了弦外之音：那是一个修士对天地的追问。你心头剧震，若有所悟。'
                  : '一曲终了，余音绕泽不绝。你闭上眼睛，觉得连日来的疲惫都被琴声洗去了。',
                rewards: { cult: storyCult(0.08, 20), comprehension: insight ? 1 : 0 }
              };
            }
          },
          {
            label: '循声寻访', hint: '或有赠礼 · 或有凶险',
            resolve() {
              const stats = getPlayerStats();
              const ok = Math.random() < 0.55 + (stats.luck - 10) * 0.02;
              if (ok) {
                return {
                  title: '琴主赠药', glyph: '缘',
                  text: '雾散处，一位白发琴修盘坐石上。他打量你片刻，笑道：『心性不错。』说罢抛来一只玉瓶，转身踏波而去。',
                  rewards: { consumables: { pojing: 1 } }
                };
              }
              state.hp = Math.max(1, state.hp - Math.round(stats.maxHp * 0.12));
              return {
                title: '琴音杀机', glyph: '险',
                text: '琴音骤然拔高，化作万千无形音刃！你急忙封住听觉，退出百丈，仍被震得耳膜生疼、气血翻涌。',
                rewards: {}, customLines: ['气血受损']
              };
            }
          },
          {
            label: '掩耳疾行', hint: '不闻不问',
            resolve() {
              return {
                title: '心无旁骛', glyph: '行',
                text: '你捂住耳朵，加快脚步。走出很远，那琴声才渐渐消失在雾里。',
                rewards: {}
              };
            }
          }
        ]
      }
    ]
  },
  {
    id: 'kunwu',
    name: '昆吾遗迹',
    glyph: '墟',
    unlockStage: 17,
    days: 5,
    rewardMult: 6.5,
    desc: '上古剑宗昆吾的断壁残垣。剑痕犹在，剑意未消，残魂与石将守着不为人知的传承。',
    enemies: [
      {
        key: 'swordspirit', name: '残剑剑灵', title: '昆吾剑意', glyph: '灵', basic: '剑气',
        stageOffset: 1, hpMult: 1.05, atkMult: 1.0, defMult: 0.65, rewardMult: 1.12,
        skills: [{ name: '断岳斩', mult: 1.65, chance: 0.35 }, { name: '剑意护体', mult: 0, chance: 0.18, effect: { type: 'shield', ratio: 1.0 } }]
      },
      {
        key: 'stonegeneral', name: '守墓石将', title: '遗迹守卫', glyph: '将', basic: '石戟',
        hpMult: 1.25, atkMult: 0.88, defMult: 1.0,
        skills: [{ name: '镇岳戟', mult: 1.50, chance: 0.32 }, { name: '铁壁', mult: 0, chance: 0.20, effect: { type: 'shield', ratio: 1.2 } }]
      },
      {
        key: 'remnant', name: '昆吾残魂', title: '上古剑修', glyph: '魂', basic: '残魂剑',
        hpMult: 0.90, atkMult: 1.04, defMult: 0.60,
        skills: [{ name: '残魂剑气', mult: 1.40, chance: 0.32, effect: { type: 'dot', name: '剑气', turns: 2, ratio: 0.30 } }, { name: '夺舍', mult: 1.25, chance: 0.25, effect: { type: 'lifesteal', ratio: 0.4 } }]
      }
    ],
    drops: [
      { id: 'youming', chance: 0.35, min: 1, max: 2 },
      { id: 'qiannianlian', chance: 0.40, min: 1, max: 1 },
      { id: 'xingchen', chance: 0.50, min: 1, max: 2 },
      { id: 'xingyun', chance: 0.30, min: 1, max: 1 }
    ],
    gearDrops: [
      { id: 'zhuxing', chance: 0.035 },
      { id: 'taiyi', chance: 0.030 },
      { id: 'qiankun', chance: 0.030 },
      { id: 'wuji', chance: 0.015 },
      { id: 'huntian', chance: 0.012 },
      { id: 'zhoutian', chance: 0.010 }
    ],
    discoveries: [
      { text: '断壁下埋着半截剑匣，匣中星辰砂仍熠熠生辉。', rewards: { materials: { xingchen: 1 } } },
      { text: '你在剑冢前静立半日，看万千残剑指向苍穹，胸中似有剑气激荡。', rewards: { cult: 3200 } },
      { text: '一株千年莲从石缝中探出头来，莲叶上凝着两朵幽冥花。', rewards: { materials: { qiannianlian: 1, youming: 2 } } },
      { text: '遗迹角落里躺着几件破碎法宝，你从中拣出几块星陨铁与一袋灵石。', rewards: { stones: 150, materials: { xingyun: 2 } } }
    ],
    events: [
      {
        id: 'kunwu_sword', title: '残剑留影', glyph: '剑',
        text: '遗迹深处，一柄断剑斜插在青石之中。剑身早已锈蚀，剑意却不曾消散。你靠近时，一道白衣虚影自剑中浮现，朝你微微颔首。',
        choices: [
          {
            label: '拔剑一战', hint: '与残剑剑灵一战 · 可获斩星剑', battle: 'swordspirit', battleTitle: '残剑问道', battleBonus: { gear: ['zhuxing'], stones: 100 }
          },
          {
            label: '以神识参悟', hint: '耗时 1 日 · 修为大进',
            resolve() {
              state.day += 1;
              return {
                title: '剑意入心', glyph: '悟',
                text: '你盘坐在断剑前，以神识轻轻触碰那道剑意。刹那间，万剑齐鸣之声响彻识海，你对剑道的理解又深了一层。',
                rewards: { cult: storyCult(0.10, 30) }
              };
            }
          },
          {
            label: '祭拜离去', hint: '道心微宁',
            resolve() {
              return {
                title: '敬而远之', glyph: '敬',
                text: '你朝断剑郑重一拜，转身离去。前辈的剑意，留待有缘人罢。',
                rewards: { cult: storyCult(0.04, 10) }
              };
            }
          }
        ]
      },
      {
        id: 'kunwu_gate', title: '石门三问', glyph: '门',
        text: '一扇布满剑痕的石门拦住去路，门上刻着三行古字：『修仙者，所修为何？』门上三处凹槽，分别刻着『心』『力』『寿』。',
        choices: [
          {
            label: '按『心』字', hint: '修心 · 修为大进',
            resolve() {
              return {
                title: '修心', glyph: '心',
                text: '你按下『心』字。石门轰然洞开，门后飘出一缕精纯灵气，没入你的眉心。修仙先修心，心明则道明。',
                rewards: { cult: storyCult(0.10, 30) }
              };
            }
          },
          {
            label: '按『力』字', hint: '修力 · 与守墓石将一战', battle: 'stonegeneral', battleTitle: '守墓石将', battleBonus: { stones: 80 }
          },
          {
            label: '按『寿』字', hint: '修寿 · 回复气血，寿元微增',
            resolve() {
              return {
                title: '修寿', glyph: '寿',
                text: '你按下『寿』字。石门并未开启，却有一道温润流光自门缝溢出，将你的气血尽数补满。',
                rewards: { healPct: 1, lifeBonus: 2 }
              };
            }
          }
        ]
      }
    ]
  },
  {
    id: 'tianxu',
    name: '天墟',
    glyph: '墟',
    unlockStage: 21,
    days: 6,
    rewardMult: 10.0,
    desc: '大地尽头的荒芜古战场。天穹裂开缝隙，域外天魔与太古战魂徘徊不去，星辰砂散落如尘。',
    enemies: [
      {
        key: 'demon', name: '域外天魔', title: '天墟魔物', glyph: '魔', basic: '魔爪',
        stageOffset: 1, hpMult: 1.12, atkMult: 1.06, defMult: 0.68, rewardMult: 1.12,
        skills: [{ name: '天魔爪', mult: 1.55, chance: 0.33 }, { name: '心魔低语', mult: 1.10, chance: 0.24, effect: { type: 'freeze', turns: 2 } }, { name: '魔气噬体', mult: 1.30, chance: 0.22, effect: { type: 'lifesteal', ratio: 0.4 } }]
      },
      {
        key: 'voidbeast', name: '虚空噬兽', title: '吞噬万物', glyph: '虚', basic: '吞噬',
        hpMult: 1.18, atkMult: 0.98, defMult: 0.80,
        skills: [{ name: '虚空吞噬', mult: 1.60, chance: 0.32, effect: { type: 'lifesteal', ratio: 0.35 } }]
      },
      {
        key: 'warspirit', name: '太古战魂', title: '不灭战意', glyph: '战', basic: '长戈',
        hpMult: 1.05, atkMult: 1.10, defMult: 0.70,
        skills: [{ name: '太古战诀', mult: 1.70, chance: 0.35 }, { name: '战意燃烧', mult: 0, chance: 0.20, effect: { type: 'shield', ratio: 1.1 } }]
      }
    ],
    drops: [
      { id: 'qiannianlian', chance: 0.45, min: 1, max: 2 },
      { id: 'xingchen', chance: 0.60, min: 1, max: 2 },
      { id: 'youming', chance: 0.35, min: 1, max: 2 },
      { id: 'xingyun', chance: 0.30, min: 1, max: 2 }
    ],
    gearDrops: [
      { id: 'wuji', chance: 0.028 },
      { id: 'huntian', chance: 0.028 },
      { id: 'zhoutian', chance: 0.028 },
      { id: 'zhuxing', chance: 0.020 },
      { id: 'qiankun', chance: 0.020 },
      { id: 'taiyi', chance: 0.015 }
    ],
    discoveries: [
      { text: '虚空裂缝边凝结出两粒星辰砂，你伸手拂下，指尖一片冰凉。', rewards: { materials: { xingchen: 2 } } },
      { text: '你在古战场遗址中发现一株千年莲，它竟扎根于星辰砂中，逆势而生。', rewards: { materials: { qiannianlian: 1, xingchen: 1 } } },
      { text: '残破的战旗在风中猎猎作响，你握住旗杆的瞬间，无数厮杀画面涌入识海。', rewards: { cult: 8000 } },
      { text: '一具天外陨落的傀儡残骸中，还留着几块星陨铁和上百枚灵石。', rewards: { stones: 260, materials: { xingyun: 2 } } }
    ],
    events: [
      {
        id: 'tianxu_rift', title: '虚空裂隙', glyph: '虚',
        text: '天墟深处裂开一道幽暗的缝隙，缝隙那头隐约有星辰沉浮、宫阙倾颓。一股精纯得近乎蛮横的灵气从中涌出。',
        choices: [
          {
            label: '探入裂隙', hint: '大机缘 · 大凶险',
            resolve() {
              const stats = getPlayerStats();
              const ok = Math.random() < 0.50 + (stats.luck - 10) * 0.02;
              if (ok) {
                return {
                  title: '虚空遗珍', glyph: '缘',
                  text: '你以护体真气裹住全身，一步踏入裂隙。下一刻，你被一股柔和的力量推出，怀中却多了几粒星辰砂和一株千年莲。',
                  rewards: { materials: { xingchen: 2, qiannianlian: 1 } }
                };
              }
              return {
                title: '天魔窥伺', glyph: '魔',
                text: '裂隙深处，一双猩红的眼睛骤然睁开！一尊域外天魔顺着你的气息降临，魔气如潮水般涌来！',
                battle: 'demon', battleTitle: '裂隙惊变'
              };
            }
          },
          {
            label: '引灵气入体', hint: '修为大进',
            resolve() {
              return {
                title: '虚空吐纳', glyph: '纳',
                text: '你在裂隙前盘膝而坐，小心地引动那股精纯灵气。周天运转间，修为如潮水般上涨。',
                rewards: { cult: storyCult(0.09, 40) }
              };
            }
          },
          {
            label: '封住裂隙离开', hint: '稳妥 · 微薄灵石',
            resolve() {
              return {
                title: '止步于前', glyph: '稳',
                text: '你打出几道禁制，封住裂隙，又在附近捡了几块被灵气冲刷出的灵石才离开。',
                rewards: { stones: 60 }
              };
            }
          }
        ]
      },
      {
        id: 'tianxu_war', title: '太古战魂', glyph: '战',
        text: '荒原尽头，一尊身披残甲的虚影背对着你，手中长戈指向苍穹。战意如实质般压来，你的呼吸都为之一滞。',
        choices: [
          {
            label: '迎战', hint: '与太古战魂一战 · 可得星辰砂', battle: 'warspirit', battleTitle: '战魂试炼', battleBonus: { materials: { xingchen: 2 } }
          },
          {
            label: '以战意淬心', hint: '耗时 1 日 · 修为与悟性',
            resolve() {
              state.day += 1;
              const insight = Math.random() < 0.25;
              return {
                title: '战意淬心', glyph: '战',
                text: insight
                  ? '你没有拔剑，只是迎着那战意站了一日。膝盖在发抖，脊背却越来越直。战魂消散前，似乎朝你点了点头。'
                  : '你在战意中站了一日，几次想要退缩，最终还是咬牙坚持下来。气机在压力下凝练了几分。',
                rewards: { cult: storyCult(0.08, 30), comprehension: insight ? 1 : 0 }
              };
            }
          },
          {
            label: '躬身一礼后离开', hint: '心存敬畏',
            resolve() {
              return {
                title: '敬畏', glyph: '敬',
                text: '你朝那道虚影郑重一礼，绕道而行。战魂没有回头，长戈依旧指着苍穹。',
                rewards: { cult: storyCult(0.03, 10) }
              };
            }
          }
        ]
      }
    ]
  }
];

/* =====================================================================
   黃光值班大作戰 v2.0.0 — 全域常數、去識別化文案、角色/配件/成就設定
   ===================================================================== */

export const APP_VERSION = 'v0.77';
export const MACHINE_NAME = '黃光一號';
export const MIGRATION_COMPENSATION_COINS = 850; // 方案 B：兩次五連抽額度

export const GAME_RULES = {
  STANDARD_DURATION: 90,          // 1:30
  DEFAULT_MG_TIME: 5.0,           // 基本小遊戲限時 5 秒
  CLEAN_25_MG_TIME: 7.0,          // 25 選 5 控片放寬至 7 秒
  DREAM_IDLE_SECONDS: 10,         // 主畫面發呆 10 秒進夢境
  SWIPE_DISMISS_PX: 34,           // 干擾彈窗左右拖曳門檻
  BASE_REBOOT_CHANCE: 0.55,       // 預設重開機成功率
  REBOOT_SPAM_THRESHOLD: 4,       // 短時間連按觸發 LONG DOWN
  CLEAR_COINS: 100,               // 成功下哨給幣
  FAIL_COINS: 20,                 // 失敗保底幣
  ENDLESS_COINS: 0,               // 無盡模式 0 幣
  GACHA_SINGLE_COST: 100,
  GACHA_FIVE_COST: 425,           // 五連抽 85 折
  BLINDBOX_SINGLE_COST: 180,       // 免費券用完可花遊戲幣
  MAX_CHAR_STARS: 5,
  DUP_MAX_STAR_REBATE: 50         // 滿星重複抽到退幣
};

export function crewTier(c) {
  if (c.defaultUnlocked) return null;
  return c.tier || (c.getSkillStats(1).autoPassIds ? 'UR' : ['atu','yige'].includes(c.id) ? 'N' : ['ada','ahan','dakoa'].includes(c.id) ? 'R' : 'SR');
}

export const CREW_GACHA = {
  tiers: { UR: 10, SR: 15, R: 20, N: 25 },
  suit: 20, cs: 10,
  pity: { character: 4, sr: 20, ur: 50 }
};

export const COPY = {
  START_BTN: '你能撐過這個班嗎',
  CLEAR_TITLE: '成功下哨',
  REST_ART_LINE: '辛苦了 又值了一天班 趕快去刷餐',
  MUSIC_UNLOCK: '點擊開啟音樂',
  DREAM_BURGER: '無塵室也可以吃漢堡',
  DREAM_WAKE: '原來是夢啊……',
  RESIGN_RETURN: '開玩笑的，回去刷卡',
  QUIT_DD_PROMPT: '要不要我教你修機',
  MAE_ZERO_FAIL: 'EE 不用做事嗎？',
  MEAL_FAIL: '出不了 fab 吃飯',
  CHARITY_FAIL: '漲價了，愛心也要漲價'
};

export const GRADES = [
  { grade: 'O',  min: 60000, label: '頂天考績！黃光守護神' },
  { grade: 'S+', min: 30000, label: '紅人等級，分紅可期' },
  { grade: 'S',  min: 12000,  label: '穩健下哨，標準表現' },
  { grade: 'S-', min: 4000,  label: '勉強撐過，明天繼續' },
  { grade: 'I',  min: 0,     label: '考績亮紅燈，需再檢討' }
];

export function evaluateGrade(score, cleared) {
  if (!cleared || score < 4000) return GRADES[4];
  for (const g of GRADES) {
    if (score >= g.min) return g;
  }
  return GRADES[4];
}

/* ==================== 8 位 3D 角色設定 ==================== */
export const CHARACTERS = [
  {
    id: 'rookie',
    name: '菜鳥汪汪',
    species: '基礎汪汪',
    modelType: 'dog_basic',
    furColor: '#d9a066',
    earColor: '#9c6633',
    defaultUnlocked: true,
    voiceType: 'bark',
    skillName: '菜鳥精神',
    getSkillStats(stars = 1) {
      return { text: '基礎角色，無額外加成（專心靠實力撐班）' };
    },
    quotes: [
      '請問黃光一號的開關在哪裡？',
      '學長說有事就先看 SOP...',
      '剛報到就要獨立值班嗎？',
      '我只是隻剛進廠的小狗勾！'
    ]
  },
  {
    id: 'ahuang',
    name: '阿黃',
    species: '台灣土狗',
    modelType: 'dog_tw',
    furColor: '#c98a3b',
    earColor: '#5c3a14',
    defaultUnlocked: false,
    voiceType: 'bark',
    skillName: '無視雜訊',
    getSkillStats(stars = 1) {
      const interval = Math.max(12, 20 - (stars - 1) * 2);
      return {
        autoClearDistSec: interval,
        text: `每 ${interval} 秒自動消除彈出的干擾來電`
      };
    },
    quotes: [
      '牛馬上班囉，今天也要微笑喔。',
      '機台不會背叛你，但 Alarm 會。',
      '只要撐到下班，就又賺了一天。',
      '黃光底下，人人都是修機俠。'
    ]
  },
  {
    id: 'wang',
    name: '旺哥',
    species: '鬥牛汪汪',
    modelType: 'bulldog',
    furColor: '#a67c52',
    earColor: '#4f3622',
    defaultUnlocked: false,
    voiceType: 'bark_low',
    skillName: '硬撐護體',
    getSkillStats(stars = 1) {
      const pauseSec = +(1.0 + (stars - 1) * 0.25).toFixed(2);
      return {
        comboPauseAvlSec: pauseSec,
        text: `連擊成功時，暫停妥善率下降 ${pauseSec} 秒`
      };
    },
    quotes: [
      '這點 Alarm 算什麼，撐住！',
      '不要問我累不累，看 AVL 就知道。',
      '再修完這顆我就去裝水。',
      '鬥牛汪汪字典裡沒有 LONG DOWN！'
    ]
  },
  {
    id: 'rong',
    name: '榮哥',
    species: '劍龍・兩個孩子的爸',
    modelType: 'stegosaurus',
    furColor: '#4f9d69',
    earColor: '#f59e0b',
    defaultUnlocked: false,
    voiceType: 'dino',
    skillName: '老鳥分紅學',
    getSkillStats(stars = 1) {
      const mult = +(1.5 + (stars - 1) * 0.15).toFixed(2);
      return {
        coinMultiplier: mult,
        text: `結算獲得扭蛋幣 ×${mult} 倍`
      };
    },
    quotes: [
      '老闆又找我了，好煩喔。',
      '你覺得人生的意義是什麼？',
      'ㄟ你是不是在髂？我們不是麻吉嗎？',
      '兩個小孩昨晚輪流醒，我現在只想睡覺。',
      '下班還有第二班，回家顧小孩啦。'
    ]
  },
  {
    id: 'ayou',
    name: '阿祐',
    species: '黃金汪汪',
    modelType: 'golden',
    furColor: '#ecc06b',
    earColor: '#c99334',
    defaultUnlocked: false,
    voiceType: 'bark',
    skillName: '救火神速',
    getSkillStats(stars = 1) {
      const extraSec = +(3.0 + (stars - 1) * 0.5).toFixed(1);
      return {
        alarmRateMult: 1.18,
        extraMgSec: extraSec,
        text: `Alarm 產出變快，但每關限時 +${extraSec} 秒`
      };
    },
    quotes: [
      '好想去越南玩',
      '值班好躁',
      '敲鍵盤',
      'ㄟ你不覺得這裏很煩嗎',
      '我要去救火'
    ]
  },
  {
    id: 'acheng',
    name: '阿程',
    species: '大眼汪汪',
    modelType: 'snoopy_dog',
    furColor: '#f8fafc',
    earColor: '#1e293b',
    defaultUnlocked: false,
    voiceType: 'bark_high',
    skillName: '超速阿程',
    getSkillStats(stars = 1) {
      const randomPassPct = (stars - 1) * 4;
      const extra = randomPassPct > 0 ? `；其他關卡 ${randomPassPct}% 機率秒過` : '';
      return {
        autoPassIds: ['ovl_adjust', 'filter_wafer'],
        randomAutoPassRate: randomPassPct / 100,
        text: `遇「OVL 調整 / 濾除髒控片」觸發超速阿程直接成功${extra}`
      };
    },
    quotes: [
      '吃素有益身心，修機手速自然快！',
      '這兩關我秒解，準備打卡下班囉～',
      '今天餐廳有素的嗎？趕著去刷餐！',
      '不殺生，只殺 Alarm！'
    ]
  },
  {
    id: 'adu',
    name: '阿嘟',
    species: '犀牛',
    modelType: 'rhino',
    furColor: '#7c8594',
    earColor: '#cbd5e1',
    defaultUnlocked: false,
    voiceType: 'rhino',
    skillName: '犀牛衝鋒',
    getSkillStats(stars = 1) {
      const scoreMult = +(1.5 + (stars - 1) * 0.1).toFixed(2);
      return {
        difficultyMult: 1.12,
        scoreMultiplier: scoreMult,
        text: `難度上升微幅變快，但最終分數 ×${scoreMult}`
      };
    },
    quotes: [
      '史嘟',
      '嘟嘟嘟什麼嘟',
      '嘟起來！分數給我飆上去！',
      '難度高一點才夠刺激，史嘟！'
    ]
  },
  {
    id: 'snorlax',
    name: '愛睏同事',
    species: '愛睏人類',
    modelType: 'snorlax_human',
    furColor: '#f5d0b5',
    earColor: '#58464a',
    defaultUnlocked: false,
    voiceType: 'yawn',
    skillName: '佛系重開機',
    getSkillStats(stars = 1) {
      const chance = Math.min(80, 60 + (stars - 1) * 5);
      return {
        rebootChance: chance / 100,
        immuneLongDown: true,
        text: `重開機成功率提升至 ${chance}%，且免疫 LONG DOWN`
      };
    },
    quotes: [
      '對啊對啊',
      '嗯嗯好喔，先重開機看看。',
      '好想睡覺喔...對啊對啊。',
      '沒事啦，重開治百病。'
    ]
  },
  {
    id:'atu', name:'凸槌阿塗', species:'資深值班員',modelType:'veteran',furColor:'#efbd96',earColor:'#726567',
    defaultUnlocked:false,voiceType:'yawn',skillName:'資深直覺',
    getSkillStats(stars = 1){
      const sec = Math.max(12, 20 - (stars - 1) * 2);
      const okPct = Math.min(92, 78 + (stars - 1) * 4);
      return { atuAutoSec: sec, atuSuccessRate: okPct / 100, text: `每 ${sec} 秒憑直覺自動解 1 個警報（${okPct}% 成功，失手凸槌扣 5% 妥善率）` };
    },
    quotes:['阿塗在這裡的時候，這台還沒搬進來咧。','阿塗記得是按這顆……欸，等一下！','問阿塗喔？阿塗年資很深而已啦。','阿塗剛剛有存檔……有吧？','阿塗沒有凸槌，是它換位置了。']
  },
  {
    id:'dakoa',name:'大摳仔',species:'資深值班員',modelType:'dispatcher',furColor:'#efb289',earColor:'#3b3034',
    defaultUnlocked:false,voiceType:'yawn',skillName:'這個叫 MAE 做',
    getSkillStats(stars = 1){
      const startMae = 1 + Math.floor((stars - 1) / 2);
      const maeHeal = 4 + (stars - 1) * 2;
      return { startMae, maeHeal, text: `開場自帶 ${startMae} 個 Call MAE，且 Call MAE 額外回復 ${maeHeal}% 妥善率` };
    },
    quotes:['這個叫 MAE 做就好。','MAE 喔？順路過來一下，對，還是我。','不是我不修，是 MAE 比較熟。','這個我知道怎麼處理。電話拿來。','你先不要動，我剛剛有叫 MAE 了。']
  },
  {
    id:'ada',name:'雷包新人阿達',species:'馬爾濟斯',modelType:'maltese',furColor:'#fffaf2',earColor:'#efe4d7',
    defaultUnlocked:false,voiceType:'bark_high',skillName:'新人光環',
    getSkillStats(stars = 1){
      const shield = 1 + Math.floor((stars - 1) / 2);
      const keepComboOnShield = stars >= 3;
      return { shield, keepComboOnShield, text: `每班抵銷 ${shield} 次小關卡失敗${keepComboOnShield ? '，並保留 Combo' : '（3★ 起可保留 Combo）'}` };
    },
    quotes:['學長，我可以再問最後一個問題嗎？','那個……我好像按到兩次。','我有記在筆記本！筆記本呢？','剛剛那個紅燈，本來就有嗎？','學長你先不要下班好不好？']
  },
  {
    id:'alin',name:'阿霖',species:'草帽貓',modelType:'tabby',furColor:'#f3b267',earColor:'#ba6739',
    defaultUnlocked:false,voiceType:'purr',skillName:'巨集大師',
    getSkillStats(stars = 1){
      const randPct = (stars - 1) * 4;
      const extra = randPct > 0 ? `；其他關卡 ${randPct}% 機率巨集秒過` : '';
      return { autoPassIds:['mail','test_setting'], autoName:'巨集大師', randomAutoPassRate: randPct / 100, text: `寄出支援信、TEST 設定自動通過${extra}` };
    },
    quotes:['慢慢來，我陪你看一次。','這封信我幫你寄好了，喝口水吧。','TEST 我寫好巨集了，你下次也可以用。','沒事，第一次大家都會緊張。','你先去吃飯，剩下的我來。']
  },
  {
    id:'ahan',name:'背鍋俠阿翰',species:'柴汪汪',modelType:'shiba',furColor:'#d47a38',earColor:'#9a481d',
    defaultUnlocked:false,voiceType:'bark',skillName:'齁阿翰你很誇張ㄝ',
    getSkillStats(stars = 1){
      const startHeal = 2 + Math.floor((stars - 1) / 2);
      const healAmount = 28 + (stars - 1) * 4;
      return { startHeal, healAmount, text: `開場自帶 ${startHeal} 個補血道具，且分紅補血提升至 +${healAmount}%` };
    },
    quotes:['齁阿翰你很誇張ㄝ！好啦好啦，我扛！','鍋給我，你去刷餐。','沒事，這班還救得回來！','我肩膀很寬，這點小事交給我。','再一鍋？可以啊，剛好湊一組。']
  },
  {
    id:'yige',name:'義哥',species:'臘腸狗',modelType:'dachshund',furColor:'#8c492d',earColor:'#4e2b25',
    defaultUnlocked:false,voiceType:'bark_low',skillName:'義哥口頭禪',
    getSkillStats(stars = 1){
      const delaySec = +(3.5 + (stars - 1) * 1.5).toFixed(1);
      const bonusPts = 150 * stars;
      return { yigeDelaySec: delaySec, yigeBonusPts: bonusPts, text: `每達 5 連擊延後干擾來電 ${delaySec} 秒，並額外 +${bonusPts} 分，齁。` };
    },
    quotes:['我跟你講齁，這台要有耐心。','齁，才剛坐下就叫。','你齁，交接要講清楚啦。','這個齁，我昨天就有說了齁。','齁，下班一起去吃麵啦！']
  },
  {
    id:'axuan', name:'阿軒', species:'無尾熊', modelType:'koala_custom', furColor:'#719fc4',earColor:'#568db9',
    defaultUnlocked:false, voiceType:'yawn', tier:'UR', skillName:'刷餐速通',
    getSkillStats(stars=1){
      const other=Math.max(0,Math.min(16,(stars-1)*4));
      return {autoPassIds:['scan_rbi','clean_reticle'],autoName:'刷餐速通',randomAutoPassRate:other/100,text:`掃 RBI、清光罩直接成功${other?'；其他關卡 '+other+'% 機率秒過':''}`};
    },
    quotes:['走啊刷餐','這周有新甜點ㄝ','先把光罩處理完，我要去看甜點。','躺著能修的，就不要站著修。']
  },
  {
    id:'asen',name:'阿森',species:'三花貓',modelType:'calico_custom',furColor:'#f5e7d5',earColor:'#c78349',
    defaultUnlocked:false,voiceType:'purr',tier:'UR',skillName:'光路責任制',
    getSkillStats(stars=1){
      const other=Math.max(0,Math.min(16,(stars-1)*4));
      return {autoPassIds:['mirror_laser','laser_lock'],autoName:'光路責任制',randomAutoPassRate:other/100,text:`三面反射鏡對雷射、鎖定雷射直接成功${other?'；其他關卡 '+other+'% 機率秒過':''}`};
    },
    quotes:['這顆 Alarm 處理完我再下班。','今天還有什麼可以幫忙的？','沒關係，我留下來交接。','雷射交給我，你先休息。']
  },
  {
    id:'ayong',name:'阿湧',species:'藍貓',modelType:'bluecat_custom',furColor:'#8596ac',earColor:'#62768f',
    defaultUnlocked:false,voiceType:'purr',tier:'SR',skillName:'聖母守護',
    getSkillStats(stars=1){
      const heal=+(1+(Math.max(1,Math.min(5,stars))-1)*.25).toFixed(2);
      return {extraHealPerSuccess:heal,text:`每次成功排除小關卡額外回復 +${heal}% AVL（不含支援道具直接消警報）`};
    },
    quotes:['沒關係啦，我來幫你顧。','你還好嗎？先喝口水。','大家都好好下班就好了。','不要急，我們慢慢處理。']
  },
  {
    id:'awei',name:'阿韋',species:'毛茸茸柯基',modelType:'corgi_custom',furColor:'#e2b45f',earColor:'#c49752',
    defaultUnlocked:false,voiceType:'bark_high',tier:'SR',skillName:'收藏家小雷達',
    getSkillStats(stars=1){
      const discount=10+(Math.max(1,Math.min(5,stars))-1)*2.5;
      return {collectorDiscount:discount/100,text:`裝備阿韋時，扭蛋與盲盒幣價折扣 ${discount}%（免費配送券仍優先）`};
    },
    quotes:['好想抽卡','ㄝ那個小廢物好棒','我需要這個','這個系列沒收齊我真的會睡不著！']
  },
  {
    id:'awei_author',name:'作者阿韋',species:'亮晶晶柯基・作者限定',modelType:'corgi_custom',furColor:'#e2b45f',earColor:'#c49752',
    defaultUnlocked:false,secretUnlock:'author',voiceType:'bark_high',tier:'EX',skillName:'作者抽到爽',
    getSkillStats(){return {collectorDiscount:.99,authorDiscount:.99,text:'作者特權：本遊戲所有扭蛋幣消費折扣 99%（最低 1 幣，免費券照常優先）'}},
    quotes:['我自己做的，我先抽一下。','作者抽到爽！','今天的扭蛋幣，根本不夠我花。','小廢物都給我打包！']
  }
];

export const CHAR_MAP = Object.fromEntries(CHARACTERS.map(c => [c.id, c]));

/* ==================== 6 種無塵服顏色（純外觀無加成） ==================== */
export const SUIT_COLORS = [
  { id: 'suit_white',  name: '經典白', hex: '#f1f5f9', accent: '#94a3b8', defaultUnlocked: true },
  { id: 'suit_blue',   name: '工程藍', hex: '#38bdf8', accent: '#0369a1', defaultUnlocked: false },
  { id: 'suit_pink',   name: '櫻花粉', hex: '#f9a8d4', accent: '#be185d', defaultUnlocked: false },
  { id: 'suit_yellow', name: '淡黃色', hex: '#fde047', accent: '#ca8a04', defaultUnlocked: false },
  { id: 'suit_mint',   name: '薄荷綠', hex: '#6ee7b7', accent: '#047857', defaultUnlocked: false },
  { id: 'suit_gold_honor', name: '閃亮亮金色無塵服', hex: '#ffc43b', accent: '#fff2a0', honor: true, defaultUnlocked: false },
  { id: 'suit_black',  name: '闇影黑', hex: '#334155', accent: '#f59e0b', defaultUnlocked: false },
  { id:'suit_ny_red',name:'新年赤金',hex:'#ca3547',accent:'#f1cf72',defaultUnlocked:false,collection:'2027',scoreUnlock:300000},
  { id:'suit_ny_night',name:'午夜煙火藍',hex:'#334e85',accent:'#f3ce7b',defaultUnlocked:false,collection:'2027',scoreUnlock:350000},
  { id:'suit_ny_champagne',name:'珍珠香檳',hex:'#f1e4c6',accent:'#bb8c46',defaultUnlocked:false,collection:'2027',scoreUnlock:400000},
  { id:'suit_ny_jade',name:'翠玉燈籠',hex:'#379776',accent:'#ffda83',defaultUnlocked:false,collection:'2027',scoreUnlock:450000},
  { id:'suit_ny_violet',name:'星夜紫銀',hex:'#8870ba',accent:'#e5e8f4',defaultUnlocked:false,collection:'2027',scoreUnlock:500000}
];

/* ==================== 45 種外觀配件（41 款池 B + 4 款原 EX 限定） ==================== */
const TIER_ORDER = ['EX', 'UR', 'SR', 'R', 'N'];

export const ACCESSORIES = [
  // EX 限定（不進扭蛋池）
  { id: 'acc_dream_moon',   name: '夢境月輪',         slot: 'head',  icon: '🌙', tier: 'EX', unlockHint: '夢境傳說：左牆管制門附近觸發' },
  { id: 'acc_dream_ghost',  name: '幽靈晶圓',         slot: 'hand',  icon: '👻', tier: 'EX', unlockHint: '夢境傳說：OHT 軌道下方觸發' },
  { id: 'acc_dream_star',   name: '異界星徽',         slot: 'chest', icon: '🌌', tier: 'EX', unlockHint: '夢境傳說：二號機右側偷懶角落觸發' },
  { id: 'acc_gold_honor',   name: '閃亮亮金色工牌',   slot: 'chest', icon: '✨', tier: 'EX', honor: true, unlockHint: '榮譽獎勵：累計值班 50 次於成就頁領取' },

  // 新增最高稀有度 EX 2027 系列，六件同組可在池 B 抽到。
  {id:'acc_ny27_hat',name:'2027 煙火派對帽',slot:'head',icon:'🎉',tier:'EX',draw:true,collection:'2027',unlockHint:'池 B · 2027 EX 慶祝套組（合計 1%，60 抽保底）'},
  {id:'acc_ny27_glasses',name:'跨年 2027 眼鏡',slot:'face',icon:'🕶',tier:'EX',draw:true,collection:'2027',unlockHint:'池 B · 2027 EX 慶祝套組'},
  {id:'acc_ny27_badge',name:'新年紀念工牌',slot:'chest',icon:'🏅',tier:'EX',draw:true,collection:'2027',unlockHint:'池 B · 2027 EX 慶祝套組'},
  {id:'acc_ny27_balloons',name:'跨年氣球背飾',slot:'back',icon:'🎈',tier:'EX',draw:true,collection:'2027',unlockHint:'池 B · 2027 EX 慶祝套組'},
  {id:'acc_ny27_ribbon',name:'金彩帶腰飾',slot:'waist',icon:'🎀',tier:'EX',draw:true,collection:'2027',unlockHint:'池 B · 2027 EX 慶祝套組'},
  {id:'acc_ny27_popper',name:'手持彩紙派對筒',slot:'hand',icon:'🎊',tier:'EX',draw:true,collection:'2027',unlockHint:'池 B · 2027 EX 慶祝套組'},

  // Blender 日常套裝，N / R；不增加新的遊戲能力或修改稀有度比例
  {id:'acc_daily_cafe',name:'續命冰美式',slot:'hand',icon:'☕',tier:'N',collection:'cafe'},
  {id:'acc_daily_badge',name:'咖啡續命識別證',slot:'chest',icon:'🪪',tier:'N',collection:'cafe'},
  {id:'acc_daily_bag',name:'早餐外帶紙袋',slot:'back',icon:'🛍',tier:'R',collection:'cafe'},
  {id:'acc_commute_hat',name:'準時下班棒球帽',slot:'head',icon:'🧢',tier:'N',collection:'commute'},
  {id:'acc_commute_pack',name:'準時下班通勤包',slot:'back',icon:'🎒',tier:'R',collection:'commute'},
  {id:'acc_commute_phone',name:'不接電話的手機',slot:'waist',icon:'📱',tier:'N',collection:'commute'},
  // 指定必備 3 種（SR）
  { id: 'acc_snorlax_hood', name: '深藍毛球睡帽',   slot: 'head',  icon: '🧢', tier: 'SR', required: true },
  { id: 'acc_duty_phone',   name: '值班機',           slot: 'waist', icon: '📱', tier: 'SR', required: true },
  { id: 'acc_wafer_12',     name: '12吋反光晶圓',     slot: 'hand',  icon: '💿', tier: 'SR', required: true },

  // 科技業／Fab 配備 20 種（還原原本預期的 N / R / SR 分級）
  { id: 'acc_guaiguai_bag', name: '綠色乖乖背包',       slot: 'back',  icon: '🎒', tier: 'R' },
  { id: 'acc_laser_goggle', name: '雷射防護目鏡',       slot: 'face',  icon: '🥽', tier: 'R' },
  { id: 'acc_led_headlamp', name: '無塵室 LED 頭燈',    slot: 'head',  icon: '🔦', tier: 'N' },
  { id: 'acc_radio_set',    name: '雙天線無線電＋耳麥', slot: 'head',  icon: '📻', tier: 'R' },
  { id: 'acc_dual_badge',   name: '識別證雙卡套',       slot: 'chest', icon: '🪪', tier: 'N' },
  { id: 'acc_esd_strap',    name: '防靜電捲線手環',     slot: 'hand',  icon: '⌚', tier: 'N' },
  { id: 'acc_mini_foup',    name: '迷你 FOUP 背包',     slot: 'back',  icon: '📦', tier: 'R' },
  { id: 'acc_reticle_pod',  name: '光罩提箱（Pod）',    slot: 'hand',  icon: '💼', tier: 'R' },
  { id: 'acc_loto_lock',    name: 'LOTO 紅鎖掛牌',      slot: 'chest', icon: '🔒', tier: 'N' },
  { id: 'acc_clean_note',   name: '無塵紙筆記本＋筆',   slot: 'hand',  icon: '📓', tier: 'N' },
  { id: 'acc_barcode_gun',  name: '手持條碼掃描槍',     slot: 'hand',  icon: '🔫', tier: 'N' },
  { id: 'acc_tool_belt',    name: '工具腰帶',           slot: 'waist', icon: '🧰', tier: 'N' },
  { id: 'acc_earmuffs',     name: '抗噪工程耳罩',       slot: 'head',  icon: '🎧', tier: 'R' },
  { id: 'acc_respirator',   name: '防毒半面罩',         slot: 'face',  icon: '😷', tier: 'N' },
  { id: 'acc_talisman',     name: '「機台乖乖」黃符',   slot: 'head',  icon: '🧧', tier: 'R' },
  { id: 'acc_tumbler',      name: '超大容量冰霸杯',     slot: 'hand',  icon: '🥤', tier: 'N' },
  { id: 'acc_energy_helm',  name: '雙罐能量飲頭盔',     slot: 'head',  icon: '⛑', tier: 'SR' },
  { id: 'acc_stool',        name: '折疊小板凳',         slot: 'back',  icon: '🪑', tier: 'N' },
  { id: 'acc_tablet_arm',   name: '無塵平板臂夾',       slot: 'hand',  icon: '📟', tier: 'N' },
  { id: 'acc_multimeter',   name: '三用電錶掛件',       slot: 'waist', icon: '⚡', tier: 'N' },

  // 擴充造型 12 種
  ...[
    ['bear',   '奶茶熊吊飾', 'waist', '🐻', 'N'],
    ['coffee', '早班咖啡',   'hand',  '☕', 'N'],
    ['kit',    '急修手提箱', 'hand',  '🧰', 'N'],
    ['sprout', '新芽小帽',   'head',  '🌱', 'R'],
    ['round',  '金框圓眼鏡', 'face',  '👓', 'R'],
    ['flower', '櫻花胸針',   'chest', '🌸', 'R'],
    ['bunny',  '草莓兔耳帽', 'head',  '🐰', 'SR'],
    ['rocket', '雙推進背包', 'back',  '🚀', 'SR'],
    ['crown',  '金晶皇冠',   'head',  '👑', 'SR'],
    ['halo',   '星河光環',   'head',  '✨', 'UR'],
    ['wings',  '極光羽翼',   'back',  '🪽', 'UR'],
    ['orbit',  '星軌晶圓',   'hand',  '🪐', 'UR']
  ].map(([key, name, slot, icon, tier]) => ({ id: 'acc_' + key, name, slot, icon, tier }))
].sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier));

export const SLOT_LABELS = {
  head: '頭部',
  face: '臉部',
  chest: '胸前',
  back: '背部',
  waist: '腰間',
  hand: '手持'
};

/* ==================== 6 顆底部幫手道具 ==================== */
export const HELPER_ITEMS = [
  {
    id: 'call_mae',
    name: 'Call MAE',
    shortLabel: 'MAE',
    icon: '📞',
    persistent: false,
    desc: '自動消除最緊急的 1 個 Alarm（保留 Combo）。庫存為 0 硬連點會觸發「EE 不用做事嗎？」直接判敗。'
  },
  {
    id: 'bonus_heal',
    name: '分紅補血',
    shortLabel: '分紅',
    icon: '💰',
    persistent: false,
    desc: '大幅回復機台妥善率 AVAILABILITY（+28%）。'
  },
  {
    id: 'meal_card',
    name: '刷餐／餐補',
    shortLabel: '刷餐',
    icon: '🍱',
    persistent: false,
    desc: '凍結 Combo 衰減 8 秒並小補血（+10%）；有機率觸發「出不了 fab 吃飯」失敗。'
  },
  {
    id: 'charity_gift',
    name: '愛心市集禮品',
    shortLabel: '愛心',
    icon: '🎁',
    persistent: false,
    desc: '立即獲得額外扭蛋幣（+40 幣）；有機率觸發「漲價了，愛心也要漲價」反扣 20 幣。'
  },
  {
    id: 'sports_bonus',
    name: '運動會獎金',
    shortLabel: '運動會',
    icon: '🏅',
    persistent: false,
    desc: '12 秒內分數與結算額外加幣 ×2。'
  },
  {
    id: 'cs_support',
    name: '原廠 CS 支援',
    shortLabel: 'CS支援',
    icon: '🛠',
    persistent: true,
    desc: '扭蛋機取得之跨局消耗道具！發動後強力秒解場上最多 3 個 Alarm 並補血。'
  }
];

/* ==================== 15 款防縮放隨機關卡清單 ==================== */
export const MINIGAMES = [
  {id:'ipa',name:'擠 IPA',alarmLabel:'IPA 定量',time:7},
  {id:'screw',name:'鎖螺絲',alarmLabel:'螺絲鬆動',time:8},
  {id:'defect',name:'找出 DEFECT',alarmLabel:'晶圓異物',time:7},
  {id:'chamber',name:'清潔 Chamber',alarmLabel:'腔體髒污',time:8},
  {id:'mail',name:'寄出支援信',alarmLabel:'待寄信件',time:8},
  {id:'lamps',name:'比較燈號異常',alarmLabel:'板卡警示',time:5},
  {id:'leak',name:'找出測漏點',alarmLabel:'管路漏氣',time:6},
  { id: 'dry_pump',         name: 'Dry Pump 排氣',     alarmLabel: 'Dry Pump 異常',   time: 5.0 },
  { id: 'amp_tune',         name: '換 AMP 放大器',     alarmLabel: 'AMP 漂移',        time: 5.0 },
  { id: 'ovl_adjust',       name: 'OVL 調整',          alarmLabel: 'OVL 向量偏移',    time: 5.0 },
  { id: 'filter_wafer',     name: '濾除髒髒的控片',    alarmLabel: '控片數據污染',    time: 5.0 },
  { id: 'mirror_laser',     name: '三面反射鏡對雷射',  alarmLabel: '光路反射偏移',    time: 5.0 },
  { id: 'scan_rbi',         name: '掃 RBI',            alarmLabel: 'RBI 光罩異常',    time: 5.0 },
  { id: 'test_setting',     name: 'TEST 設定',         alarmLabel: 'TEST 參數跑掉',   time: 5.0 },
  { id: 'clean_reticle',    name: '清光罩',            alarmLabel: '光罩被污染',      time: 5.0 },
  { id: 'wafer_align',      name: '晶圓對準',          alarmLabel: '晶圓位移',        time: 5.0 },
  { id: 'coolant_fill',     name: '冷卻水調整',        alarmLabel: '機台溫度升溫',    time: 5.0 },
  { id: 'laser_lock',       name: '鎖定雷射',          alarmLabel: '雷射打歪',        time: 5.0 },
  { id: 'fdc_check',        name: 'FDC 點檢',          alarmLabel: 'FDC Chart 跑掉',  time: 5.0 },
  { id: 'clean_control_25', name: '25 選 5 乾淨控片',  alarmLabel: '需要測機控片',    time: 7.0 },
  { id: 'find_error_code',  name: '異常文字搜尋',      alarmLabel: '尋找 Error Code', time: 5.0 },
  { id: 'swap_cable',       name: '交換線澄清訊號',    alarmLabel: '訊號線異常',      time: 5.0 },
  {id:'power',name:'Power Cycle',alarmLabel:'電源重啟',time:7},
  {id:'hold',name:'Hold 住 Issue Lot',alarmLabel:'異常批次',time:10},
  {id:'zone',name:'圍暫存區',alarmLabel:'物料未隔離',time:9},
  {id:'brake',name:'維持好 6S',alarmLabel:'工具箱滑動',time:7},
  {id:'wafer_mark',name:'晶圓定位 Mark 對準',alarmLabel:'Mark 角度偏移',time:8},
  {id:'cabinet_door',name:'開對機櫃門',alarmLabel:'機櫃門檢修',time:6},
  {id:'solder_ball',name:'手捏錫球',alarmLabel:'錫球塑形異常',time:9}
];

/* ==================== 22 項分級成就（隱藏成就皆附小提示） ==================== */
export const ACHIEVEMENTS = [
 {id:'office_stress',name:'壓力太大嗎？',tier:'入門',reward:30,hidden:false,desc:'在辦公室第一次把飲料、零食或盆栽丟到地上。'},
 {id:'office_small_joy',name:'小確幸',tier:'入門',reward:30,hidden:false,desc:'成功下哨後，第一次在自己的辦公桌抽屜找到扭蛋幣。'},
 {id:'blindbox_work_set',name:'辦公室小廢物收藏家',tier:'進階',reward:100,hidden:false,desc:'集齊第一彈 8 款常規公仔，解鎖專屬場景。'},
 {id:'blindbox_snack_set',name:'辦公室零食百貨',tier:'進階',reward:100,hidden:false,desc:'集齊第二彈 8 款常規公仔，解鎖零食變裝研究所。'},
 {id:'blindbox_store_set',name:'全台代班王',tier:'進階',reward:100,hidden:false,desc:'集齊第三彈 8 款常規公仔，解鎖台灣店員小商街。'},
 {id:'rookie_all',name:'完成所有新人任務',tier:'入門',reward:200,desc:'完成新人認證的全部 29 關。'},
  // 入門級 (30~50 幣)
  { id: 'play_1',    name: '初次刷卡進場',   tier: '入門', reward: 30,  hidden: false, desc: '累計完成或挑戰 1 場值班' },
  { id: 'play_5',    name: '漸入佳境',       tier: '入門', reward: 40,  hidden: false, desc: '累計遊玩 5 場值班' },
  { id: 'first_win', name: '第一次成功下哨', tier: '入門', reward: 50,  hidden: false, desc: '在標準模式撐完 1:30 成功下哨' },
  { id: 'fab_takeoff', name: '無塵室起飛', tier: '入門', reward: 40, hidden: false, desc: '在主畫面抓起角色並甩出去一次。' },
  { id: 'tap_char',  name: '職場黑雞湯',     tier: '入門', reward: 30,  hidden: false, desc: '在主畫面點擊角色聽黑雞湯 5 次' },
  { id: 'photo_1',   name: '值班紀念照',     tier: '入門', reward: 40,  hidden: false, desc: '複製、分享或儲存 1 張照片' },

  // 進階級 (80~120 幣)
  { id: 'play_10',   name: '老練值班員',     tier: '進階', reward: 80,  hidden: false, desc: '累計遊玩 10 場值班' },
  { id: 'play_20',   name: '黃光常駐戰神',   tier: '進階', reward: 120, hidden: false, desc: '累計遊玩 20 場值班' },
  { id: 'grade_s',   name: '穩拿考績 S',     tier: '進階', reward: 80,  hidden: false, desc: '標準模式取得考績 S 以上（≥ 12,000 分）' },
  { id: 'grade_o',   name: '傳說考績 O',     tier: '進階', reward: 120, hidden: false, desc: '標準模式取得考績 O（≥ 60,000 分）' },
  { id: 'combo_12',  name: '行雲流水',       tier: '進階', reward: 100, hidden: false, desc: '單局達成 12 連擊 Combo' },
  { id: 'endless_2m',name: '無盡超時加班',   tier: '進階', reward: 100, hidden: false, desc: '無盡模式撐滿 120 秒（2 分鐘）' },
  { id: 'col_10',    name: '裝備控',         tier: '進階', reward: 100, hidden: false, desc: '累計解鎖 10 種以上外觀配件' },

  // 隱藏彩蛋級 (150~200 幣，未解鎖附小提示)
  { id: 'egg_resign',    name: '還沒開工就離職',   tier: '彩蛋', reward: 150, hidden: true, desc: '在主畫面提交復古離職單後又回去刷卡',       hint: '小提示：還沒按下開始前，主畫面右下角有顆危險按鈕…' },
  { id: 'egg_longdown',  name: '狂按重開機悲劇',   tier: '彩蛋', reward: 160, hidden: true, desc: '狂按重開機按鈕把黃光一號搞到 LONG DOWN',   hint: '小提示：重開機雖好用，但心急一直連按會出事…' },
  { id: 'egg_mae_angry', name: 'EE 不用做事嗎？',  tier: '彩蛋', reward: 160, hidden: true, desc: 'Call MAE 沒庫存還硬狂點，慘遭反殺',       hint: '小提示：底部第一顆道具沒數量時，試著不死心多點幾下…' },
  { id: 'egg_dd_teach',  name: '要不要我教你修機', tier: '彩蛋', reward: 150, hidden: true, desc: '值班中途想偷溜，迎面撞上 長官',             hint: '小提示：正忙著修機時，按下右上角離開看看會遇見誰…' },
  { id: 'egg_emo_boom',  name: '一鍵 EMO 放棄治療',tier: '彩蛋', reward: 180, hidden: true, desc: '在局內按下紅色 EMO 鈕引爆黃光一號',       hint: '小提示：局內右側有顆顯眼的紅黃大按鈕，千萬別手癢…' },
  { id: 'egg_shatter',   name: '晶圓破片現場',     tier: '彩蛋', reward: 170, hidden: true, desc: '在晶圓對準關卡把晶圓拖出紅色邊界破片',     hint: '小提示：調整晶圓時如果不小心拖太遠撞到紅線會怎樣？' },
  { id: 'egg_damage',    name: '光罩 Damage Mode', tier: '彩蛋', reward: 180, hidden: true, desc: '清光罩時誤點空白處超過 2 次觸發 LONG DOWN', hint: '小提示：清光罩要瞄準污點，亂點乾淨的地方三次會出大事…' },
  { id:'egg_report',name:'學長的檢討書',tier:'彩蛋',reward:160,hidden:true,desc:'在夢境找回學長的檢討書',hint:'夢裡左側的檢查桌旁，好像有張退件單。' },
  { id:'egg_light',name:'學長遺失的手電筒',tier:'彩蛋',reward:160,hidden:true,desc:'在夢境找到學長遺失的手電筒',hint:'夢境右側晶圓盒架旁，地上有道光。' },
  { id: 'egg_dream_eat', name: '無塵室漢堡夢',     tier: '彩蛋', reward: 200, hidden: true, desc: '在夢境小房間翻物料箱吃掉漢堡，再按 EMO 驚醒', hint: '小提示：在主畫面什麼都不做發呆 10 秒，醒來前先去翻翻箱子…' },
 {id:'egg_ipa',name:'ISEP HL 空氣逸散超標',tier:'彩蛋',hidden:true,reward:160,desc:'值班時 IPA 擠太多。',hint:'無塵布真的能吸這麼多嗎？'},
 {id:'egg_screw',name:'大力出奇蹟',tier:'彩蛋',hidden:true,reward:160,desc:'螺絲滑牙，機台當機。',hint:'綠區之後，再多轉一點？'},
 {id:'egg_gate',name:'門禁違規',tier:'彩蛋',hidden:true,reward:160,desc:'開啟管制門，直接被送出夢境。',hint:'夢境左牆有一道刷卡門。'},
 {id:'egg_corner',name:'這是學長偷懶會躲的地方',tier:'彩蛋',hidden:true,reward:160,desc:'找到機台旁的隱密角落。',hint:'夢裡二號機的右側，有人留了杯咖啡。'},
 {id:'egg_claw',name:'可以把我夾出FAB嗎',tier:'彩蛋',hidden:true,reward:200,desc:'被 OHT 夾出夢境。',hint:'等天車下降時站在發亮的圓圈裡，多試幾次。'},
 {id:'egg_cert',name:'值班認證通過',tier:'彩蛋',hidden:true,reward:180,desc:'完成全部新人任務，領取值班證。',hint:'新人訓練手冊還有空格嗎？'},
 {id:'egg_wrong_door',name:'開錯門了寫report囉',tier:'彩蛋',hidden:true,reward:160,desc:'在開對機櫃門關卡開錯門，現場準備寫報告。',hint:'三扇機櫃門長得很像，開錯一扇會發生什麼事？'}
];

/* ==================== 干擾彈窗名單 ==================== */
export const DISTRACTION_CALLERS = [
  { caller: '製造部領班', msg: '這批急件什麼時候可以交？全線都在等！' },
  { caller: 'PMD 排程',   msg: '借問一下黃光一號還要 DOWN 多久？' },
  { caller: '老闆來電',   msg: '等下早會要報告 Availability，準備好了嗎？' },
  { caller: '帶班副理',   msg: '順便幫我看一下隔壁那台有沒有 Alarm！' },
  { caller: '廠務監控',   msg: '冰水壓力微幅波動，麻煩現場回報一下！' }
];

/* ==================== 攝影棚 5 種姿勢 ==================== */
export const STUDIO_POSES = [
  { id: 'salute',  label: '敬禮' },
  { id: 'victory', label: '比耶' },
  { id: 'tired',   label: '眼神死' },
  { id: 'repair',  label: '修機中' },
  { id: 'cheer',   label: '下哨歡呼' }
];

/* ==================== v2.0.0 更新日誌 ==================== */
export const CHANGELOG_V2 = [
 {title:'v0.77 同事終於像絨毛公仔了',items:['所有角色改成日系短絨毛公仔，耳朵、嘴鼻及手腳接合更圓潤。四款特殊角色頭部用 Blender 重新打磨，金色工牌照樣閃，機台、桌椅繼續維持 PBR。','展示架固定正面，點公仔還是可以 360 度看。','辦公室工位隔板落地，後排螢幕朝椅子，微波爐、洗手台、咖啡機與杯子重新擺好；會議室入口不再跟紀錄白板擠同一面牆。','同事會回座位坐，也會讓路給玩家。辦公室、會議室加上跳躍：手機按跳躍，電腦空白鍵。不能靠跳躍擠進桌子裡喔。','窗外城市布景拉大，實際載入模型時顯示幹話進度卡。小名飲料買完會拿著喝，喝完心情好一點（AVL 不會因此變好）。','榮哥現在是兩個孩子的爸。老闆又找他了，人生的意義是什麼，他想先找張椅子。','修正小關卡標題、機台編號、倒數與提示的排列。技能立繪加大並微透明，省電模式可關閉。汪汪們的名字也統一調整。','小名飲料、零食、盆栽可拿在手上。食物可以吃，飲料可以喝，真的很煩就丟出去。小心同事吐槽你喔！','第三彈盲盒「台灣店員生存指南」登場！超商、早餐店、手搖飲等九款職人公仔，集齊普通款解鎖新成就。','專屬金幣、盲盒、票券與值班專屬圖示換新，會議室鋪上細織灰藍地毯；同事讓路不再原地抖成手機震動模式。','值班輪盤正式退休，改從獎籤箱抽一張、撕封紙才知道今天會不會被長官找。六種籤色不同，機率與防刷規則完全不變。']},

 {title:'v0.76 會議室大逃殺：這場真的有必要開嗎？',items:['從白光辦公室走到會議室，長桌、投影布幕、白板、窗戶、同事全都備齊。散會後走原路回辦公室。','新增十關會議任務：排時間、準備物品、接投影、分 Action、分析圖表、找原因、長官追問、整理報告、教新人，還有臨時議題。每場隨機，不用背答案。','獨立會議考績、扭蛋幣、職場稱號；每日首次正式 A 以上有 30% 機會送盲盒券。新人模式收益 40%，不列入正式會議紀錄。','全遊戲 121 種圓角線條小圖示，和原有 SVG 統一。技能發動加漫畫式 Cut-in，短暫顯示在邊角，省電模式可取消。','加上場景模型快取上限、資源釋放、靜止畫面按需求渲染及自動解析度調節。保留遊戲計時與原有存檔，機台和會議仍然要自己救啦。','辦公室窗外完整布景、鏡頭避障穩定化，修復飲水機及展示櫃零件、小名攤位靠牆、生活公告海報。近距離物件上方按鈕、展示彈數左右切換、同事 RPG 對話與偶爾廠區廣播。','第四首《黃光之下的奇蹟》加入隨機輪播，音量平衡；歌詞跑馬燈支援 LRC 時間戳導入，無時間戳時顯示近似。']},

 {title:'v0.75 下班放風，盲盒續命',items:['全場景 PBR 材質升級！角色、服裝、公仔、機台、桌椅、OHT 與夢境物件都有更自然的反光、粗糙度、微紋理及光影。金色裝備終於像金色，不是黃色塑膠。保留省電模式，不新增即時全景反射。','白光辦公室變成真正可以走動的全螢幕小房間。搖桿、第一／第三人稱切換、茶水間、同事廢話與無塵室門口一次到位。','開箱可 360 度欣賞、搖盒、頂部撕封條與刮刮樂瞇牌。重複公仔退 50 幣；兩彈圖鑑獨立蓋章。','第二彈台灣零食玩偶裝加入抽池，齊套解鎖場景與成就。每日全破有 30% 機率加送盲盒券。','角色依稀有度排序。新年五色無塵服改用一般模式最高分 30～50 萬依序解鎖，舊收藏照留。','兩套普通 Blender 配件加入池 B。異界與跨年齊套光效、黃金榮耀裝備加強，省電模式關閉特效。載入時新增值班幹話輪播，辦公室可裝水、微波便當、趴桌休息看飛鳥。新增你提供的抒情女聲歌曲，首頁與辦公室淡入淡出循環。','辦公室大改裝成四個工位：有碰撞的桌椅、隨機同事走動、窗外日夜、綠植、交接投影幕、最高分白板與老闆辦公室。成功下哨才能進來；首頁盲盒只連到展示架。','茶水間加了零食架與小名手搖飲（花遊戲幣，喝了不加分）。抽屜偶爾有小確幸，同一班只可翻一次。','主畫面甩角色解鎖無塵室起飛。配件按部位展開、盲盒可縮放，整體換成可愛圓體與 CC0 小圖示。新人第一次進場會有短教學。','三首主題曲隨機輪播，不會重複上一首，辦公室三首都會顯示歌詞。歌都讀不出來，就讓爵士陪你值班。','辦公室的木紋、地毯、牆面、吊頂和桌上小物全都精修。人類同事脫掉無塵服終於有頭髮了，真的不是頭套長在頭上的。','辦公室前後加深 42%，走道更寬、桌椅保持原尺寸；小名招牌不再穿牆，紀錄白板改烘焙成 2D 頭像。盲盒追加星光爆發，隱藏款有專屬金光，省電模式不播放。','申請離職被房貸退件後，可以先進辦公室休息。先喝口水啦，離職單晚點再印。','新增「新人跟值」模式，警報最多兩個、妥善率消耗更低、小關卡多 3 秒，沒有隨機詞條／來電干擾。跟值薪水為一般的 40%，紀錄獨立計算，不會刷新正式最高分或送正式下哨獎勵。']},
 {title:'v0.74 辦公室放風時間',items:['下班前去茶水間喝口水吧！白光辦公室新增自由探索，用方向鍵或點地板移動。','工位、收藏櫃、茶水間、飲水機、窗戶與休息角落有專屬互動。這些都是放風用，不影響值班分數或扭蛋幣。']},
 {title:'v0.73 2027 新年快樂！機台拜託乖一點',items:['跨年還在值班？至少穿得喜氣一點！六件 2027 EX 慶祝飾品正式進值班裝備扭蛋池，1% 基礎機率，60 抽保底，沒集齊前會優先幫你補缺件。','新年無塵服加五色，赤金、煙火藍、香檳、翠玉、紫銀通通有。換裝稀有度用不同顏色分，一眼就知道那個小廢物有多稀有。','手機玩到像在烤地瓜的同事看過來：省電模式畫面最多 30 FPS、降低解析度與粒子，手機無塵室貼圖也瘦身。不要再讓低 FPS 偷延長關卡時間，現在按前景真實時間計時，切到背景會暫停計時。']},
 {title:'v0.72 新人報到，欸不是要下班了嗎',items:['阿軒、阿森、阿湧、阿韋今天來刷卡啦！角色庫多四個毛茸茸的同事，先別全部抓去加班。','光罩叫阿軒，雷射找阿森。兩個都會秒解自己專精的關卡，阿軒是為了甜點，阿森是自願加班（不要真的幫他多排一班）。','阿湧每解一關幫你多補一點 AVL，彷彿全廠只有他在積功德。阿韋抽扭蛋、盲盒都能打折。有折扣不代表你有錢，請冷靜。','免費配送券先用，沒有券也能花 180 扭蛋幣開盒。記得換阿韋再抽，不要抽完才想起來。','幸福日轉盤不是你的提款機，下哨再來轉。原本的紀錄跟收藏都還在，安心啦。','第一次進遊戲會跳出新版公告，看完就不會一直鬧你。換頁也稍微滑順一點，沒有把轉場做成看不完的電影。']},
 {title:'v0.71 職場小劇場與輪盤防刷',items:['新增公仔動作及第一彈齊套微縮場景。','修正幸福日輪盤重抽：每次值班結果先存檔，退出或刷新都不重抽；已領取十連抽獎勵後，需完成有效值班才可再轉。保留舊記錄。']},
 {title:'v0.70 厭世職場盲盒',items:['新增 OHT 盲盒配送、撕封條、瞇牌與 8+1 款公仔收藏。','白光商務辦公室工位展示櫃；首張領取券免費，完成標準班或無盡班滿 90 秒再獲得一張。盲盒僅為收藏，無付費、無能力加成。']},
 {title:'v0.69 驚喜大亂鬥',items:['新增 4 大局內高隨機性事件：綠色乖乖絕地鎖血顯靈、OHT 天車空投神秘盲盒、廠區 6 秒微壓降（分數 ×2.5）、29 款小遊戲隨機突變詞綴（黃金題／餘震／接觸不良／買一送一）。','新增 14 位同事局內隨機路過串場（阿霖／榮哥／旺哥救場、阿塗洗牌、長官 盯場 8 秒發獎金）。','新增二選一職場誘惑彈窗、標準模式最後 15 秒交接變數，以及下哨成功三選一分紅刮刮樂。']},
 {title:'v0.68 玩法全面進化',items:['新增「每日挑戰任務」（每日 3 題＋全破加贈 150 幣與 CS 支援）與「FAB 福利社」（可消耗多餘扭蛋幣買下局點心、升星訓練券與永久工位升級）。','局內新增紅燈急件警報（高風險高報酬）、長關卡加分補血平衡、速解 PERFECT、10 連擊 FEVER 模式、負面輪盤加班費加成、快速滑掉來電續 Combo 與全道具缺貨吐槽。','無盡模式升級為每 60 秒換班三選一 Roguelike Buff；6 位新夥伴補齊 1★～5★ 升星成長與專屬技能。']},
 {title:'v0.67 值班大升級',items:['新增開場遊戲簡介、免責聲明與開啟聲音入口；主畫面夥伴可抓起來亂丟互動。','換裝室角色改依已解鎖與星等排序、強化已獲得／未獲得視覺對比，並新增「隨機搭配」按鈕。','新增 3 款小遊戲：晶圓定位 Mark 對準、開對機櫃門（含開錯門彩蛋）、手捏錫球拼圖；HOLD LOT 掉落略為加速；新人光環可保住連鎖事故。']},
 {title:'v0.66 短存檔碼',items:['繼承碼採無損壓縮，保留既有存檔及歷史紀錄，支援匯入舊版長存檔碼。']},
 {title:'v0.65 今天又出事了',items:['新增三種連鎖事故，每次值班最多一次。沿用現有 Alarm 小遊戲，完成三階段獲得分數獎勵；保留原本值班、音樂及存檔。']},
 {title:'v0.64 值班命運',items:['新增值班輪盤、值班日記、夢境傳說限定裝飾。開場動畫改為載入完成後播放。']},
  { title: '🎁 改版補償（方案 B）', items: ['新架構升級可能無法繼承舊版存檔，首次登入可於上方一鍵領取 850 扭蛋幣（剛好兩次五連抽）。'] },
  { title: '🕹 雙模式與夢境小房間', items: ['新增「無盡模式」獨立紀錄最高分與撐班時間。', '主畫面發呆 10 秒角色自動睡著進入「夢境小房間」：虛擬搖桿移動、踢翻箱子吃漢堡、敲凹機台、按 EMO 驚醒。'] },
  { title: '🐶 8 位 3D 角色與 23 款配件', items: ['新增阿祐、阿程、阿嘟、愛睏同事，全角色升級立體五官與無塵服細節，支援重複抽角升星（最高 5★）。', '新增 23 款科技業／Fab 外觀配件與 360° 換裝轉盤。'] },
  { title: '🔧 15 款防縮放小遊戲與空中 OHT', items: ['擴充至 15 款全隨機小遊戲（全面取消同點連點防縮放），並加入空中 OHT 天車自動投放晶圓盒演出。', '干擾彈窗改純左右滑動消除，6 顆幫手道具統一常駐主畫面底部。'] },
  { title: '🎰 雙池扭蛋、成就、攝影棚與三軌音效', items: ['新增雙池扭蛋＋五連抽 85 折（425 幣）、22 項分級成就、隨機下班休息插畫、5 姿勢合照攝影棚與三軌 Web Audio 配樂。', '全面去識別化（統稱「黃光一號」、「原廠 CS 支援」）。'] }
];
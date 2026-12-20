'use strict';
/* ============================================================
 * 紫微斗數排盤程式（三合派）— GiraffeK/ziwei
 * 安星口徑：三合派通行安法（安星訣見各表註解與 README）。
 * 本檔分三部分：農曆轉換、排盤引擎、UI（瀏覽器）。
 * 引擎部分可在 Node 直接 require 供 tests/ 使用。
 * ============================================================ */

/* ---------------- 農曆轉換（1900–2100） ----------------
 * LUNAR_INFO：每筆為該農曆年資訊位元組（通行萬年曆表）：
 *  - 低 4 位元：閏月月份（0 = 無閏月）
 *  - 0x10000 位元：閏月大小（1 = 30 天，0 = 29 天）
 *  - 0x10000>>m（m=1..12）：第 m 月大小（1 = 30 天，0 = 29 天）
 * 基準日：1900-01-31 = 農曆 1900 年正月初一。
 */
const LUNAR_INFO = [
  0x04bd8,0x04ae0,0x0a570,0x054d5,0x0d260,0x0d950,0x16554,0x056a0,0x09ad0,0x055d2,
  0x04ae0,0x0a5b6,0x0a4d0,0x0d250,0x1d255,0x0b540,0x0d6a0,0x0ada2,0x095b0,0x14977,
  0x04970,0x0a4b0,0x0b4b5,0x06a50,0x06d40,0x1ab54,0x02b60,0x09570,0x052f2,0x04970,
  0x06566,0x0d4a0,0x0ea50,0x06e95,0x05ad0,0x02b60,0x186e3,0x092e0,0x1c8d7,0x0c950,
  0x0d4a0,0x1d8a6,0x0b550,0x056a0,0x1a5b4,0x025d0,0x092d0,0x0d2b2,0x0a950,0x0b557,
  0x06ca0,0x0b550,0x15355,0x04da0,0x0a5b0,0x14573,0x052b0,0x0a9a8,0x0e950,0x06aa0,
  0x0aea6,0x0ab50,0x04b60,0x0aae4,0x0a570,0x05260,0x0f263,0x0d950,0x05b57,0x056a0,
  0x096d0,0x04dd5,0x04ad0,0x0a4d0,0x0d4d4,0x0d250,0x0d558,0x0b540,0x0b6a0,0x195a6,
  0x095b0,0x049b0,0x0a974,0x0a4b0,0x0b27a,0x06a50,0x06d40,0x0af46,0x0ab60,0x09570,
  0x04af5,0x04970,0x064b0,0x074a3,0x0ea50,0x06b58,0x055c0,0x0ab60,0x096d5,0x092e0,
  0x0c960,0x0d954,0x0d4a0,0x0da50,0x07552,0x056a0,0x0abb7,0x025d0,0x092d0,0x0cab5,
  0x0a950,0x0b4a0,0x0baa4,0x0ad50,0x055d9,0x04ba0,0x0a5b0,0x15176,0x052b0,0x0a930,
  0x07954,0x06aa0,0x0ad50,0x05b52,0x04b60,0x0a6e6,0x0a4e0,0x0d260,0x0ea65,0x0d530,
  0x05aa0,0x076a3,0x096d0,0x04afb,0x04ad0,0x0a4d0,0x1d0b6,0x0d250,0x0d520,0x0dd45,
  0x0b5a0,0x056d0,0x055b2,0x049b0,0x0a577,0x0a4b0,0x0aa50,0x1b255,0x06d20,0x0ada0,
  0x14b63,0x09370,0x049f8,0x04970,0x064b0,0x168a6,0x0ea50,0x06b20,0x1a6c4,0x0aae0,
  0x0a2e0,0x0d2e3,0x0c960,0x0d557,0x0d4a0,0x0da50,0x05d55,0x056a0,0x0a6d0,0x055d4,
  0x052d0,0x0a9b8,0x0a950,0x0b4a0,0x0b6a6,0x0ad50,0x055a0,0x0aba4,0x0a5b0,0x052b0,
  0x0b273,0x06930,0x07337,0x06aa0,0x0ad50,0x14b55,0x04b60,0x0a570,0x054e4,0x0d160,
  0x0e968,0x0d520,0x0daa0,0x16aa6,0x056d0,0x04ae0,0x0a9d4,0x0a2d0,0x0d150,0x0f252,
  0x0d520
];
const LUNAR_BASE = Date.UTC(1900, 0, 31); // 農曆 1900 正月初一
const DAY_MS = 86400000;

function lunarLeapMonth(y) { return LUNAR_INFO[y - 1900] & 0xf; }
function lunarLeapDays(y) { return lunarLeapMonth(y) ? ((LUNAR_INFO[y - 1900] & 0x10000) ? 30 : 29) : 0; }
function lunarMonthDays(y, m) { return (LUNAR_INFO[y - 1900] & (0x10000 >> m)) ? 30 : 29; }
function lunarYearDays(y) {
  let sum = 348;
  for (let i = 0x8000; i > 0x8; i >>= 1) sum += (LUNAR_INFO[y - 1900] & i) ? 1 : 0;
  return sum + lunarLeapDays(y);
}

/** 國曆 → 農曆。回傳 {year, month, day, isLeap}；超出 1900–2100 回傳 null。 */
function solarToLunar(y, m, d) {
  const t = Date.UTC(y, m - 1, d);
  if (t < LUNAR_BASE) return null;
  let offset = Math.round((t - LUNAR_BASE) / DAY_MS);
  let ly = 1900;
  while (ly <= 2100) {
    const yd = lunarYearDays(ly);
    if (offset < yd) break;
    offset -= yd; ly++;
  }
  if (ly > 2100) return null;
  const leap = lunarLeapMonth(ly);
  let lm = 1, isLeap = false;
  while (lm <= 12) {
    const md = lunarMonthDays(ly, lm);
    if (offset < md) break;
    offset -= md;
    if (leap === lm) { // 閏月排在本月之後
      const ld = lunarLeapDays(ly);
      if (offset < ld) { isLeap = true; break; }
      offset -= ld;
    }
    lm++;
  }
  return { year: ly, month: lm, day: offset + 1, isLeap };
}

/** 農曆 → 國曆。回傳 {year, month, day}；無效日期回傳 null。 */
function lunarToSolar(ly, lm, ld, isLeap) {
  if (ly < 1900 || ly > 2100 || lm < 1 || lm > 12 || ld < 1 || ld > 30) return null;
  const leap = lunarLeapMonth(ly);
  if (isLeap && leap !== lm) return null;
  if (!isLeap && ld > lunarMonthDays(ly, lm)) return null;
  if (isLeap && ld > lunarLeapDays(ly)) return null;
  let offset = 0;
  for (let y = 1900; y < ly; y++) offset += lunarYearDays(y);
  for (let m = 1; m < lm; m++) {
    offset += lunarMonthDays(ly, m);
    if (leap === m) offset += lunarLeapDays(ly);
  }
  if (isLeap) offset += lunarMonthDays(ly, lm);
  offset += ld - 1;
  const t = new Date(LUNAR_BASE + offset * DAY_MS);
  return { year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate() };
}

/* ---------------- 干支與基本表 ---------------- */
const STEMS = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
/** 宮位順序（命宮起，逆布宮名）：宮名序 i 之地支 = 命宮支 - i。 */
const PALACES = ['命宮','兄弟','夫妻','子女','財帛','疾厄','遷移','交友','官祿','田宅','福德','父母'];
const HOUR_NAMES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

function mod(n, m) { return ((n % m) + m) % m; }
function yearStemIndex(y) { return mod(y - 4, 10); }
function yearBranchIndex(y) { return mod(y - 4, 12); }
function ganzhiIndex(stem, branch) {
  for (let n = 0; n < 60; n++) if (n % 10 === stem && n % 12 === branch) return n;
  return -1;
}
/** 納音五行（六十甲子兩兩一組，共 30 組） */
const NAYIN_ELEMENT = ['金','火','木','土','金','火','水','土','金','木','水','土','火','木','水',
  '金','火','木','土','金','火','水','土','金','木','水','土','火','木','水'];
const JU_NUMBER = { '水': 2, '木': 3, '金': 4, '土': 5, '火': 6 };
const JU_NAME = { 2: '水二局', 3: '木三局', 4: '金四局', 5: '土五局', 6: '火六局' };

/** 五虎遁：年干 → 寅宮天干（甲己丙、乙庚戊、丙辛庚、丁壬壬、戊癸甲） */
function yinPalaceStem(yearStem) { return [2, 4, 6, 8, 0][yearStem % 5]; }
function stemAtBranch(yearStem, branch) {
  return mod(yinPalaceStem(yearStem) + mod(branch - 2, 12), 10);
}

/** 生年四化表：干 → [化祿, 化權, 化科, 化忌]（三合派通行表） */
const SIHUA_TABLE = [
  ['廉貞','破軍','武曲','太陽'], // 甲
  ['天機','天梁','紫微','太陰'], // 乙
  ['天同','天機','文昌','廉貞'], // 丙
  ['太陰','天同','天機','巨門'], // 丁
  ['貪狼','太陰','右弼','天機'], // 戊
  ['武曲','貪狼','天梁','文曲'], // 己
  ['太陽','武曲','太陰','天同'], // 庚
  ['巨門','太陽','文曲','文昌'], // 辛
  ['天梁','紫微','左輔','武曲'], // 壬
  ['破軍','巨門','太陰','貪狼']  // 癸
];
const SIHUA_NAMES = ['祿','權','科','忌'];
function sihuaByStem(stem) {
  const map = {};
  SIHUA_TABLE[stem].forEach((star, i) => { map[star] = SIHUA_NAMES[i]; });
  return map;
}

/** 十四主星亮度表（三合派通行表）：星 → 12 支（子..亥）亮度 */
const BRIGHTNESS = {
  '紫微': ['平','廟','旺','旺','得','旺','廟','廟','旺','旺','得','平'],
  '天機': ['廟','陷','得','旺','利','平','廟','陷','得','旺','利','平'],
  '太陽': ['陷','不','旺','廟','旺','旺','旺','得','得','平','不','陷'],
  '武曲': ['旺','廟','得','利','廟','平','旺','廟','得','利','廟','平'],
  '天同': ['旺','平','利','平','平','廟','陷','平','旺','平','利','廟'],
  '廉貞': ['平','利','廟','平','利','陷','平','利','廟','平','利','陷'],
  '天府': ['廟','廟','廟','得','廟','得','旺','廟','得','旺','廟','得'],
  '太陰': ['廟','廟','旺','陷','陷','陷','不','不','利','不','旺','廟'],
  '貪狼': ['旺','廟','平','利','廟','陷','旺','廟','平','利','廟','陷'],
  '巨門': ['旺','不','廟','廟','陷','旺','旺','不','廟','廟','陷','旺'],
  '天相': ['廟','廟','廟','陷','得','得','廟','得','廟','陷','得','得'],
  '天梁': ['廟','旺','廟','廟','廟','陷','廟','旺','廟','廟','廟','陷'],
  '七殺': ['旺','廟','廟','旺','廟','平','旺','廟','廟','旺','廟','平'],
  '破軍': ['廟','旺','得','陷','旺','平','廟','旺','得','陷','旺','平']
};

/** 命主（命宮支）：子貪丑巨寅祿存，卯文曲，辰廉貞，巳武曲，午破軍，未武曲，申廉貞，酉文曲，戌祿存，亥巨門 */
const MINGZHU = ['貪狼','巨門','祿存','文曲','廉貞','武曲','破軍','武曲','廉貞','文曲','祿存','巨門'];
/** 身主（生年支）：子午火星，丑未天相，寅申天梁，卯酉天同，辰戌文昌，巳亥天機 */
const SHENZHU = ['火星','天相','天梁','天同','文昌','天機','火星','天相','天梁','天同','文昌','天機'];

/** 天魁天鉞（年干）：甲戊庚牛羊，乙己鼠猴，丙丁豬雞，壬癸蛇兔，六辛馬虎 → [魁, 鉞] 支 */
const KUIYUE = { 0:[1,7], 4:[1,7], 6:[1,7], 1:[0,8], 5:[0,8], 2:[11,9], 3:[11,9], 8:[3,5], 9:[3,5], 7:[6,2] };
/** 祿存（年干）：甲寅乙卯丙戊巳，丁己午，庚申辛酉，壬亥癸子 */
const LUCUN = [2,3,5,6,5,6,8,9,11,0];
/** 天馬（年支三合）：寅午戌→申，申子辰→寅，巳酉丑→亥，亥卯未→巳 */
function tianmaBranch(yb) {
  if ([2,6,10].includes(yb)) return 8;
  if ([8,0,4].includes(yb)) return 2;
  if ([5,9,1].includes(yb)) return 11;
  return 5; // 亥卯未
}
/** 火星鈴星起宮（年支三合，子時起）：寅午戌火丑鈴卯，申子辰火寅鈴戌，巳酉丑火卯鈴戌，亥卯未火酉鈴戌 */
function huolingStart(yb) {
  if ([2,6,10].includes(yb)) return { huo: 1, ling: 3 };
  if ([8,0,4].includes(yb)) return { huo: 2, ling: 10 };
  if ([5,9,1].includes(yb)) return { huo: 3, ling: 10 };
  return { huo: 9, ling: 10 }; // 亥卯未
}
/** 咸池（年支三合）：寅午戌→卯，申子辰→酉，巳酉丑→午，亥卯未→子 */
function xianchiBranch(yb) {
  if ([2,6,10].includes(yb)) return 3;
  if ([8,0,4].includes(yb)) return 9;
  if ([5,9,1].includes(yb)) return 6;
  return 0;
}
/** 華蓋（年支三合墓庫）：寅午戌→戌，申子辰→辰，巳酉丑→丑，亥卯未→未 */
function huagaiBranch(yb) {
  if ([2,6,10].includes(yb)) return 10;
  if ([8,0,4].includes(yb)) return 4;
  if ([5,9,1].includes(yb)) return 1;
  return 7;
}
/** 孤辰寡宿（年支）：亥子丑孤寅寡戌，寅卯辰孤巳寡丑，巳午未孤申寡辰，申酉戌孤亥寡未 */
function guguaBranch(yb) {
  if ([11,0,1].includes(yb)) return { gu: 2, gua: 10 };
  if ([2,3,4].includes(yb)) return { gu: 5, gua: 1 };
  if ([5,6,7].includes(yb)) return { gu: 8, gua: 4 };
  return { gu: 11, gua: 7 }; // 申酉戌
}
/** 破碎（年支）：子午卯酉→巳，寅申巳亥→酉，辰戌丑未→丑 */
function posuiBranch(yb) {
  if ([0,6,3,9].includes(yb)) return 5;
  if ([2,8,5,11].includes(yb)) return 9;
  return 1;
}
/** 蜚廉（年支）：子申丑酉寅戌卯巳辰午巳未午寅未卯申辰酉亥戌子亥丑 */
const FEILIAN = [8,9,10,5,6,7,2,3,4,11,0,1];
/** 天月（生月表）：正戌二巳三辰四寅五未六卯七亥八未九寅十午十一戌十二寅 */
const TIANYUE = [10,5,4,2,7,3,11,7,2,6,10,2];
/** 小限起宮（年支三合）：寅午戌起辰，申子辰起戌，巳酉丑起未，亥卯未起丑 */
function xiaoxianStart(yb) {
  if ([2,6,10].includes(yb)) return 4;
  if ([8,0,4].includes(yb)) return 10;
  if ([5,9,1].includes(yb)) return 7;
  return 1;
}

/** 紫微定位（局數定位法：商數奇偶法，奇退偶進） */
function ziweiBranch(day, ju) {
  const k = Math.ceil(day / ju);
  const diff = k * ju - day;
  const base = 2 + (k - 1); // 寅起
  if (diff === 0) return mod(base, 12);
  return mod(diff % 2 === 1 ? base - diff : base + diff, 12);
}
/** 天府定位：與紫微以寅申軸對稱 */
function tianfuBranch(ziwei) { return mod(4 - ziwei, 12); }

/** 均時差（分鐘）：真太陽時 = 平太陽時 + 均時差（近似式） */
function equationOfTimeMinutes(dateUTC) {
  const start = Date.UTC(dateUTC.getUTCFullYear(), 0, 0);
  const N = Math.floor((dateUTC - start) / DAY_MS);
  const B = 2 * Math.PI * (N - 81) / 364;
  return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
}

/* ---------------- 排盤引擎 ---------------- */
/**
 * computeChart(input)
 * input: {
 *   calendar: 'solar'|'lunar', year, month, day, isLeapMonth(bool, 農曆輸入時),
 *   hour (0-23), minute (0-59), gender: 'M'|'F',
 *   longitude (經度，東經為正), useTrueSolar (bool),
 *   lateZi (bool，晚子時算次日), leapRule: 'auto'|'this'|'next',
 *   name (選填標籤)
 * }
 * 回傳 chart 物件；輸入無效回傳 { error: '...' }。
 */
function computeChart(input) {
  const inp = Object.assign({
    calendar: 'solar', isLeapMonth: false, hour: 0, minute: 0, gender: 'M',
    longitude: 120, useTrueSolar: false, lateZi: true, leapRule: 'auto', name: ''
  }, input || {});

  // 1) 取得國曆日期
  let solar;
  if (inp.calendar === 'lunar') {
    solar = lunarToSolar(inp.year, inp.month, inp.day, !!inp.isLeapMonth);
    if (!solar) return { error: '農曆日期無效（請檢查年份 1900–2100、閏月與日數）' };
  } else {
    if (inp.year < 1900 || inp.year > 2100) return { error: '國曆年份須在 1900–2100' };
    const chk = new Date(Date.UTC(inp.year, inp.month - 1, inp.day));
    if (chk.getUTCFullYear() !== inp.year || chk.getUTCMonth() !== inp.month - 1 || chk.getUTCDate() !== inp.day) {
      return { error: '國曆日期無效' };
    }
    solar = { year: inp.year, month: inp.month, day: inp.day };
  }

  // 2) 真太陽時校正（經度差 4 分鐘/度，標準經線 120°E，另加均時差）
  let dt = new Date(Date.UTC(solar.year, solar.month - 1, solar.day, inp.hour, inp.minute));
  let correctionMinutes = 0;
  if (inp.useTrueSolar) {
    correctionMinutes = (inp.longitude - 120) * 4 + equationOfTimeMinutes(dt);
    dt = new Date(dt.getTime() + correctionMinutes * 60000);
  }
  const corr = {
    year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate(),
    hour: dt.getUTCHours(), minute: dt.getUTCMinutes()
  };

  // 3) 時辰（晚子時：23 時算次日）
  let chartSolar = { year: corr.year, month: corr.month, day: corr.day };
  let hourBranch;
  if (inp.lateZi && corr.hour === 23) {
    const nd = new Date(Date.UTC(corr.year, corr.month - 1, corr.day) + DAY_MS);
    chartSolar = { year: nd.getUTCFullYear(), month: nd.getUTCMonth() + 1, day: nd.getUTCDate() };
    hourBranch = 0;
  } else {
    hourBranch = Math.floor(mod(corr.hour + 1, 24) / 2);
  }

  // 4) 農曆（排盤用）
  const lunar = solarToLunar(chartSolar.year, chartSolar.month, chartSolar.day);
  if (!lunar) return { error: '日期超出農曆表範圍（1900–2100）' };

  // 5) 閏月處理：auto = 十五日（含）前按本月、十六日起按下月
  let effYear = lunar.year, effMonth = lunar.month;
  if (lunar.isLeap) {
    const rule = inp.leapRule === 'this' ? 'this' : inp.leapRule === 'next' ? 'next' : (lunar.day <= 15 ? 'this' : 'next');
    if (rule === 'next') {
      effMonth = lunar.month + 1;
      if (effMonth > 12) { effMonth = 1; effYear += 1; }
    }
  }
  const effDay = lunar.day;
  const yStem = yearStemIndex(effYear);
  const yBranch = yearBranchIndex(effYear);
  const male = inp.gender !== 'F';
  const yangYear = yStem % 2 === 0;

  // 6) 命宮、身宮（寅起正月順數生月；命宮逆數生時、身宮順數生時）
  const mingBranch = mod(2 + (effMonth - 1) - hourBranch, 12);
  const shenBranch = mod(2 + (effMonth - 1) + hourBranch, 12);
  const palaceNameAt = b => PALACES[mod(mingBranch - b, 12)];
  const branchOfPalace = p => mod(mingBranch - p, 12);

  // 7) 宮干與五行局（命宮干支納音）
  const mingStem = stemAtBranch(yStem, mingBranch);
  const nayin = NAYIN_ELEMENT[ganzhiIndex(mingStem, mingBranch) >> 1];
  const ju = JU_NUMBER[nayin];

  // 8) 安星
  const stars = {}; // name -> {branch, cat: 'main'|'aux'|'sha'|'misc'}
  const put = (name, branch, cat) => { stars[name] = { branch: mod(branch, 12), cat }; };

  // 十四主星：紫微系逆布（紫微、隔一機、太陽、武曲、天同、隔二廉貞）
  const zw = ziweiBranch(effDay, ju);
  put('紫微', zw, 'main'); put('天機', zw - 1, 'main'); put('太陽', zw - 3, 'main');
  put('武曲', zw - 4, 'main'); put('天同', zw - 5, 'main'); put('廉貞', zw - 8, 'main');
  // 天府系順布（天府、太陰、貪狼、巨門、天相、天梁、七殺、隔三破軍）
  const tf = tianfuBranch(zw);
  put('天府', tf, 'main'); put('太陰', tf + 1, 'main'); put('貪狼', tf + 2, 'main');
  put('巨門', tf + 3, 'main'); put('天相', tf + 4, 'main'); put('天梁', tf + 5, 'main');
  put('七殺', tf + 6, 'main'); put('破軍', tf + 10, 'main');

  // 輔星
  const zuofu = mod(4 + (effMonth - 1), 12);   // 左輔：辰起正月順數生月
  const youbi = mod(10 - (effMonth - 1), 12);  // 右弼：戌起正月逆數生月
  const wenchang = mod(10 - hourBranch, 12);   // 文昌：戌起子時逆數生時
  const wenqu = mod(4 + hourBranch, 12);       // 文曲：辰起子時順數生時
  put('左輔', zuofu, 'aux'); put('右弼', youbi, 'aux');
  put('文昌', wenchang, 'aux'); put('文曲', wenqu, 'aux');
  put('天魁', KUIYUE[yStem][0], 'aux'); put('天鉞', KUIYUE[yStem][1], 'aux');
  const lucun = LUCUN[yStem];
  put('祿存', lucun, 'aux');
  put('天馬', tianmaBranch(yBranch), 'aux');

  // 煞星
  put('擎羊', lucun + 1, 'sha');  // 祿存前一宮
  put('陀羅', lucun - 1, 'sha');  // 祿存後一宮
  const hl = huolingStart(yBranch);
  const huoDir = (yangYear === male) ? 1 : -1; // 陽男陰女順、陰男陽女逆
  put('火星', hl.huo + huoDir * hourBranch, 'sha');
  put('鈴星', hl.ling + huoDir * hourBranch, 'sha');
  put('地劫', 11 + hourBranch, 'sha'); // 亥起子時順數
  put('地空', 11 - hourBranch, 'sha'); // 亥起子時逆數

  // 雜曜（三合派通行安法，口徑見 README）
  const hongluan = mod(3 - yBranch, 12);       // 紅鸞：卯起子年逆數年支
  put('紅鸞', hongluan, 'misc'); put('天喜', hongluan + 6, 'misc'); // 天喜：紅鸞對宮
  put('天姚', 1 + (effMonth - 1), 'misc');     // 天姚：丑起正月順數生月
  put('咸池', xianchiBranch(yBranch), 'misc');
  const gg = guguaBranch(yBranch);
  put('孤辰', gg.gu, 'misc'); put('寡宿', gg.gua, 'misc');
  put('三台', zuofu + (effDay - 1), 'misc');   // 三台：左輔起初一順數生日
  put('八座', youbi - (effDay - 1), 'misc');   // 八座：右弼起初一逆數生日
  put('恩光', wenchang + effDay - 2, 'misc');  // 恩光：文昌起初一順數生日退一宮
  put('天貴', wenqu + effDay - 2, 'misc');     // 天貴：文曲起初一順數生日退一宮
  put('龍池', 4 + yBranch, 'misc');            // 龍池：辰起子年順數年支
  put('鳳閣', 10 - yBranch, 'misc');           // 鳳閣：戌起子年逆數年支
  put('台輔', 6 + hourBranch, 'misc');         // 台輔：午起子時順數生時
  put('封誥', 2 + hourBranch, 'misc');         // 封誥：寅起子時順數生時
  put('天刑', 9 + (effMonth - 1), 'misc');     // 天刑：酉起正月順數生月
  put('解神', 8 - yBranch, 'misc');            // 解神（年解）：申起子年逆數年支
  put('天巫', 5 + mod((effMonth - 1) * 4, 12), 'misc'); // 天巫：巳起正月順數、隔三宮
  put('天月', TIANYUE[effMonth - 1], 'misc');  // 天月：生月定表
  put('陰煞', 2 - mod((effMonth - 1) * 2, 12), 'misc'); // 陰煞：寅起正月逆數、隔一宮
  put('華蓋', huagaiBranch(yBranch), 'misc');
  put('破碎', posuiBranch(yBranch), 'misc');
  put('蜚廉', FEILIAN[yBranch], 'misc');
  put('龍德', 7 + yBranch, 'misc');            // 龍德：未起子年順數年支
  put('月德', 5 + yBranch, 'misc');            // 月德：巳起子年順數年支
  put('天德', 9 + yBranch, 'misc');            // 天德：酉起子年順數年支
  put('天才', mingBranch + yBranch, 'misc');   // 天才：命宮起子年順數年支
  put('天壽', shenBranch + yBranch, 'misc');   // 天壽：身宮起子年順數年支
  put('天空', 1 + yBranch, 'misc');            // 天空：丑起子年順數年支
  // 旬空二曜：生年干支旬空二支；陽干年截空（截路）在前支、旬空（旬中）在後支，陰干年反之
  const gz = ganzhiIndex(yStem, yBranch);
  const xunStart = gz - (gz % 10); // 旬首干支序
  const emptyBranches = [mod(xunStart + 10, 12), mod(xunStart + 11, 12)]; // 空亡二支（前、後）
  if (yangYear) { put('截空', emptyBranches[0], 'misc'); put('旬空', emptyBranches[1], 'misc'); }
  else { put('旬空', emptyBranches[0], 'misc'); put('截空', emptyBranches[1], 'misc'); }

  // 生年四化
  const sihua = sihuaByStem(yStem);
  Object.keys(stars).forEach(n => {
    stars[n].sihua = sihua[n] || null;
    stars[n].brightness = stars[n].cat === 'main' ? BRIGHTNESS[n][stars[n].branch] : null;
  });

  // 9) 大限：局數起運；陽男陰女順行、陰男陽女逆行
  const daxianForward = (yangYear === male);
  const daxianByBranch = {};
  for (let k = 0; k < 12; k++) {
    const b = mod(mingBranch + (daxianForward ? k : -k), 12);
    daxianByBranch[b] = { index: k, start: ju + 10 * k, end: ju + 10 * k + 9 };
  }
  // 小限：年支三合起宮，男順女逆（虛歲）
  const xxStart = xiaoxianStart(yBranch);
  const xxDir = male ? 1 : -1;
  const xiaoxianByBranch = {};
  for (let a = 1; a <= 97; a++) {
    const b = mod(xxStart + xxDir * (a - 1), 12);
    (xiaoxianByBranch[b] = xiaoxianByBranch[b] || []).push(a);
  }

  // 10) 命主、身主、子斗（斗君：年支起正月逆數生月、順數生時）
  const mingzhu = MINGZHU[mingBranch];
  const shenzhu = SHENZHU[yBranch];
  const ziduoBranch = mod(yBranch - (effMonth - 1) + hourBranch, 12);

  // 11) 組裝宮位
  const palaces = [];
  for (let b = 0; b < 12; b++) {
    const cellStars = Object.keys(stars)
      .filter(n => stars[n].branch === b)
      .map(n => ({ name: n, cat: stars[n].cat, brightness: stars[n].brightness, sihua: stars[n].sihua }));
    const order = { main: 0, aux: 1, sha: 2, misc: 3 };
    cellStars.sort((x, y) => order[x.cat] - order[y.cat]);
    palaces.push({
      branch: b, branchName: BRANCHES[b],
      stem: stemAtBranch(yStem, b), stemName: STEMS[stemAtBranch(yStem, b)],
      palaceIndex: mod(mingBranch - b, 12), name: palaceNameAt(b),
      isShen: b === shenBranch,
      stars: cellStars,
      daxian: daxianByBranch[b],
      xiaoxianAges: xiaoxianByBranch[b] || []
    });
  }

  return {
    input: inp,
    solarInput: solar,
    corrected: corr,
    correctionMinutes: Math.round(correctionMinutes * 10) / 10,
    chartSolar,
    lunar,
    effYear, effMonth, effDay,
    yearStem: yStem, yearBranch: yBranch,
    yearGanzhi: STEMS[yStem] + BRANCHES[yBranch],
    hourBranch, hourName: HOUR_NAMES[hourBranch],
    male, yangYear,
    yinYangGender: (yangYear ? '陽' : '陰') + (male ? '男' : '女'),
    mingBranch, shenBranch, mingStem,
    mingGanzhi: STEMS[mingStem] + BRANCHES[mingBranch],
    ju, juName: JU_NAME[ju], nayin,
    ziweiBranch: zw, tianfuBranch: tf,
    stars, sihua,
    mingzhu, shenzhu,
    ziduoBranch, ziduoPalace: palaceNameAt(ziduoBranch),
    daxianForward,
    palaces,
    palaceNameAt, branchOfPalace
  };
}

/** 三方四正：本宮、對宮、三合兩宮之地支 */
function sanfangBranches(branch) {
  return [branch, mod(branch + 6, 12), mod(branch + 4, 12), mod(branch - 4, 12)];
}
/** 大限四化：以大限命宮之宮干飛化 */
function daxianSihua(chart, daxianIndex) {
  const p = chart.palaces.find(x => x.daxian.index === daxianIndex);
  return p ? sihuaByStem(p.stem) : {};
}
/** 流年資訊：流年干支、流年命宮支、流年四化 */
function liunianInfo(year) {
  const stem = yearStemIndex(year), branch = yearBranchIndex(year);
  return { year, stem, branch, ganzhi: STEMS[stem] + BRANCHES[branch], sihua: sihuaByStem(stem) };
}
/** 虛歲（以農曆年計）：流年 - 生年 + 1 */
function nominalAge(chart, year) { return year - chart.effYear + 1; }
/** 某虛歲所屬大限序（0 起）；未起運回傳 -1 */
function daxianIndexOfAge(chart, age) {
  if (age < chart.ju) return -1;
  return Math.min(11, Math.floor((age - chart.ju) / 10));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    LUNAR_INFO, solarToLunar, lunarToSolar, lunarLeapMonth, lunarMonthDays, lunarLeapDays,
    computeChart, sanfangBranches, daxianSihua, liunianInfo, nominalAge, daxianIndexOfAge,
    ziweiBranch, tianfuBranch, sihuaByStem, STEMS, BRANCHES, PALACES, BRIGHTNESS
  };
}

/* ---------------- UI（瀏覽器） ---------------- */
if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  const GRID_POS = { // 地支 -> [row, col]（4×4，中央 2×2 為資訊區）
    5: [0,0], 6: [0,1], 7: [0,2], 8: [0,3],
    4: [1,0], 9: [1,3],
    3: [2,0], 10: [2,3],
    2: [3,0], 1: [3,1], 0: [3,2], 11: [3,3]
  };
  const state = {
    chart: null, mode: 'benming', daxianIndex: 0,
    liunianYear: new Date().getFullYear(), selectedBranch: 2
  };
  const LS_KEY = 'ziwei.charts.v1';

  function readInput() {
    const cal = document.querySelector('input[name=cal]:checked').value;
    const [hh, mm] = ($('time').value || '00:00').split(':').map(Number);
    const inp = {
      calendar: cal, gender: document.querySelector('input[name=gender]:checked').value,
      hour: hh || 0, minute: mm || 0,
      name: $('name').value.trim(),
      longitude: parseFloat($('longitude').value) || 120,
      useTrueSolar: $('trueSolar').checked,
      lateZi: $('lateZi').checked,
      leapRule: $('leapRule').value
    };
    if (cal === 'solar') {
      const v = $('solarDate').value;
      if (!v) return null;
      const [y, m, d] = v.split('-').map(Number);
      inp.year = y; inp.month = m; inp.day = d;
    } else {
      inp.year = parseInt($('lunarYear').value, 10);
      inp.month = parseInt($('lunarMonth').value, 10);
      inp.day = parseInt($('lunarDay').value, 10);
      inp.isLeapMonth = $('lunarLeap').checked;
    }
    return inp;
  }

  function fillInput(inp) {
    document.querySelector(`input[name=cal][value=${inp.calendar}]`).checked = true;
    document.querySelector(`input[name=gender][value=${inp.gender}]`).checked = true;
    $('name').value = inp.name || '';
    $('time').value = String(inp.hour).padStart(2, '0') + ':' + String(inp.minute).padStart(2, '0');
    $('longitude').value = inp.longitude;
    $('trueSolar').checked = !!inp.useTrueSolar;
    $('lateZi').checked = inp.lateZi !== false;
    $('leapRule').value = inp.leapRule || 'auto';
    if (inp.calendar === 'solar') {
      $('solarDate').value = `${inp.year}-${String(inp.month).padStart(2,'0')}-${String(inp.day).padStart(2,'0')}`;
    } else {
      $('lunarYear').value = inp.year; $('lunarMonth').value = inp.month; $('lunarDay').value = inp.day;
      $('lunarLeap').checked = !!inp.isLeapMonth;
    }
    syncCalPanels();
  }

  function syncCalPanels() {
    const cal = document.querySelector('input[name=cal]:checked').value;
    $('solarPanel').style.display = cal === 'solar' ? '' : 'none';
    $('lunarPanel').style.display = cal === 'lunar' ? '' : 'none';
  }

  function sihuaBadge(type, layer) {
    const cls = { '祿': 'lu', '權': 'quan', '科': 'ke', '忌': 'ji' }[type];
    const prefix = layer === 'dx' ? '限' : layer === 'ln' ? '年' : '';
    return `<span class="sihua ${cls}${layer ? ' layer-' + layer : ''}" title="${layer === 'dx' ? '大限' : layer === 'ln' ? '流年' : '生年'}化${type}">${prefix}${type}</span>`;
  }

  function starHtml(star, layers) {
    let h = `<span class="star ${star.cat}">${star.name}`;
    if (star.brightness) h += `<sup class="bright">${star.brightness}</sup>`;
    if (star.sihua) h += sihuaBadge(star.sihua, '');
    layers.forEach(L => { if (L.map[star.name]) h += sihuaBadge(L.map[star.name], L.key); });
    return h + '</span>';
  }

  function currentLayers() {
    const c = state.chart, layers = [];
    if (!c) return layers;
    if (state.mode === 'daxian') layers.push({ key: 'dx', map: daxianSihua(c, state.daxianIndex) });
    if (state.mode === 'liunian') {
      const age = nominalAge(c, state.liunianYear);
      const di = daxianIndexOfAge(c, age);
      if (di >= 0) layers.push({ key: 'dx', map: daxianSihua(c, di) });
      layers.push({ key: 'ln', map: liunianInfo(state.liunianYear).sihua });
    }
    return layers;
  }

  function palaceNameForMode(branch) {
    // 回傳運限宮名標籤（大限/流年模式）
    const c = state.chart, labels = [];
    if (state.mode === 'daxian' || state.mode === 'liunian') {
      const di = state.mode === 'daxian' ? state.daxianIndex
        : daxianIndexOfAge(c, nominalAge(c, state.liunianYear));
      if (di >= 0) {
        const dxMing = c.palaces.find(p => p.daxian.index === di).branch;
        labels.push({ cls: 'dx-name', text: '限·' + PALACES[mod(dxMing - branch, 12)] });
      }
    }
    if (state.mode === 'liunian') {
      const lnMing = liunianInfo(state.liunianYear).branch;
      labels.push({ cls: 'ln-name', text: '年·' + PALACES[mod(lnMing - branch, 12)] });
    }
    return labels;
  }

  function renderChart() {
    const c = state.chart;
    if (!c) return;
    const layers = currentLayers();
    const sf = sanfangBranches(state.selectedBranch);
    const ln = state.mode === 'liunian' ? liunianInfo(state.liunianYear) : null;
    const grid = $('chart');
    grid.innerHTML = '';

    c.palaces.forEach(p => {
      const [r, col] = GRID_POS[p.branch];
      const cell = document.createElement('div');
      cell.className = 'palace' + (p.branch === state.selectedBranch ? ' selected' : '')
        + (sf.includes(p.branch) && p.branch !== state.selectedBranch ? ' sanfang' : '');
      cell.style.gridRow = r + 1; cell.style.gridColumn = col + 1;
      cell.dataset.branch = p.branch;
      const modeLabels = palaceNameForMode(p.branch)
        .map(l => `<span class="mode-name ${l.cls}">${l.text}</span>`).join('');
      const main = p.stars.filter(s => s.cat === 'main').map(s => starHtml(s, layers)).join('');
      const aux = p.stars.filter(s => s.cat === 'aux').map(s => starHtml(s, layers)).join('');
      const sha = p.stars.filter(s => s.cat === 'sha').map(s => starHtml(s, layers)).join('');
      const misc = p.stars.filter(s => s.cat === 'misc').map(s => starHtml(s, layers)).join('');
      const xx = p.xiaoxianAges.length
        ? p.xiaoxianAges.slice(0, 5).join('·') + (p.xiaoxianAges.length > 5 ? '…' : '') : '';
      cell.innerHTML = `
        <div class="p-head">
          <span class="p-name">${p.name}${p.isShen ? '<span class="shen-badge" title="身宮">身</span>' : ''}</span>
          <span class="p-gz">${p.stemName}${p.branchName}</span>
          ${ln && ln.branch === p.branch ? '<span class="taisui">太歲</span>' : ''}
        </div>
        ${modeLabels ? `<div class="p-mode">${modeLabels}</div>` : ''}
        <div class="p-main">${main || '<span class="empty-palace">空宮</span>'}</div>
        <div class="p-aux">${aux}</div>
        <div class="p-sha">${sha}</div>
        <div class="p-misc">${misc}</div>
        <div class="p-foot">
          <span class="dx-age" title="大限">大限 ${p.daxian.start}–${p.daxian.end}</span>
          <span class="xx-age" title="小限虛歲（12 年一輪）">小限 ${xx}</span>
        </div>`;
      cell.addEventListener('click', () => { state.selectedBranch = p.branch; renderChart(); renderSanfang(); });
      grid.appendChild(cell);
    });

    // 中央資訊區
    const center = document.createElement('div');
    center.className = 'center-info';
    center.style.gridRow = '2 / 4'; center.style.gridColumn = '2 / 4';
    const lunarTxt = `${c.yearGanzhi}年${c.lunar.isLeap ? '閏' : ''}${c.lunar.month}月${c.lunar.day}日 ${c.hourName}時`;
    const leapNote = c.lunar.isLeap && (c.effMonth !== c.lunar.month || c.effYear !== c.lunar.year)
      ? `（閏月按${c.effMonth}月排盤）` : '';
    const solarTxt = `${c.chartSolar.year}-${String(c.chartSolar.month).padStart(2,'0')}-${String(c.chartSolar.day).padStart(2,'0')} ${String(c.input.hour).padStart(2,'0')}:${String(c.input.minute).padStart(2,'0')}`;
    const tsTxt = c.input.useTrueSolar
      ? `<div>真太陽時 ${String(c.corrected.hour).padStart(2,'0')}:${String(c.corrected.minute).padStart(2,'0')}（校正 ${c.correctionMinutes > 0 ? '+' : ''}${c.correctionMinutes} 分）</div>` : '';
    const shenPalace = c.palaces.find(p => p.isShen);
    const shTxt = SIHUA_TABLE[c.yearStem].map((s, i) => `${s}化${SIHUA_NAMES[i]}`).join('、');
    let modeTxt = '';
    if (state.mode === 'daxian') {
      const dp = c.palaces.find(p => p.daxian.index === state.daxianIndex);
      const dm = daxianSihua(c, state.daxianIndex);
      modeTxt = `<div class="mode-info">第${state.daxianIndex + 1}大限 ${dp.name}（${dp.daxian.start}–${dp.daxian.end}歲）大限四化：${Object.keys(dm).map(s => s + '化' + dm[s]).join('、')}</div>`;
    } else if (state.mode === 'liunian' && ln) {
      const age = nominalAge(c, state.liunianYear);
      const di = daxianIndexOfAge(c, age);
      modeTxt = `<div class="mode-info">流年 ${state.liunianYear} ${ln.ganzhi} 虛歲${age}${di >= 0 ? ' 第' + (di + 1) + '大限' : ' 未起運'} 流年四化：${Object.keys(ln.sihua).map(s => s + '化' + ln.sihua[s]).join('、')}</div>`;
    }
    center.innerHTML = `
      <div class="c-title">${c.input.name ? c.input.name + ' · ' : ''}${c.yinYangGender}</div>
      <div>農曆 ${lunarTxt}${leapNote}</div>
      <div>國曆 ${solarTxt}</div>
      ${tsTxt}
      <div>命宮 ${c.mingGanzhi} · 身宮 ${shenPalace.branchName}（${shenPalace.name}）</div>
      <div>五行局 ${c.juName}（${c.ju}歲起運）</div>
      <div>命主 ${c.mingzhu} · 身主 ${c.shenzhu} · 子斗 ${BRANCHES[c.ziduoBranch]}（${c.ziduoPalace}）</div>
      <div>生年四化 ${shTxt}</div>
      ${modeTxt}`;
    grid.appendChild(center);
    renderDaxianBar();
  }

  function renderDaxianBar() {
    const c = state.chart;
    const bar = $('daxianBar');
    bar.innerHTML = '';
    if (state.mode !== 'daxian') { bar.style.display = 'none'; return; }
    bar.style.display = '';
    for (let k = 0; k < 12; k++) {
      const p = c.palaces.find(x => x.daxian.index === k);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dx-btn' + (k === state.daxianIndex ? ' active' : '');
      btn.textContent = `${p.daxian.start}–${p.daxian.end} ${p.name}`;
      btn.addEventListener('click', () => { state.daxianIndex = k; renderChart(); renderSanfang(); });
      bar.appendChild(btn);
    }
  }

  function renderSanfang() {
    const c = state.chart;
    if (!c) return;
    const layers = currentLayers();
    const sel = c.palaces.find(p => p.branch === state.selectedBranch);
    const sf = sanfangBranches(state.selectedBranch);
    const labels = ['本宮', '對宮', '三合', '三合'];
    const starLine = (p, cat) => p.stars.filter(s => s.cat === cat).map(s => starHtml(s, layers)).join(' ') || '—';
    let html = `<h3>三方四正 — ${sel.name}（${sel.stemName}${sel.branchName}）</h3><div class="sf-grid">`;
    sf.forEach((b, i) => {
      const p = c.palaces.find(x => x.branch === b);
      html += `<div class="sf-cell${i === 0 ? ' self' : ''}">
        <div class="sf-head">${labels[i]} · ${p.name}（${p.stemName}${p.branchName}）</div>
        <div>主星：${starLine(p, 'main')}</div>
        <div>輔星：${starLine(p, 'aux')}</div>
        <div>煞星：${starLine(p, 'sha')}</div>
        <div class="sf-misc">雜曜：${starLine(p, 'misc')}</div>
      </div>`;
    });
    html += '</div>';
    // 摘要：四化與煞忌落點
    const jiStar = Object.keys(c.sihua).find(s => c.sihua[s] === '忌');
    const jiPalace = c.palaces.find(p => p.stars.some(s => s.name === jiStar));
    const shaInSf = sf.flatMap(b => c.palaces.find(p => p.branch === b).stars.filter(s => s.cat === 'sha').map(s => s.name));
    html += `<p class="sf-summary">生年化忌（${jiStar}）在${jiPalace.name}；三方四正內煞星：${shaInSf.length ? shaInSf.join('、') : '無'}。</p>`;
    $('sanfang').innerHTML = html;
  }

  function renderTable() {
    const c = state.chart;
    if (!c) return;
    const rows = [...c.palaces].sort((a, b) => a.palaceIndex - b.palaceIndex).map(p => {
      const f = cat => p.stars.filter(s => s.cat === cat)
        .map(s => s.name + (s.brightness ? `(${s.brightness})` : '') + (s.sihua ? `化${s.sihua}` : '')).join('、') || '—';
      return `<tr><td>${p.name}${p.isShen ? '（身）' : ''}</td><td>${p.stemName}${p.branchName}</td>
        <td>${f('main')}</td><td>${f('aux')}</td><td>${f('sha')}</td><td>${f('misc')}</td>
        <td>${p.daxian.start}–${p.daxian.end}</td><td>${p.xiaoxianAges.join('·')}</td></tr>`;
    }).join('');
    $('palaceTable').querySelector('tbody').innerHTML = rows;
  }

  function renderAll() { renderChart(); renderSanfang(); renderTable(); }

  /* localStorage：最近命盤 */
  function loadSaved() {
    try { return JSON.parse(localStorage.getItem(LS_KEY)) || []; } catch (e) { return []; }
  }
  function saveChart(inp) {
    const list = loadSaved();
    const key = JSON.stringify(inp);
    const filtered = list.filter(x => JSON.stringify(x.input) !== key);
    filtered.unshift({ id: Date.now(), input: inp });
    localStorage.setItem(LS_KEY, JSON.stringify(filtered.slice(0, 20)));
    renderSaved();
  }
  function renderSaved() {
    const list = loadSaved();
    const box = $('savedList');
    if (!list.length) { box.innerHTML = '<span class="hint">尚無紀錄</span>'; return; }
    box.innerHTML = '';
    list.forEach(item => {
      const i = item.input;
      const label = `${i.name ? i.name + ' ' : ''}${i.calendar === 'lunar' ? '農曆' : ''}${i.year}-${i.month}-${i.day} ${String(i.hour).padStart(2,'0')}:${String(i.minute).padStart(2,'0')} ${i.gender === 'F' ? '女' : '男'}`;
      const chip = document.createElement('span');
      chip.className = 'saved-chip';
      chip.innerHTML = `<button type="button" class="saved-load">${label}</button><button type="button" class="saved-del" title="刪除">×</button>`;
      chip.querySelector('.saved-load').addEventListener('click', () => { fillInput(i); doChart(false); });
      chip.querySelector('.saved-del').addEventListener('click', () => {
        localStorage.setItem(LS_KEY, JSON.stringify(loadSaved().filter(x => x.id !== item.id)));
        renderSaved();
      });
      box.appendChild(chip);
    });
  }

  function doChart(save = true) {
    const inp = readInput();
    if (!inp) { $('error').textContent = '請輸入出生日期'; return; }
    const c = computeChart(inp);
    if (c.error) { $('error').textContent = c.error; return; }
    $('error').textContent = '';
    state.chart = c;
    state.selectedBranch = c.mingBranch;
    const age = nominalAge(c, state.liunianYear);
    const di = daxianIndexOfAge(c, age);
    state.daxianIndex = di >= 0 ? di : 0;
    renderAll();
    if (save) saveChart(inp);
  }

  function init() {
    document.querySelectorAll('input[name=cal]').forEach(r => r.addEventListener('change', syncCalPanels));
    $('lonPreset').addEventListener('change', e => { if (e.target.value) $('longitude').value = e.target.value; });
    $('chartBtn').addEventListener('click', () => doChart(true));
    document.querySelectorAll('.mode-tab').forEach(t => t.addEventListener('click', () => {
      state.mode = t.dataset.mode;
      document.querySelectorAll('.mode-tab').forEach(x => x.classList.toggle('active', x === t));
      $('liunianBar').style.display = state.mode === 'liunian' ? '' : 'none';
      renderChart(); renderSanfang();
    }));
    const ly = $('liunianYear');
    ly.value = state.liunianYear;
    ly.addEventListener('change', () => { state.liunianYear = parseInt(ly.value, 10) || state.liunianYear; renderChart(); renderSanfang(); });
    $('lnPrev').addEventListener('click', () => { state.liunianYear--; ly.value = state.liunianYear; renderChart(); renderSanfang(); });
    $('lnNext').addEventListener('click', () => { state.liunianYear++; ly.value = state.liunianYear; renderChart(); renderSanfang(); });
    $('printBtn').addEventListener('click', () => window.print());
    // 預設範例：1990-01-27 00:30 男（庚午正月初一子時）
    fillInput({ calendar: 'solar', year: 1990, month: 1, day: 27, hour: 0, minute: 30, gender: 'M',
      longitude: 120, useTrueSolar: false, lateZi: true, leapRule: 'auto', name: '' });
    renderSaved();
    doChart(false);
  }
  document.addEventListener('DOMContentLoaded', init);
}

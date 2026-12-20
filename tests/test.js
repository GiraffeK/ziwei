'use strict';
/* 紫微斗數排盤引擎測試：node tests/test.js
 * 命例期望值以三合派通行安星訣手算核對（見 README 驗證段）。
 */
const assert = require('assert');
const Z = require('../app.js');
const B = Z.BRANCHES;
let passed = 0;
function eq(actual, expected, msg) {
  assert.strictEqual(actual, expected, `${msg}：期望 ${expected}，實得 ${actual}`);
  passed++;
}
function starBranch(c, name) { return B[c.stars[name].branch]; }
function palaceStars(c, palaceIndex, cat) {
  return c.palaces.find(p => p.palaceIndex === palaceIndex)
    .stars.filter(s => !cat || s.cat === cat).map(s => s.name);
}

/* ---------- 農曆轉換錨點（已知曆日） ---------- */
function L(y, m, d) { const r = Z.solarToLunar(y, m, d); return r ? `${r.year}-${r.month}-${r.day}${r.isLeap ? '閏' : ''}` : 'null'; }
eq(L(2024, 2, 10), '2024-1-1', '2024 春節');
eq(L(2025, 1, 29), '2025-1-1', '2025 春節');
eq(L(2025, 7, 25), '2025-6-1閏', '2025 閏六月初一');
eq(L(2025, 8, 23), '2025-7-1', '2025 閏六月後七月初一');
eq(L(2023, 3, 22), '2023-2-1閏', '2023 閏二月初一');
eq(L(2026, 2, 17), '2026-1-1', '2026 春節');
eq(L(2026, 9, 25), '2026-8-15', '2026 中秋');
eq(L(2026, 12, 20), '2026-11-12', '2026-12-20 農曆');
eq(L(1990, 1, 27), '1990-1-1', '1990 春節');
eq(L(1996, 2, 19), '1996-1-1', '1996 春節');
eq(L(2000, 2, 5), '2000-1-1', '2000 春節');
eq(L(1949, 10, 1), '1949-8-10', '1949-10-01 農曆八月初十');
// 來回轉換
[[2025, 6, 15, true], [2023, 2, 29, true], [2026, 11, 12, false], [1990, 1, 1, false]].forEach(([y, m, d, leap]) => {
  const s = Z.lunarToSolar(y, m, d, leap);
  const back = Z.solarToLunar(s.year, s.month, s.day);
  eq(`${back.year}-${back.month}-${back.day}-${back.isLeap}`, `${y}-${m}-${d}-${leap}`, `農曆來回 ${y}-${m}-${d}${leap ? '閏' : ''}`);
});
eq(Z.lunarToSolar(2025, 6, 30, true), null, '2025 閏六月僅 29 天，三十日無效');
eq(Z.lunarLeapMonth(2025), 6, '2025 閏六月');

/* ---------- 命例一：1990-01-27 00:30 男（庚午正月初一子時） ---------- */
{
  const c = Z.computeChart({ calendar: 'solar', year: 1990, month: 1, day: 27, hour: 0, minute: 30, gender: 'M' });
  eq(c.yearGanzhi, '庚午', '例1 年干支');
  eq(c.mingGanzhi, '戊寅', '例1 命宮干支');
  eq(c.juName, '土五局', '例1 五行局');
  eq(B[c.shenBranch], '寅', '例1 身宮');
  eq(starBranch(c, '紫微'), '午', '例1 紫微');
  eq(starBranch(c, '天府'), '戌', '例1 天府');
  eq(starBranch(c, '天機'), '巳', '例1 天機');
  eq(starBranch(c, '太陽'), '卯', '例1 太陽');
  eq(starBranch(c, '武曲'), '寅', '例1 武曲');
  eq(starBranch(c, '天同'), '丑', '例1 天同');
  eq(starBranch(c, '廉貞'), '戌', '例1 廉貞');
  eq(starBranch(c, '太陰'), '亥', '例1 太陰');
  eq(starBranch(c, '貪狼'), '子', '例1 貪狼');
  eq(starBranch(c, '巨門'), '丑', '例1 巨門');
  eq(starBranch(c, '天相'), '寅', '例1 天相');
  eq(starBranch(c, '天梁'), '卯', '例1 天梁');
  eq(starBranch(c, '七殺'), '辰', '例1 七殺');
  eq(starBranch(c, '破軍'), '申', '例1 破軍');
  eq(palaceStars(c, 0, 'main').join('，'), '武曲，天相', '例1 命宮主星');
  eq(c.stars['武曲'].sihua, '權', '例1 武曲化權');
  eq(c.stars['太陽'].sihua, '祿', '例1 太陽化祿');
  eq(c.stars['太陰'].sihua, '科', '例1 太陰化科');
  eq(c.stars['天同'].sihua, '忌', '例1 天同化忌');
  eq(starBranch(c, '左輔'), '辰', '例1 左輔');
  eq(starBranch(c, '右弼'), '戌', '例1 右弼');
  eq(starBranch(c, '文昌'), '戌', '例1 文昌');
  eq(starBranch(c, '文曲'), '辰', '例1 文曲');
  eq(starBranch(c, '天魁'), '丑', '例1 天魁');
  eq(starBranch(c, '天鉞'), '未', '例1 天鉞');
  eq(starBranch(c, '祿存'), '申', '例1 祿存');
  eq(starBranch(c, '擎羊'), '酉', '例1 擎羊');
  eq(starBranch(c, '陀羅'), '未', '例1 陀羅');
  eq(starBranch(c, '天馬'), '申', '例1 天馬');
  eq(starBranch(c, '火星'), '丑', '例1 火星');
  eq(starBranch(c, '鈴星'), '卯', '例1 鈴星');
  eq(starBranch(c, '地空'), '亥', '例1 地空');
  eq(starBranch(c, '地劫'), '亥', '例1 地劫');
  eq(c.mingzhu, '祿存', '例1 命主');
  eq(c.shenzhu, '火星', '例1 身主');
  eq(B[c.ziduoBranch], '午', '例1 子斗');
  eq(c.daxianForward, true, '例1 陽男大限順行');
  eq(c.palaces.find(p => p.branch === 3).daxian.start, 15, '例1 父母宮（卯）第二大限 15 歲');
  eq(c.palaces.find(p => p.branch === 4).xiaoxianAges[0], 1, '例1 小限 1 歲在辰');
  eq(c.stars['紫微'].brightness, '廟', '例1 紫微午廟');
  // 三方四正：命宮寅 -> 寅、申、午、戌
  eq(Z.sanfangBranches(2).map(b => B[b]).join(''), '寅申午戌', '例1 命宮三方四正');
}

/* ---------- 命例二：1996-02-19 00:30 男（丙子正月初一子時） ---------- */
{
  const c = Z.computeChart({ calendar: 'solar', year: 1996, month: 2, day: 19, hour: 0, minute: 30, gender: 'M' });
  eq(c.yearGanzhi, '丙子', '例2 年干支');
  eq(c.mingGanzhi, '庚寅', '例2 命宮干支');
  eq(c.juName, '木三局', '例2 五行局');
  eq(starBranch(c, '紫微'), '辰', '例2 紫微');
  eq(starBranch(c, '天府'), '子', '例2 天府');
  eq(starBranch(c, '天機'), '卯', '例2 天機');
  eq(starBranch(c, '太陽'), '丑', '例2 太陽');
  eq(starBranch(c, '武曲'), '子', '例2 武曲');
  eq(starBranch(c, '天同'), '亥', '例2 天同');
  eq(starBranch(c, '廉貞'), '申', '例2 廉貞');
  eq(starBranch(c, '太陰'), '丑', '例2 太陰');
  eq(starBranch(c, '貪狼'), '寅', '例2 貪狼');
  eq(starBranch(c, '巨門'), '卯', '例2 巨門');
  eq(starBranch(c, '天相'), '辰', '例2 天相');
  eq(starBranch(c, '天梁'), '巳', '例2 天梁');
  eq(starBranch(c, '七殺'), '午', '例2 七殺');
  eq(starBranch(c, '破軍'), '戌', '例2 破軍');
  eq(c.stars['天同'].sihua, '祿', '例2 天同化祿');
  eq(c.stars['天機'].sihua, '權', '例2 天機化權');
  eq(c.stars['文昌'].sihua, '科', '例2 文昌化科');
  eq(c.stars['廉貞'].sihua, '忌', '例2 廉貞化忌');
  eq(c.shenzhu, '火星', '例2 身主');
  eq(B[c.ziduoBranch], '子', '例2 子斗');
  eq(c.daxianForward, true, '例2 陽男順行');
}

/* ---------- 命例三：2000-02-05 12:00 女（庚辰正月初一午時） ---------- */
{
  const c = Z.computeChart({ calendar: 'solar', year: 2000, month: 2, day: 5, hour: 12, minute: 0, gender: 'F' });
  eq(c.yearGanzhi, '庚辰', '例3 年干支');
  eq(c.mingGanzhi, '甲申', '例3 命宮干支');
  eq(c.juName, '水二局', '例3 五行局');
  eq(B[c.shenBranch], '申', '例3 身宮（命身同宮）');
  eq(starBranch(c, '紫微'), '丑', '例3 紫微');
  eq(starBranch(c, '天府'), '卯', '例3 天府');
  eq(starBranch(c, '天機'), '子', '例3 天機');
  eq(starBranch(c, '太陽'), '戌', '例3 太陽');
  eq(starBranch(c, '武曲'), '酉', '例3 武曲');
  eq(starBranch(c, '天同'), '申', '例3 天同');
  eq(starBranch(c, '廉貞'), '巳', '例3 廉貞');
  eq(starBranch(c, '太陰'), '辰', '例3 太陰');
  eq(starBranch(c, '貪狼'), '巳', '例3 貪狼');
  eq(starBranch(c, '巨門'), '午', '例3 巨門');
  eq(starBranch(c, '天相'), '未', '例3 天相');
  eq(starBranch(c, '天梁'), '申', '例3 天梁');
  eq(starBranch(c, '七殺'), '酉', '例3 七殺');
  eq(starBranch(c, '破軍'), '丑', '例3 破軍');
  eq(c.stars['天同'].sihua, '忌', '例3 天同化忌');
  eq(c.mingzhu, '廉貞', '例3 命主');
  eq(c.shenzhu, '文昌', '例3 身主');
  eq(B[c.ziduoBranch], '戌', '例3 子斗');
  eq(c.daxianForward, false, '例3 陽女大限逆行');
  eq(c.palaces.find(p => p.branch === 7).daxian.start, 12, '例3 未宮第二大限 12 歲');
  eq(c.palaces.find(p => p.branch === 10).xiaoxianAges[0], 1, '例3 小限 1 歲在戌');
  eq(c.palaces.find(p => p.branch === 9).xiaoxianAges[0], 2, '例3 小限女逆行 2 歲在酉');
}

/* ---------- 晚子時 / 真太陽時 / 閏月 ---------- */
{
  // 晚子時：1990-01-26 23:30 晚子時算次日 => 與例1 同盤
  const c = Z.computeChart({ calendar: 'solar', year: 1990, month: 1, day: 26, hour: 23, minute: 30, gender: 'M', lateZi: true });
  eq(c.mingGanzhi, '戊寅', '晚子時算次日命宮');
  const c2 = Z.computeChart({ calendar: 'solar', year: 1990, month: 1, day: 26, hour: 23, minute: 30, gender: 'M', lateZi: false });
  eq(c2.lunar.day, 30, '晚子時關閉則仍為臘月三十');
  // 真太陽時：經度 90°E 校正 -120 分（另加均時差），01:30 -> 前一日約 23:xx 子時
  const c3 = Z.computeChart({ calendar: 'solar', year: 1990, month: 1, day: 27, hour: 1, minute: 30, gender: 'M', useTrueSolar: true, longitude: 90, lateZi: true });
  eq(c3.hourBranch, 0, '真太陽時校正後為子時');
  eq(c3.lunar.day, 1, '真太陽時校正後仍正月初一（23時晚子時次日）');
  // 閏月：2025 閏六月十六（國曆 2025-08-09）auto 規則按下月 => 排盤月 7
  const c4 = Z.computeChart({ calendar: 'solar', year: 2025, month: 8, day: 9, hour: 12, minute: 0, gender: 'M' });
  eq(c4.lunar.isLeap, true, '2025-08-09 為閏六月');
  eq(c4.lunar.day, 16, '2025-08-09 閏六月十六');
  eq(c4.effMonth, 7, '閏六月十六按下月排盤');
  const c5 = Z.computeChart({ calendar: 'solar', year: 2025, month: 8, day: 9, hour: 12, minute: 0, gender: 'M', leapRule: 'this' });
  eq(c5.effMonth, 6, '閏月按本月排盤');
  // 農曆輸入等價性
  const c6 = Z.computeChart({ calendar: 'lunar', year: 1990, month: 1, day: 1, hour: 0, minute: 30, gender: 'M' });
  eq(c6.mingGanzhi, '戊寅', '農曆輸入命宮');
  eq(c6.chartSolar.day, 27, '農曆輸入換算國曆');
}

/* ---------- 運限 ---------- */
{
  const c = Z.computeChart({ calendar: 'solar', year: 1990, month: 1, day: 27, hour: 0, minute: 30, gender: 'M' });
  eq(Z.nominalAge(c, 2026), 37, '2026 虛歲');
  eq(Z.daxianIndexOfAge(c, 37), 3, '37 歲第四大限');
  eq(Z.daxianIndexOfAge(c, 4), -1, '未起運');
  const ln = Z.liunianInfo(2026);
  eq(ln.ganzhi, '丙午', '2026 流年干支');
  eq(ln.sihua['天同'], '祿', '2026 流年天同化祿');
  // 第四大限（index 3）：順行 寅+3=巳，宮干辛 -> 巨門祿、太陽權、文曲科、文昌忌
  const dx = Z.daxianSihua(c, 3);
  eq(dx['巨門'], '祿', '第四大限巨門化祿');
  eq(dx['文昌'], '忌', '第四大限文昌化忌');
  // 紫微定位表抽驗（木三局）
  eq(B[Z.ziweiBranch(1, 3)], '辰', '木三局初一紫微辰');
  eq(B[Z.ziweiBranch(2, 3)], '丑', '木三局初二紫微丑');
  eq(B[Z.ziweiBranch(25, 3)], '子', '木三局廿五紫微子');
  eq(B[Z.ziweiBranch(1, 2)], '丑', '水二局初一紫微丑');
  eq(B[Z.ziweiBranch(1, 6)], '酉', '火六局初一紫微酉');
}

/* ---------- 全盤完整性：十四主星各一、星曜總數 ---------- */
{
  const c = Z.computeChart({ calendar: 'solar', year: 1985, month: 6, day: 15, hour: 8, minute: 0, gender: 'F' });
  const mains = Object.keys(c.stars).filter(n => c.stars[n].cat === 'main');
  eq(mains.length, 14, '主星 14 顆');
  eq(Object.keys(c.stars).length, 14 + 8 + 6 + 30, '星曜總數（主14+輔8+煞6+雜30）');
  eq(c.palaces.length, 12, '十二宮');
  eq(c.palaces.reduce((a, p) => a + p.stars.length, 0), Object.keys(c.stars).length, '星曜全數入宮');
}

console.log(`全部測試通過（${passed} 項斷言）`);

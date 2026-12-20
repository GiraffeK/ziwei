'use strict';
/* UI 煙霧測試：以最小 DOM stub 載入 app.js，跑 init 與三種運限模式渲染。
 * 執行：node tests/ui-smoke.js
 */
const assert = require('assert');

class El {
  constructor(tag = 'div') {
    this.tagName = tag; this.children = []; this.style = {}; this.dataset = {};
    this._innerHTML = ''; this.value = ''; this.checked = false; this.textContent = '';
    this._handlers = {};
    const s = new Set();
    this.classList = {
      add: c => s.add(c), remove: c => s.delete(c),
      toggle: (c, f) => { if (f) s.add(c); else s.delete(c); },
      contains: c => s.has(c)
    };
  }
  set innerHTML(v) { this._innerHTML = v; if (v === '') this.children = []; }
  get innerHTML() { return this._innerHTML; }
  appendChild(c) { this.children.push(c); return c; }
  addEventListener(ev, fn) { (this._handlers[ev] = this._handlers[ev] || []).push(fn); }
  click() { (this._handlers.click || []).forEach(f => f({ target: this })); }
  querySelector() { return this._qs || (this._qs = new El()); }
  querySelectorAll() { return []; }
}

const byId = {};
const modeTabs = ['benming', 'daxian', 'liunian'].map(m => { const e = new El('button'); e.dataset.mode = m; return e; });
const calRadios = ['solar', 'lunar'].map(v => { const e = new El('input'); e.value = v; e.checked = v === 'solar'; return e; });
const genderRadios = ['M', 'F'].map(v => { const e = new El('input'); e.value = v; e.checked = v === 'M'; return e; });
let domReady = null;

global.document = {
  getElementById(id) { return byId[id] || (byId[id] = new El()); },
  createElement(tag) { return new El(tag); },
  querySelector(sel) {
    if (sel.includes('name=cal')) return calRadios.find(r => r.checked);
    if (sel.includes('name=gender')) return genderRadios.find(r => r.checked);
    return new El();
  },
  querySelectorAll(sel) {
    if (sel === '.mode-tab') return modeTabs;
    if (sel.includes('name=cal')) return calRadios;
    return [];
  },
  addEventListener(ev, fn) { if (ev === 'DOMContentLoaded') domReady = fn; }
};
global.window = { print() {} };
const store = {};
global.localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); }
};

// 預置輸入欄位值（init 會再 fillInput 範例，此處確保 stub 欄位存在）
['name','time','longitude','trueSolar','lateZi','leapRule','solarDate','lunarYear','lunarMonth','lunarDay',
 'lunarLeap','solarPanel','lunarPanel','error','chart','sanfang','palaceTable','savedList','daxianBar',
 'liunianBar','liunianYear','lnPrev','lnNext','chartBtn','printBtn','lonPreset'].forEach(id => global.document.getElementById(id));
byId.leapRule.value = 'auto';

require('../app.js');
assert(domReady, 'DOMContentLoaded handler 已註冊');
domReady();

const chart = byId.chart;
assert.strictEqual(chart.children.length, 13, `命盤應有 12 宮格＋中央區，實得 ${chart.children.length}`);
const mingCell = chart.children.find(c => c.dataset.branch === 2);
assert(mingCell, '命宮（寅）格存在');
assert(mingCell.innerHTML.includes('武曲'), '命宮格含武曲');
assert(mingCell.innerHTML.includes('化權') || mingCell.innerHTML.includes('>權<'), '命宮格含武曲化權標');
const center = chart.children[chart.children.length - 1];
assert(center.innerHTML.includes('土五局'), '中央區含五行局');
assert(center.innerHTML.includes('命主 祿存'), '中央區含命主');
assert(byId.sanfang.innerHTML.includes('三方四正'), '三方四正面板已渲染');
assert(byId.sanfang.innerHTML.includes('遷移'), '三方四正含對宮遷移');
assert(byId.palaceTable._qs.innerHTML.includes('命宮'), '總表含命宮列');

// 切換大限模式
modeTabs[1].click();
assert(byId.daxianBar.children.length === 12, '大限列 12 顆按鈕');
const cellAfterDx = chart.children.find(c => c.dataset.branch === 2);
assert(cellAfterDx.innerHTML.includes('限·'), '大限模式顯示運限宮名');

// 切換流年模式
modeTabs[2].click();
const anyCell = chart.children.find(c => c.dataset.branch !== undefined);
assert(anyCell.innerHTML.includes('年·'), '流年模式顯示流年宮名');
const taisuiCell = chart.children.find(c => c.innerHTML.includes('太歲'));
assert(taisuiCell, '流年太歲標記存在');

// 排盤按鈕（觸發 localStorage 保存）
byId.chartBtn.click();
const saved = JSON.parse(store['ziwei.charts.v1'] || '[]');
assert.strictEqual(saved.length, 1, '排盤後 localStorage 保存 1 筆');
assert.strictEqual(saved[0].input.year, 1990, '保存內容為範例命盤');

console.log('UI 煙霧測試通過');

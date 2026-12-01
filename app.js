/* 語音記帳 — 用說的記帳、用說的查帳。資料只存在這支手機（localStorage）。 */
(() => {
  'use strict';

  /* ================= 版本與更新紀錄 ================= */
  const APP_VERSION = '1.2.0';
  const CHANGELOG = [
    { v: '1.2.0', date: '2026-12-01', items: [
      '全新「漫畫格」風格：網點背景、粗黑框、漫畫對話框答案、爆炸字金額',
      '新增「帳單」分類（水電瓦斯、電話費、信用卡、保險、訂閱…）',
      '可以自己新增分類：選圖示、取名字、設定語音關鍵字（設定 → 分類與分類預算）',
      '分類預算：每個分類可設每月預算，用到 80% 和超支時會提醒，首頁與統計也會顯示',
      '固定支出（自動記帳）：例如每月 5 號房租，到期自動記一筆，可隨時暫停或刪除',
      '每天提醒記帳：到設定打開後，每天指定時間跳出通知（APK 版）',
      '在紀錄上長按，會出現刪除按鈕（可復原）',
      '修正：清單最底下一筆不會再被麥克風按鈕蓋住；提示訊息出現時麥克風按鈕會往上讓位',
    ] },
    { v: '1.1.3', date: '2026-12-01', items: [
      '用語音查詢指定日期的消費：說「11月29號花了多少」「我在11月29號的消費多少」，直接跳到那天的紀錄並說出總金額',
      '支援更多說法：國字日期（十一月二十九號）、「上個月29號」「這個月1號」「上禮拜三」',
      '只說日期也能查：「11月29號」「11月29號的消費」「那天買了什麼」',
      '新增「更新紀錄」頁面（設定 → 更新紀錄）',
      '統一版本號為 1.1.3',
    ] },
    { v: '1.0.2', date: '2026-12-01', items: [
      'Android APK 改用固定簽章，之後的新版可以直接覆蓋安裝，記帳資料不會不見',
    ] },
    { v: '1.0.1', date: '2026-12-01', items: [
      '第一版 Android APK',
      'APK 使用手機內建的語音辨識，等整句說完再整理',
    ] },
    { v: '1.0.0', date: '2026-12-01', items: [
      '語音記帳：說「午餐牛肉麵 150 元」自動整理出項目、金額、分類、日期、時間',
      '語音查帳：「昨天花了多少？」「這個月餐飲花多少？」',
      '每日紀錄、月曆選日期、關鍵字搜尋',
      '統計：每月總支出、預算、各分類比例',
      '編輯／刪除（可復原）、每月預算、匯出 CSV、深色模式、離線使用',
    ] },
  ];

  /* ================= 資料 ================= */
  const KEY = 'voiceLedger.entries.v1';
  const SKEY = 'voiceLedger.settings.v1';
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } };
  let entries = load(KEY, []);
  let settings = Object.assign({ budget: 0, speakAnswer: true, customCats: [], catBudgets: {}, recurring: [], reminder: { on: false, time: '21:00' } }, load(SKEY, {}));
  const persist = () => {
    try { localStorage.setItem(KEY, JSON.stringify(entries)); localStorage.setItem(SKEY, JSON.stringify(settings)); }
    catch { toast('儲存失敗：手機空間不足或瀏覽器禁止儲存'); }
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ================= 分類 ================= */
  const BASE_CATS = [
    { key: '餐飲', emoji: '🍜', words: ['早餐','午餐','晚餐','宵夜','早午餐','下午茶','點心','便當','飯','麵','粥','湯','水餃','餃子','鍋貼','火鍋','燒烤','烤肉','披薩','漢堡','麥當勞','肯德基','摩斯','星巴克','路易莎','咖啡','拿鐵','美式','茶','奶茶','紅茶','綠茶','飲料','手搖','珍奶','珍珠奶茶','果汁','可樂','啤酒','酒','蛋餅','吐司','三明治','壽司','拉麵','牛肉麵','雞排','滷味','鹹酥雞','甜點','蛋糕','麵包','水果','餐','外送','uber eats','foodpanda','吃','喝','小吃','自助餐','炒飯','滷肉飯','雞腿','排骨','豆漿','饅頭','冰'] },
    { key: '交通', emoji: '🚇', words: ['捷運','公車','客運','計程車','小黃','uber','高鐵','台鐵','火車','加油','油錢','停車','停車費','機票','船票','youbike','悠遊卡','一卡通','etc','過路費','車資','車票','交通','機車','汽車','保養'] },
    { key: '購物', emoji: '🛍️', words: ['買','衣服','褲子','外套','鞋','包包','全聯','家樂福','好市多','超市','蝦皮','momo','網購','7-11','小七','全家','萊爾富','便利商店','寶雅','屈臣氏','手機殼','耳機','化妝品','保養品','日用品','衛生紙','洗髮精','沐浴乳','牙膏','電器','禮物'] },
    { key: '娛樂', emoji: '🎬', words: ['電影','遊戲','ktv','唱歌','演唱會','展覽','門票','netflix','spotify','youtube','旅遊','住宿','飯店','民宿','健身','健身房','運動','球','玩','夾娃娃'] },
    { key: '帳單', emoji: '🧾', words: ['帳單','繳費','水費','電費','瓦斯','瓦斯費','網路費','網路','電話費','手機費','電信','管理費','信用卡','卡費','保險','保費','訂閱','月費','年費','第四台','稅'] },
    { key: '居家', emoji: '🏠', words: ['房租','租金','家具','修理','清潔','家電','裝潢'] },
    { key: '醫療', emoji: '💊', words: ['看醫生','掛號','診所','醫院','藥','藥局','牙醫','健保','看病','口罩'] },
    { key: '學習', emoji: '📚', words: ['書','課','補習','學費','文具','課程','講座','考試'] },
    { key: '其他', emoji: '📦', words: [] },
  ];
  const EMOJIS = ['🐶','🐱','👶','🎁','💄','💇','🏋️','⚽','🎮','🎵','✈️','🏨','⛽','🚗','🛵','🍺','☕','🧋','🍱','🍰','🌱','💡','📱','💻','🎓','💼','💰','🙏','❤️','⭐'];
  let CATS = [];
  function buildCats() {
    const other = BASE_CATS[BASE_CATS.length - 1];
    CATS = [...BASE_CATS.slice(0, -1), ...(settings.customCats || []).map((c) => ({ ...c, custom: true })), other];
  }
  buildCats();
  const catOf = (key) => CATS.find((c) => c.key === key) || CATS[CATS.length - 1];
  function guessCategory(text) {
    const t = text.toLowerCase();
    let best = null, bestLen = 0;
    for (const c of CATS) {
      if (t.includes(c.key)) { if (c.key.length + 10 > bestLen) { best = c.key; bestLen = c.key.length + 10; } }
      for (const w of c.words) if (w.length > bestLen && t.includes(w)) { best = c.key; bestLen = w.length; }
    }
    return best;
  }

  /* ================= 日期工具 ================= */
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
  const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  function dayLabel(s) {
    const d = parseYmd(s), t = today();
    const diff = Math.round((d - t) / 86400000);
    const base = `${d.getMonth() + 1}/${d.getDate()}（${WEEK[d.getDay()]}）`;
    if (diff === 0) return '今天 ' + base;
    if (diff === -1) return '昨天 ' + base;
    if (diff === -2) return '前天 ' + base;
    return (d.getFullYear() !== t.getFullYear() ? d.getFullYear() + '/' : '') + base;
  }
  const weekStart = (d) => addDays(d, -((d.getDay() + 6) % 7)); // 週一開始
  const monthStart = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
  const monthEnd = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0);

  const money = (n) => 'NT$ ' + Number(n || 0).toLocaleString('zh-TW', { maximumFractionDigits: 2 });
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ================= 中文數字 ================= */
  const CN_D = { 零: 0, 〇: 0, 一: 1, 壹: 1, 二: 2, 貳: 2, 兩: 2, 两: 2, 三: 3, 參: 3, 叁: 3, 四: 4, 肆: 4, 五: 5, 伍: 5, 六: 6, 陸: 6, 七: 7, 柒: 7, 八: 8, 捌: 8, 九: 9, 玖: 9 };
  const CN_U = { 十: 10, 拾: 10, 百: 100, 佰: 100, 千: 1000, 仟: 1000 };
  const CN_CHARS = '零〇一壹二貳兩两三參叁四肆五伍六陸七柒八捌九玖十拾百佰千仟萬万';
  function cnToNum(s) {
    let total = 0, section = 0, num = 0, lastUnit = 1, zero = false, any = false;
    for (const ch of s) {
      if (ch in CN_D) { if (CN_D[ch] === 0) zero = true; num = CN_D[ch]; any = true; }
      else if (ch in CN_U) { const u = CN_U[ch]; if (num === 0) num = 1; section += num * u; num = 0; lastUnit = u; zero = false; any = true; }
      else if (ch === '萬' || ch === '万') { section += num; total += (section || 1) * 10000; section = 0; num = 0; lastUnit = 10000; zero = false; any = true; }
    }
    if (!any) return NaN;
    // 口語：一百五 = 150、三千二 = 3200、兩萬五 = 25000
    if (num && !zero && lastUnit >= 100) num *= lastUnit / 10;
    return total + section + num;
  }
  const numOf = (s) => (/^\d+$/.test(s) ? Number(s) : cnToNum(s));

  /* ================= 解析一句話 ================= */
  const DAYNUM = `(\\d{1,2}|[${CN_CHARS}]{1,3})`;
  function extractDate(text) {
    const t0 = today();
    const rules = [
      [/大前天/, () => addDays(t0, -3)],
      [/前天/, () => addDays(t0, -2)],
      [/昨天|昨日|昨晚|昨天晚上/, () => addDays(t0, -1)],
      [/今天|今日|今晚|今早/, () => t0],
      [new RegExp(`(上上個?月|上個?月|這個?月|这个?月|本月)${DAYNUM}[日號号]?`), (m) => {
        const off = /上上/.test(m[1]) ? -2 : /上/.test(m[1]) ? -1 : 0;
        return new Date(t0.getFullYear(), t0.getMonth() + off, numOf(m[2]));
      }],
      [new RegExp(`(\\d{4})[/\\-年](\\d{1,2})[/\\-月](\\d{1,2})[日號号]?`), (m) => new Date(+m[1], +m[2] - 1, +m[3])],
      [new RegExp(`${DAYNUM}月${DAYNUM}[日號号]?`), (m) => {
        const mo = numOf(m[1]), da = numOf(m[2]);
        let d = new Date(t0.getFullYear(), mo - 1, da);
        if (d > t0) d = new Date(t0.getFullYear() - 1, mo - 1, da); // 說「12月30號」但今天才 12/1 → 去年
        return d;
      }],
      [/(^|[^\d])(\d{1,2})\/(\d{1,2})(?![\d])/, (m) => { let d = new Date(t0.getFullYear(), +m[2] - 1, +m[3]); if (d > t0) d.setFullYear(d.getFullYear() - 1); return d; }, true],
      [/(上上|上|這|这|本)?(?:個)?(?:週|周|禮拜|星期)([一二三四五六日天])/, (m) => {
        const idx = '日一二三四五六'.indexOf(m[2] === '天' ? '日' : m[2]);
        const mon = weekStart(t0);
        const offset = idx === 0 ? 6 : idx - 1;
        const back = m[1] === '上上' ? 14 : m[1] === '上' ? 7 : 0;
        let d = addDays(mon, offset - back);
        if (!m[1] && d > t0) d = addDays(d, -7);
        return d;
      }],
      [new RegExp(`${DAYNUM}[號号]`), (m) => { const da = numOf(m[1]); let d = new Date(t0.getFullYear(), t0.getMonth(), da); if (d > t0) d = new Date(t0.getFullYear(), t0.getMonth() - 1, da); return d; }],
    ];
    for (const [re, fn, keepPrefix] of rules) {
      const m = text.match(re);
      if (m) { const d = fn(m); if (d && !isNaN(d)) return { date: d, rest: text.replace(m[0], keepPrefix ? (m[1] || '') + ' ' : ' ') }; }
    }
    return { date: null, rest: text };
  }

  function extractTime(text) {
    const re = new RegExp(`(早上|上午|中午|下午|晚上|半夜|凌晨)?\\s*(\\d{1,2}|[${CN_CHARS}]{1,3})\\s*(?:點|点|:|：)\\s*(\\d{1,2}|半|[${CN_CHARS}]{1,3})?\\s*分?`);
    const m = text.match(re);
    if (!m) return { time: null, rest: text };
    let h = numOf(m[2]);
    let mi = m[3] === '半' ? 30 : m[3] ? numOf(m[3]) : 0;
    if (isNaN(h) || h > 24 || isNaN(mi) || mi > 59) return { time: null, rest: text };
    if ((m[1] === '下午' || m[1] === '晚上') && h < 12) h += 12;
    if (m[1] === '中午' && h < 6) h += 12;
    return { time: `${pad(h % 24)}:${pad(mi)}`, rest: text.replace(m[0], ' ') };
  }

  const UNIT = '(?:元|塊錢|塊|块钱|块|圓|圆|塊半|NT|台幣|dollars?)';
  function extractAmount(text) {
    const cands = [];
    let m;
    const reA = new RegExp(`(?:NT\\$?|\\$)?\\s*(\\d[\\d,]*(?:\\.\\d+)?)\\s*(萬|万|千|k|K)?\\s*(${UNIT})?`, 'g');
    while ((m = reA.exec(text))) {
      let v = parseFloat(m[1].replace(/,/g, ''));
      if (m[2]) v *= /萬|万/.test(m[2]) ? 10000 : 1000;
      if (m[3] && m[3].includes('半')) v += 0.5;
      cands.push({ v, unit: !!m[3] || /NT|\$/.test(m[0]), str: m[0], idx: m.index });
    }
    const reC = new RegExp(`([${CN_CHARS}]+)\\s*(${UNIT})`, 'g');
    while ((m = reC.exec(text))) {
      const v = cnToNum(m[1]);
      if (!isNaN(v) && v > 0) cands.push({ v, unit: true, str: m[0], idx: m.index });
    }
    // 沒有「元」的中文數字，前後是空白或句首句尾（「牛肉麵一百五」「兩萬五 機票」）
    const reTok = new RegExp(`([${CN_CHARS}]*[十百千萬万][${CN_CHARS}]*)(?=\\s|$)`, 'g');
    while ((m = reTok.exec(text))) {
      const v = cnToNum(m[1]);
      if (!isNaN(v) && v > 0 && !cands.some((c) => c.idx <= m.index && m.index < c.idx + c.str.length)) cands.push({ v, unit: false, str: m[1], idx: m.index });
    }
    const valid = cands.filter((c) => c.v > 0 && c.v < 1e8);
    if (!valid.length) return { amount: null, rest: text };
    const pick = valid.find((c) => c.unit) || valid[valid.length - 1];
    return { amount: Math.round(pick.v * 100) / 100, rest: text.slice(0, pick.idx) + ' ' + text.slice(pick.idx + pick.str.length) };
  }

  const MEAL_TIME = [['早午餐', '10:30'], ['早餐', '08:00'], ['午餐', '12:00'], ['下午茶', '15:00'], ['晚餐', '18:30'], ['宵夜', '22:30']];
  function cleanItem(s) {
    return s
      .replace(/(?:NT\$?|\$)/gi, ' ')
      .replace(/(我|剛剛|剛才|花了|花費|付了|總共|一共|大概|大約|左右|塊錢|的錢|記一下|記帳|幫我)/g, ' ')
      .replace(/(花|付|錢|元|塊|共)(?=\s|$)/g, ' ')
      .replace(/(吃了|吃|喝了|喝|買了|搭了|搭|坐了|坐|看了|去了)/g, ' ')
      .replace(/[，。,.!！?？、～~：:；;「」"'（）()\-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^(了|在)\s*/, '')
      .slice(0, 30);
  }

  /** 解析成「一筆記帳」草稿 */
  function parseEntry(text) {
    const raw = text.trim();
    let { date, rest } = extractDate(raw);
    let tr = extractTime(rest); rest = tr.rest;
    const ar = extractAmount(rest); rest = ar.rest;
    let item = cleanItem(rest);
    const category = guessCategory(raw) || '其他';
    let time = tr.time;
    if (!time) {
      const meal = MEAL_TIME.find(([w]) => raw.includes(w));
      const isToday = !date || ymd(date) === ymd(today());
      time = meal ? meal[1] : isToday ? nowHM() : '12:00';
      if (isToday && meal && meal[1] > nowHM()) time = nowHM();
    }
    if (!item) item = category;
    return { item, amount: ar.amount, category, date: ymd(date || today()), time, said: raw };
  }

  /** 判斷是不是「查詢」，是的話回傳查詢條件 */
  function parseQuery(text) {
    const t = text.replace(/\s+/g, '');
    const { date: day, rest } = extractDate(t);
    const amount = extractAmount(rest).amount;
    // 只說了日期、沒有金額也沒有其他項目（「11月29號」「11月29號的消費」「那天買了什麼」）也當成查詢
    const leftover = rest.replace(/(我|在|的|那天|當天|這天|那一天|消費|花費|花了|花|支出|開銷|買了|買|什麼|哪些|東西|紀錄|記錄|明細|錢|呢|嗎|有|多少|查詢|查一下|查|看看|看|幫我|一下|總共|了)/g, '').replace(/[？?！!。，,、\s]/g, '');
    const asks = /(多少|幾塊|幾元|查詢|查|總共|統計|哪些|什麼|花在哪|紀錄|記錄|明細|消費|支出|開銷)/.test(t) || (day && amount == null && !leftover);
    if (!asks) return null;
    if (amount != null && !/多少|幾/.test(t)) return null; // 有金額就是記帳，例如「早餐總共 85 元」
    const t0 = today();
    let range = null;
    const R = (from, to, label) => ({ from: ymd(from), to: ymd(to), label });
    if (day) range = { ...R(day, day, dayLabel(ymd(day))), day: true };
    else if (/上上(個)?(週|周|禮拜|星期)(?![一二三四五六日天])/.test(t)) { const s = addDays(weekStart(t0), -14); range = R(s, addDays(s, 6), '上上週'); }
    else if (/上(個)?(週|周|禮拜|星期)(?![一二三四五六日天])/.test(t)) { const s = addDays(weekStart(t0), -7); range = R(s, addDays(s, 6), '上週'); }
    else if (/(這|这|本)(個)?(週|周|禮拜|星期)(?![一二三四五六日天])/.test(t)) range = R(weekStart(t0), t0, '本週');
    else if (/上(個)?月/.test(t)) { const s = new Date(t0.getFullYear(), t0.getMonth() - 1, 1); range = R(s, monthEnd(s), `${s.getMonth() + 1} 月`); }
    else if (/(這|这|本)(個)?月/.test(t)) range = R(monthStart(t0), t0, `${t0.getMonth() + 1} 月`);
    else if (/今年/.test(t)) range = R(new Date(t0.getFullYear(), 0, 1), t0, `${t0.getFullYear()} 年`);
    else if (/最近(一|1)?(週|周|星期|禮拜)|最近(七|7)天/.test(t)) range = R(addDays(t0, -6), t0, '最近 7 天');
    else if (/最近(三十|30)天|最近一個月/.test(t)) range = R(addDays(t0, -29), t0, '最近 30 天');
    else {
      const mo = t.match(new RegExp(`${DAYNUM}月(?!${DAYNUM}[日號号]?)`));
      if (mo) { const m = numOf(mo[1]); let s = new Date(t0.getFullYear(), m - 1, 1); if (s > t0) s = new Date(t0.getFullYear() - 1, m - 1, 1); range = R(s, monthEnd(s), `${m} 月`); }
      else range = { ...R(t0, t0, dayLabel(ymd(t0))), day: true };
    }
    const cat = (() => {
      const g = guessCategory(t.replace(/花|多少|錢|查|買了|買|什麼|哪些|東西|消費|吃了|吃|喝了|喝/g, ''));
      return g && g !== '其他' ? g : null;
    })();
    return { ...range, cat, question: text.trim() };
  }

  /* ================= 語音辨識（瀏覽器 / APK 外掛） ================= */
  const WebSR = window.SpeechRecognition || window.webkitSpeechRecognition;
  // 在 claude.ai 預覽頁裡：用平台提供的聽寫（瀏覽器麥克風在預覽框裡被封鎖）
  let dict = null, dl = null;
  if (window.claude && typeof window.claude.use === 'function') {
    window.claude.use('dictation').then((d) => { dict = d; if (overlay && overlay.type === 'voice' && !overlay.listening) renderVoice(); if (tab === 'settings') render(); }).catch(() => {});
    window.claude.use('downloads').then((d) => { dl = d; }).catch(() => {});
  }
  const capSR = () => window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.SpeechRecognition;
  const speech = {
    listening: false, rec: null,
    supported() { return !!(capSR() || dict || WebSR); },
    async start(h) {
      if (this.listening) return;
      const P = capSR();
      if (P) { // APK（Capacitor）裡使用 Android 內建語音辨識
        let sub = null, last = '';
        this._capAborted = false;
        try {
          const perm = P.checkPermissions ? await P.checkPermissions() : null;
          if (perm && perm.speechRecognition !== 'granted') {
            const r = await P.requestPermissions();
            if (r.speechRecognition !== 'granted') return h.onError('not-allowed');
          }
          sub = await P.addListener('partialResults', (d) => { last = (d.matches && d.matches[0]) || last; if (last) h.onPartial(last); });
          this.listening = true;
          // partialResults:false → start() 會等到整句辨識完才回傳
          const res = await P.start({ language: 'zh-TW', maxResults: 1, partialResults: false, popup: false });
          this.listening = false;
          if (sub) sub.remove();
          if (this._capAborted) return;
          h.onEnd(((res && res.matches && res.matches[0]) || last || '').trim());
        } catch (e) {
          this.listening = false;
          if (sub) sub.remove();
          if (this._capAborted) return;
          const m = String((e && e.message) || e);
          h.onError(/permission/i.test(m) ? 'not-allowed' : /no match|no speech|speech timeout/i.test(m) ? 'no-speech'
            : /network/i.test(m) ? 'network' : /busy/i.test(m) ? 'rate_limited' : m);
        }
        return;
      }
      if (dict) { // claude.ai 預覽：平台聽寫
        let finalText = '', timer = null, done = false;
        const offs = [];
        const arm = (ms) => { clearTimeout(timer); timer = setTimeout(() => { dict.stop().catch(() => {}); }, ms); };
        const finish = (err) => {
          if (done) return; done = true; clearTimeout(timer); offs.forEach((f) => f());
          this.listening = false; this._dictStop = this._dictAbort = null;
          const t = finalText.trim();
          if (!t && err) h.onError(err); else h.onEnd(t);
        };
        offs.push(dict.onPartial(({ text }) => { if (text) { h.onPartial((finalText + text).trim()); arm(2500); } }));
        offs.push(dict.onFinal(({ text }) => { finalText += text; h.onPartial(finalText.trim()); arm(1200); }));
        offs.push(dict.onState(({ state, reason }) => {
          if (state === 'idle' && reason) finish(['stopped', 'viewer_stopped', 'hidden'].includes(reason) ? 'no-speech' : reason);
        }));
        this.listening = true;
        this._dictStop = () => dict.stop().catch(() => {});
        this._dictAbort = () => { done = true; clearTimeout(timer); offs.forEach((f) => f()); this.listening = false; this._dictStop = this._dictAbort = null; dict.stop().catch(() => {}); };
        arm(8000);
        dict.start().catch((e) => finish((e && e.code) || 'upstream_error'));
        return;
      }
      if (!WebSR) return h.onError('unsupported');
      const r = new WebSR();
      r.lang = 'zh-TW'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
      let finalText = '', interim = '', err = null;
      r.onresult = (e) => {
        interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) finalText += res[0].transcript; else interim += res[0].transcript;
        }
        h.onPartial(finalText + interim);
      };
      r.onerror = (e) => { err = e.error; };
      r.onend = () => {
        this.listening = false; this.rec = null;
        const text = (finalText || interim).trim();
        if (!text && err) h.onError(err); else h.onEnd(text);
      };
      this.rec = r; this.listening = true;
      try { r.start(); } catch (e) { this.listening = false; h.onError(String(e.message || e)); }
    },
    stop() {
      const P = capSR();
      if (P) { try { P.stop(); } catch {} return; }
      if (this._dictStop) return this._dictStop();
      if (this.rec) try { this.rec.stop(); } catch {}
    },
    abort() {
      const P = capSR();
      if (P) { this._capAborted = true; try { P.stop(); } catch {} this.listening = false; return; }
      if (this._dictAbort) return this._dictAbort();
      if (this.rec) { try { this.rec.onend = null; this.rec.abort(); } catch {} this.rec = null; }
      this.listening = false;
    },
  };
  const SPEECH_ERR = {
    'not-allowed': '沒有麥克風權限。請到瀏覽器或手機設定允許「麥克風」。',
    'service-not-allowed': '這個瀏覽器不允許語音辨識，可以改用下面的打字輸入。',
    'no-speech': '沒有聽到聲音，再按一次麥克風試試。',
    'audio-capture': '找不到麥克風。',
    'network': '語音辨識需要網路連線。',
    'unsupported': '這個瀏覽器不支援語音辨識。可以用下面的輸入框，搭配鍵盤上的🎤語音輸入。',
    'aborted': '',
    'dismissed': '需要先允許聽寫才能用說的，再按一次麥克風。',
    'unavailable': '這裡無法使用語音，請用下面的打字輸入。',
    'rate_limited': '語音服務忙碌中，稍等一下再試。',
    'upstream_error': '麥克風或語音服務出了問題，再試一次。',
    'no_gesture': '請直接點麥克風按鈕開始。',
  };
  function say(text) {
    if (!settings.speakAnswer || !('speechSynthesis' in window)) return;
    try { const u = new SpeechSynthesisUtterance(text); u.lang = 'zh-TW'; u.rate = 1.05; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {}
  }

  /* ================= 圖示（內嵌 SVG，離線可用） ================= */
  const P_ = {
    mic: 'M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z',
    home: 'M12 3 2 12h3v8h6v-6h2v6h6v-8h3L12 3Z',
    cal: 'M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Zm0 16H5V9h14v11ZM7 11h5v5H7z',
    chart: 'M5 9h3v11H5zm5.5-5h3v16h-3zM16 13h3v7h-3z',
    gear: 'M19.14 12.94a7.07 7.07 0 0 0 0-1.88l2.03-1.58-1.92-3.32-2.39.96a7.1 7.1 0 0 0-1.63-.94L14.87 3.6h-3.84l-.36 2.58c-.58.24-1.13.55-1.63.94l-2.39-.96-1.92 3.32 2.03 1.58a7.07 7.07 0 0 0 0 1.88l-2.03 1.58 1.92 3.32 2.39-.96c.5.39 1.05.7 1.63.94l.36 2.58h3.84l.36-2.58c.58-.24 1.13-.55 1.63-.94l2.39.96 1.92-3.32-2.03-1.58ZM12.95 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z',
    close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
    left: 'M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z',
    right: 'M8.59 16.59 10 18l6-6-6-6-1.41 1.41L13.17 12z',
    search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5Zm-6 0A4.5 4.5 0 1 1 14 9.5 4.49 4.49 0 0 1 9.5 14Z',
    check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
    arrow: 'M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z',
    trash: 'M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12ZM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4Z',
    send: 'M2.01 21 23 12 2.01 3 2 10l15 2-15 2z',
    bulb: 'M9 21h6v-1H9v1Zm3-19a7 7 0 0 0-4 12.74V17h8v-2.26A7 7 0 0 0 12 2Z',
  };
  const ic = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${P_[n]}"/></svg>`;

  /* ================= 狀態與畫面 ================= */
  const $view = document.getElementById('view');
  const $nav = document.getElementById('nav');
  const $ov = document.getElementById('overlay-root');
  let tab = 'home';
  let rec = { from: ymd(today()), to: ymd(today()), label: '', cat: null, search: '', answer: null };
  let statMonth = monthStart(today());
  let overlay = null; // { type:'voice' } | { type:'confirm', draft, editId }

  const inRange = (e, from, to) => e.date >= from && e.date <= to;
  const sortDesc = (a, b) => (b.date + b.time).localeCompare(a.date + a.time);
  const sum = (arr) => arr.reduce((s, e) => s + Number(e.amount || 0), 0);
  const monthKey = (ds) => ds.slice(0, 7);
  /** 某分類在某月（YYYY-MM）的花費與預算狀態 */
  function catBudgetStatus(cat, ym) {
    const budget = Number((settings.catBudgets || {})[cat] || 0);
    if (!budget) return null;
    const spent = sum(entries.filter((e) => e.category === cat && monthKey(e.date) === ym));
    return { budget, spent, left: budget - spent, pct: spent / budget };
  }

  function entryRow(e, showDate) {
    const c = catOf(e.category);
    return `<div class="entry-wrap" data-id="${e.id}"><button class="entry" data-act="edit" data-id="${e.id}">
      <span class="cat-dot" aria-hidden="true">${c.emoji}</span>
      <span class="main"><span class="title">${esc(e.item)}</span>
      <span class="meta">${showDate ? esc(dayLabel(e.date)) + '・' : ''}${esc(e.time)}・${esc(e.category)}${e.auto ? '・自動' : ''}</span></span>
      <span class="amt num">${money(e.amount)}</span></button>
      <button class="entry-del" data-act="quickdel" data-id="${e.id}" tabindex="-1" aria-label="刪除「${esc(e.item)}」">${ic('trash')}刪除</button></div>`;
  }

  function renderNav() {
    const items = [['home', '首頁', 'home'], ['records', '紀錄', 'cal'], ['stats', '統計', 'chart'], ['settings', '設定', 'gear']];
    $nav.innerHTML = `<div class="nav-inner">${items.map(([k, l, i]) =>
      `<button data-act="tab" data-tab="${k}" ${tab === k ? 'aria-current="page"' : ''}><span class="pill">${ic(i)}</span>${l}</button>`).join('')}</div>`;
  }

  function catAlertsHtml(ym) {
    const alerts = CATS.map((c) => [c, catBudgetStatus(c.key, ym)]).filter(([, st]) => st && st.pct >= 0.8);
    if (!alerts.length) return '';
    return `<div class="cat-alerts">${alerts.map(([c, st]) => `<button class="alert-chip ${st.left < 0 ? 'over' : ''}" data-act="catdetail" data-cat="${esc(c.key)}">${c.emoji} ${esc(c.key)} ${st.left < 0 ? `超支 ${money(-st.left)}` : `剩 ${money(st.left)}`}</button>`).join('')}</div>`;
  }

  function renderHome() {
    const t0 = today(), ms = ymd(monthStart(t0)), me = ymd(monthEnd(t0)), td = ymd(t0);
    const month = entries.filter((e) => inRange(e, ms, me));
    const mTotal = sum(month);
    const todays = entries.filter((e) => e.date === td).sort(sortDesc);
    const daysLeft = monthEnd(t0).getDate() - t0.getDate() + 1;
    let budgetHtml = `<div class="hero-sub">還沒設定每月預算・<button class="link" data-act="tab" data-tab="settings">去設定</button></div>`;
    if (settings.budget > 0) {
      const left = settings.budget - mTotal, pct = Math.min(100, (mTotal / settings.budget) * 100);
      budgetHtml = `<div class="progress ${left < 0 ? 'over' : ''}" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100" aria-label="預算使用率"><i style="width:${pct}%"></i></div>
        <div class="hero-sub num">${left >= 0 ? `預算剩 ${money(left)}・還有 ${daysLeft} 天・每天可花 ${money(Math.floor(left / daysLeft))}` : `已超出預算 ${money(-left)}`}</div>`;
    }
    $view.innerHTML = `
      <header class="topbar"><h1>我的記帳</h1></header>
      <div class="page">
        <section class="card">
          <div class="hero-label">${t0.getMonth() + 1} 月已花費</div>
          <div class="hero-amount num">${money(mTotal)}</div>
          ${budgetHtml}
          ${catAlertsHtml(ymd(t0).slice(0, 7))}
          <div class="btn-row">
            <button class="btn filled grow" data-act="voice">${ic('mic')}語音記帳</button>
            <button class="btn tonal grow" data-act="tab" data-tab="records">${ic('cal')}查看紀錄</button>
          </div>
        </section>
        <div class="section-title"><h2>今天 ${t0.getMonth() + 1}/${t0.getDate()}</h2><span class="num">${todays.length} 筆・${money(sum(todays))}</span></div>
        ${todays.length ? `<div class="list">${todays.map((e) => entryRow(e)).join('')}</div>`
          : `<div class="empty"><div class="big">🎙️</div>今天還沒有記帳<br>按右下角的麥克風，說「午餐牛肉麵 150 元」試試看</div>`}
      </div>
      <button class="fab" data-act="voice" aria-label="語音記帳">${ic('mic')}</button>`;
  }

  function renderRecords() {
    const { from, to, cat, search, answer } = rec;
    let list;
    if (search) {
      const q = search.toLowerCase();
      list = entries.filter((e) => (e.item + e.category + (e.said || '')).toLowerCase().includes(q));
    } else {
      list = entries.filter((e) => inRange(e, from, to) && (!cat || e.category === cat));
    }
    list.sort(sortDesc);
    const isDay = !search && !cat && from === to && rec.kind !== 'range';
    const t0 = ymd(today()), y = ymd(addDays(today(), -1));
    const wk = ymd(weekStart(today())), mS = ymd(monthStart(today()));
    const chip = (label, f, t, extra = '') => `<button class="chip" data-act="range" data-from="${f}" data-to="${t}" data-label="${label}" data-kind="${extra ? 'range' : 'day'}" aria-pressed="${!search && !cat && from === f && to === t && rec.label === label}">${label}</button>`;
    let header;
    if (search) header = `<div class="daynav"><div class="label"><b>搜尋「${esc(search)}」</b><span class="num">${list.length} 筆・共 ${money(sum(list))}</span></div></div>`;
    else if (isDay) header = `<div class="daynav">
        <button class="icon-btn" data-act="shift" data-n="-1" aria-label="前一天">${ic('left')}</button>
        <div class="label"><b>${esc(dayLabel(from))}</b><span class="num">${list.length} 筆・共支出 ${money(sum(list))}</span></div>
        <button class="icon-btn" data-act="shift" data-n="1" aria-label="後一天" ${from >= t0 ? 'disabled style="opacity:.3"' : ''}>${ic('right')}</button></div>`;
    else header = `<div class="daynav"><div class="label"><b>${esc(rec.label || from + ' ~ ' + to)}${cat ? `・${esc(cat)}` : ''}</b><span class="num">${list.length} 筆・共支出 ${money(sum(list))}</span></div></div>`;

    let body = '';
    if (!list.length) body = `<div class="empty"><div class="big">🗒️</div>這段期間沒有紀錄</div>`;
    else if (isDay) body = `<div class="list">${list.map((e) => entryRow(e)).join('')}</div>`;
    else {
      const byDay = {};
      list.forEach((e) => (byDay[e.date] = byDay[e.date] || []).push(e));
      body = `<div class="list">${Object.keys(byDay).sort().reverse().map((d) =>
        `<div class="day-head"><span>${esc(dayLabel(d))}</span><span class="num">${money(sum(byDay[d]))}</span></div>${byDay[d].map((e) => entryRow(e)).join('')}`).join('')}</div>`;
    }

    $view.innerHTML = `
      <header class="topbar"><h1>每日紀錄</h1>
        <label class="icon-btn" aria-label="選擇日期" style="position:relative">${ic('cal')}
          <input type="date" data-act="pickdate" max="${t0}" value="${from}" style="position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer"></label>
      </header>
      <div class="page">
        <form class="search" data-act="searchform" role="search">
          ${ic('search')}
          <input name="q" enterkeyhint="search" placeholder="搜尋，或說「昨天花了多少？」" value="${esc(search)}" aria-label="搜尋或提問">
          <button type="button" class="icon-btn" data-act="voice" aria-label="用語音查詢">${ic('mic')}</button>
        </form>
        ${answer ? `<div class="answer"><div><div class="q">${esc(answer.q)}</div><div class="a num">${esc(answer.a)}</div></div><button class="icon-btn x" data-act="clearanswer" aria-label="關閉">${ic('close')}</button></div>` : ''}
        <div class="chips">
          ${chip('今天', t0, t0)}${chip('昨天', y, y)}${chip('本週', wk, t0, 'r')}${chip('本月', mS, t0, 'r')}
        </div>
        ${header}
        ${body}
      </div>
      <button class="fab" data-act="voice" aria-label="語音記帳">${ic('mic')}</button>`;
  }

  function renderStats() {
    const ms = statMonth, me = monthEnd(ms), t0 = today();
    const list = entries.filter((e) => inRange(e, ymd(ms), ymd(me)));
    const total = sum(list);
    const byCat = {};
    list.forEach((e) => (byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount)));
    const ymS = ymd(ms).slice(0, 7);
    Object.keys(settings.catBudgets || {}).forEach((k) => { if (settings.catBudgets[k] > 0 && !(k in byCat)) byCat[k] = 0; });
    const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    const max = cats.length ? Math.max(1, cats[0][1]) : 1;
    const days = (ms.getFullYear() === t0.getFullYear() && ms.getMonth() === t0.getMonth()) ? t0.getDate() : me.getDate();
    const byDay = {};
    list.forEach((e) => (byDay[e.date] = (byDay[e.date] || 0) + Number(e.amount)));
    const top = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0];
    const isCur = ms.getFullYear() === t0.getFullYear() && ms.getMonth() === t0.getMonth();
    $view.innerHTML = `
      <header class="topbar"><h1>統計</h1></header>
      <div class="page">
        <div class="daynav">
          <button class="icon-btn" data-act="month" data-n="-1" aria-label="上個月">${ic('left')}</button>
          <div class="label"><b>${ms.getFullYear()} 年 ${ms.getMonth() + 1} 月</b><span class="num">${list.length} 筆</span></div>
          <button class="icon-btn" data-act="month" data-n="1" aria-label="下個月" ${isCur ? 'disabled style="opacity:.3"' : ''}>${ic('right')}</button>
        </div>
        <section class="card">
          <div class="hero-label">總支出</div>
          <div class="hero-amount num">${money(total)}</div>
          ${settings.budget > 0 ? `<div class="hero-sub num">預算 ${money(settings.budget)}・使用 ${Math.round((total / settings.budget) * 100)}%</div>` : ''}
        </section>
        <div class="stat-grid">
          <div class="stat"><div class="k">平均每天</div><div class="v num">${money(Math.round(total / Math.max(1, days)))}</div></div>
          <div class="stat"><div class="k">花最多的一天</div><div class="v num">${top ? `${parseYmd(top[0]).getMonth() + 1}/${parseYmd(top[0]).getDate()}` : '—'}</div><div class="k num">${top ? money(top[1]) : ''}</div></div>
        </div>
        <div class="section-title"><h2>分類</h2><span>點分類看明細</span></div>
        ${cats.length ? `<div class="bars" role="list">${cats.map(([k, v]) => `
          ${(() => { const st = catBudgetStatus(k, ymS); const pct = total ? Math.round((v / total) * 100) : 0; return `
          <button class="bar-row ${st && st.left < 0 ? 'over' : ''}" role="listitem" data-act="catdetail" data-cat="${esc(k)}" aria-label="${esc(k)} ${money(v)}，佔 ${pct}%${st ? `，預算 ${money(st.budget)}` : ''}">
            <div class="top"><span>${catOf(k).emoji} ${esc(k)}</span><span class="v num">${money(v)}<span class="p">${pct}%</span></span></div>
            <div class="bar-track"><div class="bar-fill" style="width:${max ? (v / max) * 100 : 0}%"></div></div>
            ${st ? `<div class="budget-line num">${st.left >= 0 ? `預算 ${money(st.budget)}・剩 ${money(st.left)}` : `⚠️ 預算 ${money(st.budget)}・超支 ${money(-st.left)}`}</div>` : ''}
          </button>`; })()}`).join('')}</div>` : `<div class="empty"><div class="big">📊</div>這個月還沒有紀錄</div>`}
      </div>`;
  }

  function renderSettings() {
    const sup = speech.supported();
    $view.innerHTML = `
      <header class="topbar"><h1>設定</h1></header>
      <div class="page">
        <div class="group">
          <label class="setting"><span class="main"><span class="k">每月預算</span><br><span class="d">首頁會顯示剩多少、每天可以花多少</span></span>
            <input type="number" inputmode="numeric" min="0" step="100" data-act="budget" value="${settings.budget || ''}" placeholder="例如 20000" class="mini-input"></label>
          <label class="setting"><span class="main"><span class="k">查詢時用語音唸出答案</span><br><span class="d">例如「昨天總共花了 1,250 元」</span></span>
            <input type="checkbox" data-act="speak" ${settings.speakAnswer ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--primary)"></label>
        </div>
        <div class="group">
          <button class="setting" style="border:0;text-align:left" data-act="opencats"><span class="main"><span class="k">分類與分類預算</span><br><span class="d">新增分類、設定每個分類的每月預算</span></span>${ic('right')}</button>
          <button class="setting" style="border:0;text-align:left" data-act="openrules"><span class="main"><span class="k">固定支出（自動記帳）</span><br><span class="d">${(settings.recurring || []).filter((r) => r.on).length ? `已設定 ${(settings.recurring || []).filter((r) => r.on).length} 項，每月自動記一筆` : '房租、訂閱等，每月自動記一筆'}</span></span>${ic('right')}</button>
        </div>
        <div class="group">
          <label class="setting"><span class="main"><span class="k">每天提醒記帳</span><br><span class="d">${capLN() ? '打開後，每天在指定時間跳出通知' : '需要安裝 APK 版才能在 App 關閉時提醒'}</span></span>
            <input type="checkbox" data-act="reminder" ${settings.reminder.on ? 'checked' : ''} ${capLN() ? '' : 'disabled'} style="width:22px;height:22px;accent-color:var(--primary)"></label>
          ${settings.reminder.on && capLN() ? `<label class="setting"><span class="main"><span class="k">提醒時間</span></span>
            <input type="time" data-act="remtime" value="${esc(settings.reminder.time)}" class="mini-input"></label>` : ''}
        </div>
        <div class="group">
          <div class="setting"><span class="main"><span class="k">語音辨識</span><br><span class="d">${sup ? '這個環境可以使用語音記帳' : '這個環境不支援，請用 Chrome 開啟，或用鍵盤的語音輸入'}</span></span>
            <span class="${sup ? 'status-ok' : 'status-bad'}">${sup ? '可用' : '不可用'}</span></div>
          <div class="setting"><span class="main"><span class="k">記帳筆數</span><br><span class="d">資料只存在這支手機，不會上傳</span></span><span class="num">${entries.length} 筆</span></div>
        </div>
        <div class="group">
          <button class="setting" style="border:0;text-align:left" data-act="export"><span class="main"><span class="k">匯出成 CSV</span><br><span class="d">可以用 Excel / Google 試算表打開</span></span></button>
          <button class="setting" style="border:0;text-align:left" data-act="demo"><span class="main"><span class="k">載入範例資料</span><br><span class="d">加入最近幾天的示範紀錄，方便試用</span></span></button>
          <button class="setting" style="border:0;text-align:left;color:var(--error)" data-act="wipe"><span class="main"><span class="k">清除所有資料</span><br><span class="d">刪除後無法復原</span></span></button>
        </div>
        <div class="group">
          <button class="setting" style="border:0;text-align:left" data-act="changelog"><span class="main"><span class="k">更新紀錄</span><br><span class="d">目前版本 v${APP_VERSION}</span></span>${ic('right')}</button>
        </div>
        <p class="hint" style="text-align:center">語音記帳 v${APP_VERSION}</p>
      </div>`;
  }

  function render() {
    renderNav();
    ({ home: renderHome, records: renderRecords, stats: renderStats, settings: renderSettings })[tab]();
  }

  /* ================= 語音 / 確認 面板 ================= */
  function openOverlay(o) {
    const had = !!overlay;
    overlay = o;
    if (!had) history.pushState({ ov: 1 }, '');
    renderOverlay();
  }
  function closeOverlay() {
    if (!overlay) return;
    speech.abort();
    overlay = null;
    renderOverlay();
    if (history.state && history.state.ov) history.back();
  }
  window.addEventListener('popstate', () => { if (overlay) { speech.abort(); overlay = null; renderOverlay(); } });

  function renderOverlay() {
    if (!overlay) { $ov.innerHTML = ''; document.body.style.overflow = ''; return; }
    document.body.style.overflow = 'hidden';
    ({ voice: renderVoice, changelog: renderChangelog, cats: renderCatsPanel, rules: renderRulesPanel, confirm: renderConfirm })[overlay.type]();
  }

  function renderVoice() {
    const sup = speech.supported();
    const o = overlay;
    $ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="語音記帳"><div class="sheet-inner">
      <header class="topbar with-back"><button class="icon-btn" data-act="close" aria-label="關閉">${ic('close')}</button><h1>語音記帳</h1></header>
      <div class="body">
        <div class="voice-prompt"><h2>請說出你的花費</h2>
          <p>例如：「午餐牛肉麵 150 元」<br>「昨天搭計程車 230」<br>也可以問：「這個月餐飲花多少？」</p></div>
        <div class="mic-wrap"><button class="mic-big ${o.listening ? 'listening' : ''}" data-act="mic" aria-label="${o.listening ? '停止聆聽' : '開始聆聽'}" ${sup ? '' : 'disabled style="opacity:.4"'}>${ic('mic')}</button></div>
        <div class="mic-status" aria-live="polite">${esc(o.status || (sup ? '點麥克風開始說話' : ''))}</div>
        <div class="transcript ${o.text ? '' : 'empty-t'}">${o.text ? '「' + esc(o.text) + '」' : '你說的話會出現在這裡'}</div>
        ${o.error ? `<div class="warn">${esc(o.error)}</div>` : ''}
        <form class="typed" data-act="typed">
          <input name="t" placeholder="或用打字輸入，例如：咖啡 60" enterkeyhint="done" aria-label="打字輸入">
          <button class="btn tonal" aria-label="送出">${ic('send')}</button>
        </form>
        ${sup ? '' : `<div class="hint">💡 小技巧：點輸入框後，按鍵盤上的 🎤 也能用說的。</div>`}
      </div></div></div>`;
  }

  function startListening() {
    const o = overlay;
    if (!o || o.type !== 'voice') return;
    o.listening = true; o.error = ''; o.text = ''; o.status = '正在聆聽…說完會自動辨識';
    renderVoice();
    speech.start({
      onPartial: (t) => { if (overlay !== o) return; o.text = t; const el = $ov.querySelector('.transcript'); if (el) { el.classList.remove('empty-t'); el.textContent = '「' + t + '」'; } },
      onEnd: (t) => {
        if (overlay !== o) return;
        o.listening = false;
        if (t) handleCommand(t);
        else { o.status = '沒有聽清楚，再按一次麥克風'; renderVoice(); }
      },
      onError: (err) => {
        if (overlay !== o) return;
        o.listening = false; o.status = ''; o.error = SPEECH_ERR[err] ?? ('語音辨識發生錯誤：' + err);
        renderVoice();
      },
    });
  }

  /** 一句話進來：判斷是要記帳還是查詢 */
  function handleCommand(text) {
    const q = parseQuery(text);
    if (q) { runQuery(q); return; }
    const draft = parseEntry(text);
    openOverlay({ type: 'confirm', draft, editId: null });
  }

  function runQuery(q) {
    const list = entries.filter((e) => inRange(e, q.from, q.to) && (!q.cat || e.category === q.cat));
    const total = sum(list);
    const label = q.day ? dayLabel(q.from).replace(/（.）/, '') : q.label;
    const what = `${label}${q.cat ? '的「' + q.cat + '」' : ''}`;
    const a = list.length ? `${what}，共花了 ${money(total)}（${list.length} 筆）` : `${what}，沒有花費紀錄`;
    rec = { from: q.from, to: q.to, label: q.label, kind: q.day ? 'day' : 'range', cat: q.cat, search: '', answer: { q: '「' + q.question + '」', a } };
    tab = 'records';
    if (overlay) closeOverlay();
    render();
    say(a.replace('NT$ ', '').replace(/（(\d+) 筆）/, '，共 $1 筆'));
  }

  function renderChangelog() {
    $ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="更新紀錄"><div class="sheet-inner">
      <header class="topbar with-back"><button class="icon-btn" data-act="close" aria-label="返回">${ic('back')}</button><h1>更新紀錄</h1></header>
      <div class="body">
        ${CHANGELOG.map((r, i) => `<section class="release">
          <div class="release-head"><b>v${esc(r.v)}</b>${i === 0 ? '<span class="badge">目前版本</span>' : ''}<span class="release-date num">${esc(r.date)}</span></div>
          <ul>${r.items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        </section>`).join('')}
      </div></div></div>`;
  }

  function renderCatsPanel() {
    const o = overlay;
    const ym = ymd(today()).slice(0, 7);
    $ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="分類與分類預算"><div class="sheet-inner">
      <header class="topbar with-back"><button class="icon-btn" data-act="close" aria-label="返回">${ic('back')}</button><h1>分類與預算</h1></header>
      <div class="body">
        <p class="hint">每個分類都可以設定每月預算，用到 80% 和超過時會提醒你。空白就是不設預算。</p>
        <div class="group">
          ${CATS.map((c) => { const st = catBudgetStatus(c.key, ym); return `<div class="setting cat-row">
            <span class="cat-dot" aria-hidden="true">${c.emoji}</span>
            <span class="main"><span class="k">${esc(c.key)}</span>${c.custom ? '<span class="tag">自訂</span>' : ''}<br><span class="d num">${st ? `本月 ${money(st.spent)} / ${money(st.budget)}` : '本月 ' + money(sum(entries.filter((e) => e.category === c.key && monthKey(e.date) === ym)))}</span></span>
            <input type="number" inputmode="numeric" min="0" step="100" class="mini-input" data-act="catbudget" data-cat="${esc(c.key)}" value="${(settings.catBudgets || {})[c.key] || ''}" placeholder="預算" aria-label="${esc(c.key)}每月預算">
            ${c.custom ? `<button class="icon-btn" data-act="delcat" data-cat="${esc(c.key)}" aria-label="刪除分類${esc(c.key)}">${ic('trash')}</button>` : ''}
          </div>`; }).join('')}
        </div>
        <h2 class="panel-h">新增分類</h2>
        <form class="add-form" data-act="addcat">
          <div class="emoji-grid" role="radiogroup" aria-label="選擇圖示">${EMOJIS.map((em) => `<button type="button" class="emoji-btn" role="radio" data-act="pickemoji" data-emoji="${em}" aria-checked="${o.emoji === em}" aria-pressed="${o.emoji === em}">${em}</button>`).join('')}</div>
          <div class="field"><label for="c-name">分類名稱</label><input id="c-name" name="name" maxlength="6" required placeholder="例如：寵物"></div>
          <div class="field"><label for="c-words">語音關鍵字（用逗號分開，可不填）</label><input id="c-words" name="words" placeholder="例如：飼料, 貓砂, 獸醫"></div>
          <button class="btn filled" style="margin-top:16px;width:100%">${ic('check')}新增分類</button>
        </form>
      </div></div></div>`;
  }

  function renderRulesPanel() {
    const rules = settings.recurring || [];
    $ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="固定支出"><div class="sheet-inner">
      <header class="topbar with-back"><button class="icon-btn" data-act="close" aria-label="返回">${ic('back')}</button><h1>固定支出</h1></header>
      <div class="body">
        <p class="hint">設定好之後，每個月到了那一天，打開 App 就會自動幫你記一筆。從設定之後的下一個扣款日開始。</p>
        ${rules.length ? `<div class="group">${rules.map((r) => `<div class="setting rule-row">
          <span class="cat-dot" aria-hidden="true">${catOf(r.category).emoji}</span>
          <span class="main"><span class="k">${esc(r.item)}</span><br><span class="d num">每月 ${r.day} 號・${money(r.amount)}・${esc(r.category)}</span></span>
          <input type="checkbox" data-act="ruleon" data-id="${r.id}" ${r.on ? 'checked' : ''} aria-label="啟用${esc(r.item)}" style="width:22px;height:22px;accent-color:var(--primary)">
          <button class="icon-btn" data-act="delrule" data-id="${r.id}" aria-label="刪除${esc(r.item)}">${ic('trash')}</button>
        </div>`).join('')}</div>` : `<div class="empty"><div class="big">🔁</div>還沒有固定支出</div>`}
        <h2 class="panel-h">新增固定支出</h2>
        <form class="add-form" data-act="addrule">
          <div class="field"><label for="r-item">項目</label><input id="r-item" name="item" required maxlength="20" placeholder="例如：房租"></div>
          <div class="field-row">
            <div class="field"><label for="r-amt">金額（NT$）</label><input id="r-amt" name="amount" type="number" inputmode="numeric" min="1" required placeholder="8000"></div>
            <div class="field"><label for="r-day">每月幾號</label><input id="r-day" name="day" type="number" inputmode="numeric" min="1" max="31" required value="5"></div>
          </div>
          <div class="cat-label">分類</div>
          <div class="cats">${CATS.map((c) => `<label class="chip radio-chip"><input type="radio" name="category" value="${esc(c.key)}" ${c.key === '帳單' ? 'checked' : ''}>${c.emoji} ${esc(c.key)}</label>`).join('')}</div>
          <button class="btn filled" style="margin-top:16px;width:100%">${ic('check')}新增固定支出</button>
        </form>
      </div></div></div>`;
  }

  function renderConfirm() {
    const { draft: d, editId } = overlay;
    const t0 = ymd(today());
    $ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${editId ? '編輯記帳' : '確認記帳'}"><div class="sheet-inner">
      <header class="topbar with-back"><button class="icon-btn" data-act="close" aria-label="返回">${ic('back')}</button><h1>${editId ? '編輯這筆記帳' : '確認這筆記帳'}</h1>
        ${editId ? `<button class="icon-btn" data-act="delete" aria-label="刪除">${ic('trash')}</button>` : ''}</header>
      <form class="body" data-act="saveform" id="cf">
        ${d.said && !editId ? `<div class="said">🎙️ 你說的：「${esc(d.said)}」</div>` : ''}
        ${!editId && d.amount == null ? `<div class="warn" style="background:var(--tertiary-container)">沒聽到金額，請補上 👇</div>` : ''}
        <div class="field"><label for="f-item">項目</label><input id="f-item" name="item" value="${esc(d.item)}" required maxlength="40"></div>
        <div class="field"><label for="f-amt">金額（NT$）</label><input id="f-amt" name="amount" type="number" inputmode="decimal" step="0.01" min="0" value="${d.amount ?? ''}" required ${d.amount == null ? 'autofocus' : ''}></div>
        <div class="field-row">
          <div class="field"><label for="f-date">日期</label><input id="f-date" name="date" type="date" value="${d.date}" max="${t0}" required></div>
          <div class="field"><label for="f-time">時間</label><input id="f-time" name="time" type="time" value="${d.time}" required></div>
        </div>
        <div class="cat-label">分類</div>
        <div class="cats" role="radiogroup" aria-label="分類">
          ${CATS.map((c) => `<button type="button" class="chip" role="radio" data-act="cat" data-cat="${c.key}" aria-pressed="${d.category === c.key}" aria-checked="${d.category === c.key}">${c.emoji} ${c.key}</button>`).join('')}
        </div>
      </form>
      <div class="foot">
        ${editId ? `<button class="btn outlined grow" data-act="close">取消</button>`
          : `<button class="btn outlined grow" data-act="again">${ic('mic')}重新說一次</button>`}
        <button class="btn filled grow" type="submit" form="cf">${ic('check')}儲存</button>
      </div></div></div>`;
  }

  function readForm() {
    const f = document.getElementById('cf');
    if (!f) return null;
    const d = overlay.draft;
    d.item = f.item.value.trim(); d.amount = f.amount.value === '' ? null : Number(f.amount.value);
    d.date = f.date.value; d.time = f.time.value;
    return f;
  }

  /* ================= 事件 ================= */
  let lastDeleted = null;
  let suppressClick = false;
  const disarm = () => document.querySelectorAll('.entry-wrap.armed').forEach((w) => w.classList.remove('armed'));
  function deleteEntry(id) {
    const idx = entries.findIndex((x) => x.id === id);
    if (idx < 0) return;
    const gone = entries.splice(idx, 1)[0];
    persist(); render();
    toast(`已刪除「${gone.item}」`, '復原', () => { entries.push(gone); persist(); render(); });
  }

  // 長按紀錄 → 出現刪除按鈕
  let pressTimer = null, pressStart = null;
  document.addEventListener('pointerdown', (ev) => {
    const row = ev.target.closest('.entry');
    if (!ev.target.closest('.entry-del')) { if (!row || !row.parentElement.classList.contains('armed')) disarm(); }
    if (!row) return;
    pressStart = { x: ev.clientX, y: ev.clientY };
    clearTimeout(pressTimer);
    pressTimer = setTimeout(() => {
      disarm();
      row.parentElement.classList.add('armed');
      suppressClick = true;
      try { navigator.vibrate && navigator.vibrate(25); } catch {}
    }, 500);
  });
  const cancelPress = () => clearTimeout(pressTimer);
  document.addEventListener('pointerup', cancelPress);
  document.addEventListener('pointercancel', cancelPress);
  document.addEventListener('pointermove', (ev) => { if (pressStart && Math.hypot(ev.clientX - pressStart.x, ev.clientY - pressStart.y) > 10) cancelPress(); });
  document.addEventListener('contextmenu', (ev) => { if (ev.target.closest('.entry')) ev.preventDefault(); });

  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act]');
    if (suppressClick) { suppressClick = false; if (el && el.dataset.act === 'edit') { ev.preventDefault(); return; } }
    if (!el) return;
    const act = el.dataset.act;
    switch (act) {
      case 'quickdel': deleteEntry(el.dataset.id); break;
      case 'opencats': openOverlay({ type: 'cats', emoji: EMOJIS[0] }); break;
      case 'openrules': openOverlay({ type: 'rules' }); break;
      case 'pickemoji': {
        const f = document.querySelector('form[data-act="addcat"]');
        const keep = f ? { name: f.name.value, words: f.words.value } : null;
        overlay.emoji = el.dataset.emoji; renderCatsPanel();
        if (keep) { const g = document.querySelector('form[data-act="addcat"]'); g.name.value = keep.name; g.words.value = keep.words; }
        break;
      }
      case 'delcat': {
        const key = el.dataset.cat;
        settings.customCats = (settings.customCats || []).filter((c) => c.key !== key);
        delete settings.catBudgets[key];
        buildCats(); persist(); renderCatsPanel();
        toast(`已刪除分類「${key}」，原本的紀錄會保留`);
        break;
      }
      case 'delrule': {
        const r = (settings.recurring || []).find((x) => x.id === el.dataset.id);
        settings.recurring = settings.recurring.filter((x) => x.id !== el.dataset.id);
        persist(); renderRulesPanel(); if (r) toast(`已刪除固定支出「${r.item}」`);
        break;
      }
      case 'tab': tab = el.dataset.tab; if (tab === 'records') rec.answer = null; render(); window.scrollTo(0, 0); break;
      case 'voice': openOverlay({ type: 'voice' }); if (speech.supported()) startListening(); break;
      case 'mic': if (overlay.listening) { speech.stop(); overlay.status = '辨識中…'; renderVoice(); } else startListening(); break;
      case 'close': closeOverlay(); break;
      case 'again': overlay = { type: 'voice' }; renderOverlay(); startListening(); break;
      case 'cat': readForm(); overlay.draft.category = el.dataset.cat; renderConfirm(); break;
      case 'edit': {
        const e = entries.find((x) => x.id === el.dataset.id);
        if (e) openOverlay({ type: 'confirm', draft: { ...e }, editId: e.id });
        break;
      }
      case 'delete': {
        const id = overlay.editId;
        closeOverlay(); deleteEntry(id);
        break;
      }
      case 'range': rec = { from: el.dataset.from, to: el.dataset.to, label: el.dataset.label, kind: el.dataset.kind, cat: null, search: '', answer: null }; render(); break;
      case 'shift': { const d = ymd(addDays(parseYmd(rec.from), Number(el.dataset.n))); if (d <= ymd(today())) { rec = { from: d, to: d, label: '', cat: null, search: '', answer: null }; render(); } break; }
      case 'clearanswer': rec.answer = null; render(); break;
      case 'month': { const n = new Date(statMonth.getFullYear(), statMonth.getMonth() + Number(el.dataset.n), 1); if (n <= today()) { statMonth = n; render(); } break; }
      case 'catdetail': {
        const ms = statMonth, me = monthEnd(ms), t0 = today();
        rec = { from: ymd(ms), to: ymd(me < t0 ? me : t0), label: `${ms.getMonth() + 1} 月`, kind: 'range', cat: el.dataset.cat, search: '', answer: null };
        tab = 'records'; render(); window.scrollTo(0, 0); break;
      }
      case 'export': exportCsv(); break;
      case 'changelog': openOverlay({ type: 'changelog' }); break;
      case 'demo': loadDemo(); break;
      case 'wipe': {
        if (!entries.length) { toast('目前沒有資料'); break; }
        if (el.dataset.armed !== '1') {
          el.dataset.armed = '1';
          el.querySelector('.k').textContent = `再按一次，刪除全部 ${entries.length} 筆`;
          setTimeout(() => { if (el.isConnected) { el.dataset.armed = ''; el.querySelector('.k').textContent = '清除所有資料'; } }, 4000);
          break;
        }
        entries = []; persist(); render(); toast('已清除所有資料');
        break;
      }
    }
  });

  document.addEventListener('submit', (ev) => {
    const f = ev.target;
    ev.preventDefault();
    if (f.dataset.act === 'typed') {
      const t = f.t.value.trim();
      if (t) { speech.abort(); handleCommand(t); }
    } else if (f.dataset.act === 'searchform') {
      const t = f.q.value.trim();
      if (!t) { rec.search = ''; render(); return; }
      const q = parseQuery(t) || (/(今天|昨天|前天|週|周|禮拜|星期|月|號|日)/.test(t) ? parseQuery(t + '花多少') : null);
      if (q) runQuery(q); else { rec = { ...rec, search: t, answer: null }; render(); }
    } else if (f.dataset.act === 'addcat') {
      const name = f.name.value.trim().replace(/[<>"'&]/g, '');
      if (!name) return;
      if (CATS.some((c) => c.key === name)) { toast(`已經有「${name}」這個分類了`); return; }
      const words = f.words.value.split(/[,，、\s]+/).map((w) => w.trim().toLowerCase()).filter(Boolean);
      settings.customCats = [...(settings.customCats || []), { key: name, emoji: overlay.emoji || EMOJIS[0], words: [name.toLowerCase(), ...words] }];
      buildCats(); persist(); overlay.emoji = EMOJIS[0]; renderCatsPanel();
      toast(`已新增分類「${name}」`);
    } else if (f.dataset.act === 'addrule') {
      const item = f.item.value.trim(), amount = Number(f.amount.value), day = Math.min(31, Math.max(1, Math.round(Number(f.day.value))));
      const category = (f.querySelector('input[name="category"]:checked') || {}).value || '帳單';
      if (!item || !(amount > 0)) { toast('請填好項目和金額'); return; }
      const t0 = today();
      // 從下一個扣款日開始：這個月的日子已經過了，就從下個月開始
      const thisDue = dueDate(t0.getFullYear(), t0.getMonth(), day);
      const startYm = ymd(thisDue <= t0 ? new Date(t0.getFullYear(), t0.getMonth() + 1, 1) : t0).slice(0, 7);
      settings.recurring = [...(settings.recurring || []), { id: uid(), item, amount, category, day, on: true, startYm, lastYm: null }];
      persist(); renderRulesPanel();
      toast(`已新增：每月 ${day} 號 ${item} ${money(amount)}`);
    } else if (f.dataset.act === 'saveform') {
      readForm();
      const d = overlay.draft;
      if (!d.item || d.amount == null || isNaN(d.amount) || d.amount <= 0) { toast('請填好項目和金額'); return; }
      const rec_ = { id: overlay.editId || uid(), item: d.item, amount: d.amount, category: d.category, date: d.date, time: d.time, said: d.said || '', createdAt: d.createdAt || Date.now() };
      if (overlay.editId) { const i = entries.findIndex((x) => x.id === rec_.id); if (i >= 0) entries[i] = rec_; }
      else entries.push(rec_);
      persist();
      const isNew = !overlay.editId;
      closeOverlay();
      if (isNew && tab !== 'records') tab = 'home';
      render();
      const st = catBudgetStatus(rec_.category, monthKey(rec_.date));
      const warn = st ? (st.left < 0 ? `　⚠️ ${rec_.category}已超支 ${money(-st.left)}` : st.pct >= 0.8 ? `　${rec_.category}預算剩 ${money(st.left)}` : '') : '';
      toast(`${isNew ? '已記下' : '已更新'}：${rec_.item} ${money(rec_.amount)}${warn}`, isNew ? '復原' : null, isNew ? () => { entries = entries.filter((x) => x.id !== rec_.id); persist(); render(); } : null);
    }
  });

  document.addEventListener('change', (ev) => {
    const el = ev.target;
    if (el.dataset.act === 'pickdate' && el.value) { rec = { from: el.value, to: el.value, label: '', cat: null, search: '', answer: null }; render(); }
    if (el.dataset.act === 'budget') { settings.budget = Math.max(0, Number(el.value) || 0); persist(); toast('已更新每月預算'); }
    if (el.dataset.act === 'speak') { settings.speakAnswer = el.checked; persist(); }
    if (el.dataset.act === 'catbudget') {
      const v = Math.max(0, Number(el.value) || 0);
      settings.catBudgets = settings.catBudgets || {};
      if (v) settings.catBudgets[el.dataset.cat] = v; else delete settings.catBudgets[el.dataset.cat];
      persist(); toast(v ? `${el.dataset.cat}每月預算 ${money(v)}` : `已取消${el.dataset.cat}的預算`);
    }
    if (el.dataset.act === 'ruleon') {
      const r = (settings.recurring || []).find((x) => x.id === el.dataset.id);
      if (r) { r.on = el.checked; persist(); }
    }
    if (el.dataset.act === 'reminder') {
      settings.reminder.on = el.checked; persist();
      applyReminder().then((res) => {
        if (res === 'denied') { settings.reminder.on = false; persist(); toast('沒有通知權限，請到手機設定允許通知'); }
        else if (res === 'on') toast(`每天 ${settings.reminder.time} 會提醒你記帳`);
        else if (res === 'off') toast('已關閉每日提醒');
        render();
      });
    }
    if (el.dataset.act === 'remtime' && el.value) {
      settings.reminder.time = el.value; persist();
      applyReminder().then((res) => { if (res === 'on') toast(`提醒時間改為每天 ${el.value}`); });
    }
  });

  /* ================= 小工具 ================= */
  let toastTimer;
  function toast(msg, actionLabel, action) {
    const sb = document.getElementById('snackbar');
    sb.innerHTML = `<span>${esc(msg)}</span>${actionLabel ? `<button type="button">${esc(actionLabel)}</button>` : ''}`;
    if (actionLabel) sb.querySelector('button').onclick = () => { sb.classList.remove('show'); document.body.classList.remove('snack-open'); action(); };
    sb.classList.add('show');
    document.body.classList.add('snack-open');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { sb.classList.remove('show'); document.body.classList.remove('snack-open'); }, 4000);
  }

  function exportCsv() {
    if (!entries.length) { toast('還沒有資料可以匯出'); return; }
    const rows = [['日期', '時間', '項目', '分類', '金額', '語音原文']]
      .concat([...entries].sort(sortDesc).map((e) => [e.date, e.time, e.item, e.category, e.amount, e.said || '']));
    const csv = '﻿' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    if (dl) {
      dl.save({ filename: `記帳_${ymd(today())}.csv`, data: csv }).then(() => toast('已匯出 CSV'))
        .catch((e) => { if (e && e.code !== 'declined') toast('這裡無法下載檔案'); });
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `記帳_${ymd(today())}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function loadDemo() {
    const t0 = today();
    const demo = [
      [0, '08:10', '蛋餅加奶茶', 85, '餐飲'], [0, '09:00', '捷運', 120, '交通'], [0, '12:30', '雞腿便當', 120, '餐飲'], [0, '15:20', '拿鐵', 60, '餐飲'],
      [-1, '10:30', '鬆餅套餐', 220, '餐飲'], [-1, '14:00', '電影票 ×2', 560, '娛樂'], [-1, '17:10', '全聯', 236, '購物'], [-1, '19:20', '拉麵', 180, '餐飲'], [-1, '21:45', '計程車', 54, '交通'],
      [-2, '12:10', '牛肉麵', 150, '餐飲'], [-2, '20:00', '房租', 8000, '居家'], [-3, '18:40', '火鍋', 450, '餐飲'], [-3, '11:00', '感冒看醫生', 150, '醫療'],
      [-5, '13:00', '衣服', 990, '購物'], [-6, '09:30', '加油', 300, '交通'],
    ];
    demo.forEach(([off, time, item, amount, category]) => entries.push({ id: uid(), date: ymd(addDays(t0, off)), time, item, amount, category, said: '', createdAt: Date.now() }));
    persist(); render(); toast(`已加入 ${demo.length} 筆範例資料`);
  }

  /* ================= 固定支出：到期自動記帳 ================= */
  function dueDate(y, m, day) { return new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate())); }
  function runRecurring() {
    const t0 = today();
    const made = [];
    for (const r of settings.recurring || []) {
      if (!r.on) continue;
      let [y, m] = (r.lastYm ? r.lastYm : r.startYm).split('-').map(Number);
      m -= 1;
      if (r.lastYm) m += 1; // 從上次記過的下一個月開始
      for (let guard = 0; guard < 24; guard++) {
        const d = dueDate(y, m, r.day);
        if (d > t0) break;
        const ym = ymd(d).slice(0, 7);
        if (ym >= r.startYm) {
          const e = { id: uid(), item: r.item, amount: r.amount, category: r.category, date: ymd(d), time: '09:00', said: '', auto: true, ruleId: r.id, createdAt: Date.now() };
          entries.push(e); made.push(e); r.lastYm = ym;
        }
        m += 1; if (m > 11) { m = 0; y += 1; }
      }
    }
    if (made.length) {
      persist(); render();
      toast(made.length === 1 ? `已自動記下固定支出：${made[0].item} ${money(made[0].amount)}` : `已自動記下 ${made.length} 筆固定支出`);
    }
  }

  /* ================= 每日提醒（APK：本機通知） ================= */
  function capLN() { return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications; }
  async function applyReminder() {
    const LN = capLN();
    if (!LN) return 'unsupported';
    try {
      await LN.cancel({ notifications: [{ id: 1001 }] }).catch(() => {});
      if (!settings.reminder.on) return 'off';
      let p = await LN.checkPermissions();
      if (p.display !== 'granted') p = await LN.requestPermissions();
      if (p.display !== 'granted') return 'denied';
      const [hour, minute] = settings.reminder.time.split(':').map(Number);
      await LN.schedule({ notifications: [{ id: 1001, title: '記帳時間到了 ✏️', body: '今天花了什麼？打開 App 用說的記下來', schedule: { on: { hour, minute }, allowWhileIdle: true } }] });
      return 'on';
    } catch (e) { return 'error'; }
  }

  // 測試用：讓自動化測試可以呼叫解析器
  window.__ledger = { parseEntry, parseQuery, cnToNum, APP_VERSION, runRecurring };

  render();
  runRecurring();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) runRecurring(); });
  if (settings.reminder.on) applyReminder();
  if ('serviceWorker' in navigator && /^https:|^http:\/\/(localhost|127\.0\.0\.1)/.test(location.href)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();

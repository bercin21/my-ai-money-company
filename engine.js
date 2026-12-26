/* Hesap motoru. Yapay zekâ içermez: aynı girdi her zaman aynı sonucu verir.
   Sayfa bunu <script> ile, test Node ile kullanır. */
(function (root) {
  const ASSETS = {
    XU100: { name: 'BIST 100 endeksi', market: 'BIST', ccy: 'PUAN', by: 'bist', index: 1 },
    THYAO: { name: 'Türk Hava Yolları', market: 'BIST', ccy: 'TRY', by: 'bist' },
    ASELS: { name: 'Aselsan', market: 'BIST', ccy: 'TRY', by: 'bist' },
    TUPRS: { name: 'Tüpraş', market: 'BIST', ccy: 'TRY', by: 'bist' },
    BIMAS: { name: 'BİM', market: 'BIST', ccy: 'TRY', by: 'bist' },
    AKBNK: { name: 'Akbank', market: 'BIST', ccy: 'TRY', by: 'bist' },
    SPX: { name: 'S&P 500 endeksi', market: 'ABD', ccy: 'PUAN', by: 'us', index: 1 },
    SPY: { name: 'S&P 500 ETF', market: 'ABD', ccy: 'USD', by: 'us' },
    QQQ: { name: 'Nasdaq 100 ETF', market: 'ABD', ccy: 'USD', by: 'us' },
    AAPL: { name: 'Apple', market: 'ABD', ccy: 'USD', by: 'us' },
    MSFT: { name: 'Microsoft', market: 'ABD', ccy: 'USD', by: 'us' },
    NVDA: { name: 'Nvidia', market: 'ABD', ccy: 'USD', by: 'us' },
    BTC: { name: 'Bitcoin', market: 'KRIPTO', ccy: 'USD', by: 'crypto' },
    ETH: { name: 'Ethereum', market: 'KRIPTO', ccy: 'USD', by: 'crypto' },
    ALTIN: { name: 'Gram altın', market: 'ALTIN', ccy: 'TRY', by: 'fund' },
    USDTRY: { name: 'Dolar/TL', market: 'DOVIZ', ccy: 'TRY', by: 'fund' },
    EURTRY: { name: 'Euro/TL', market: 'DOVIZ', ccy: 'TRY', by: 'fund' },
    KPI: { name: 'İş Portföy para piyasası fonu', market: 'FON', ccy: 'TRY', by: 'fund' }
  };
  /* cost: tek yönlü komisyon + makas varsayımı. step: alınabilir en küçük adım. */
  const MARKETS = {
    BIST: { label: 'Borsa İstanbul', cost: 0.003, step: 1 },
    ABD: { label: 'ABD borsaları', cost: 0.006, step: 0.0001 },
    KRIPTO: { label: 'Kripto', cost: 0.004, step: 0.000001 },
    ALTIN: { label: 'Altın', cost: 0.005, step: 0.01 },
    DOVIZ: { label: 'Döviz', cost: 0.004, step: 0.01 },
    FON: { label: 'Fon', cost: 0, step: 1 },
    DIGER: { label: 'Diğer', cost: 0.006, step: 0.0001 }
  };
  const PORTFOLIOS = [100, 1000, 10000, 50000].map(s => ({ id: 'p' + s, start: s }));
  const LIMIT = { maxWeight: 20, highRiskWeight: 5, maxAgeDays: 5 };
  const DAY = 864e5;
  const num = v => { if (v === null || v === undefined || v === '') return null; v = Number(v); return Number.isFinite(v) ? v : null; };
  const mk = m => MARKETS[m] || MARKETS.DIGER;
  const localDay = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  function priceBook(days) {
    const book = {};
    [...days].sort((a, b) => a.id < b.id ? -1 : 1).forEach(d => {
      for (const s in d.prices || {}) { const p = num(d.prices[s].p); if (p > 0) (book[s] = book[s] || []).push({ day: d.id, p, ch: num(d.prices[s].ch), at: d.prices[s].at || d.id, url: d.prices[s].url || '', src: d.prices[s].src || '', ccy: d.prices[s].ccy }); }
    });
    return book;
  }
  const at = (book, sym, day) => { let r = null; for (const x of book[sym] || []) { if (x.day <= day) r = x; else break; } return r; };
  const last = (book, sym) => { const a = book[sym]; return a ? a[a.length - 1] : null; };
  const fx = (ccy, usd, eur) => ccy === 'TRY' ? 1 : ccy === 'USD' ? usd : ccy === 'EUR' ? eur : null;

  /* CEO'nun önerisini kod tarafında sınırlar. Yapay zekâ bu sınırları aşamaz. */
  function guard(rec, now) {
    const r = Object.assign({}, rec), notes = [];
    r.verdict = ['AL', 'SAT', 'BEKLE'].includes(r.verdict) ? r.verdict : 'BEKLE';
    r.weight = Math.max(0, num(r.weight) || 0);
    if (r.verdict !== 'BEKLE' && !(num(r.price) > 0)) { r.verdict = 'BEKLE'; notes.push('Kaynaklı fiyat bulunamadığı için karar BEKLE yapıldı.'); }
    const pd = Date.parse(r.priceAt || '');
    if (r.verdict !== 'BEKLE' && (!pd || now - pd > LIMIT.maxAgeDays * DAY)) { r.verdict = 'BEKLE'; notes.push('Fiyat ' + LIMIT.maxAgeDays + ' günden eski ya da tarihsiz olduğu için karar BEKLE yapıldı.'); }
    if (r.weight > LIMIT.maxWeight) { r.weight = LIMIT.maxWeight; notes.push('Ağırlık %' + LIMIT.maxWeight + ' üst sınırına indirildi.'); }
    if (r.risk === 'Yüksek' && r.weight > LIMIT.highRiskWeight) { r.weight = LIMIT.highRiskWeight; notes.push('Risk yüksek olduğu için ağırlık %' + LIMIT.highRiskWeight + ' ile sınırlandı.'); }
    if (r.verdict !== 'AL') r.weight = 0;
    if (notes.length) r.guard = notes;
    return r;
  }

  /* Portföy saklanmaz; önerilerden ve elle verilen emirlerden her seferinde baştan hesaplanır. */
  function replay(pf, recs, orders, days, startDay) {
    const book = priceBook(days), pos = {}, meta = {}, trades = [], skipped = [];
    let cash = pf.start, fees = 0;
    const ev = [
      ...recs.filter(r => r.verdict === 'AL' || r.verdict === 'SAT').map(r => ({ ...r, kind: 'CEO', at: num(r.at) })),
      ...orders.filter(o => o.pf === pf.id).map(o => ({ ...o, kind: 'Sen', verdict: o.side, at: num(o.at) }))
    ].filter(e => localDay(e.at) >= startDay).sort((a, b) => a.at - b.at);
    const rate = (ccy, day, e) => fx(ccy, num(e && e.usdtry) || (at(book, 'USDTRY', day) || {}).p, (at(book, 'EURTRY', day) || {}).p);
    const value = (day, sym, e) => { const m = meta[sym], q = at(book, sym, day), p = q && q.day >= m.day ? q.p : m.p, f = rate(m.ccy, day, e) || m.f; return pos[sym].q * p * f; };
    const nav = (day, e) => cash + Object.keys(pos).reduce((s, k) => s + value(day, k, e), 0);
    const timeline = []; let i = 0;
    const run = e => {
      const day = localDay(e.at), sym = e.sym, p = num(e.price), f = rate(e.ccy, day, e), m = mk(e.market);
      const skip = why => skipped.push({ at: e.at, sym, side: e.verdict, why, kind: e.kind });
      if (!(p > 0) || !f) return skip('Fiyat ya da kur bilgisi yok');
      const unit = p * f;
      if (e.verdict === 'AL') {
        const held = pos[sym] ? pos[sym].q * unit : 0;
        let want = e.kind === 'CEO' ? nav(day, e) * e.weight / 100 - held : num(e.tl);
        if (want <= 0) return skip('Hedef ağırlık zaten dolu');
        want = Math.min(want, cash / (1 + m.cost));
        const q = Math.floor(want / unit / m.step + 1e-9) * m.step;
        if (!(q > 0)) return skip('Ayrılan pay ' + want.toFixed(2) + ' TL, en küçük alım ' + (unit * m.step).toFixed(2) + ' TL');
        const gross = q * unit, fee = gross * m.cost;
        cash -= gross + fee; fees += fee;
        const o = pos[sym] || (pos[sym] = { q: 0, cost: 0 }); o.q += q; o.cost += gross + fee;
        meta[sym] = { ccy: e.ccy, p, f, day, market: e.market, name: e.name };
        trades.push({ at: e.at, sym, side: 'AL', q, unit, gross, fee, kind: e.kind, why: e.why || (e.reasons || [])[0] || '', rec: e.id });
      } else {
        const o = pos[sym]; if (!o) return skip('Portföyde yok');
        const q = e.kind === 'CEO' || !num(e.tl) ? o.q : Math.min(o.q, Math.floor(num(e.tl) / unit / m.step + 1e-9) * m.step);
        if (!(q > 0)) return skip('Tutar en küçük satış adımının altında');
        const gross = q * unit, fee = gross * m.cost, part = o.cost * q / o.q;
        cash += gross - fee; fees += fee; o.q -= q; o.cost -= part;
        trades.push({ at: e.at, sym, side: 'SAT', q, unit, gross, fee, pnl: gross - fee - part, kind: e.kind, why: e.why || (e.reasons || [])[0] || '', rec: e.id });
        if (o.q < m.step / 2) delete pos[sym];
      }
    };
    [...new Set([startDay, ...days.map(d => d.id), ...ev.map(e => localDay(e.at))])].filter(d => d >= startDay).sort().forEach(day => {
      while (i < ev.length && localDay(ev[i].at) <= day) run(ev[i++]);
      timeline.push({ day, v: nav(day) });
    });
    const end = timeline.length ? timeline[timeline.length - 1].day : startDay;
    const holdings = Object.keys(pos).map(s => { const v = value(end, s); return { sym: s, name: meta[s].name, market: meta[s].market, q: pos[s].q, cost: pos[s].cost, v, pnl: v - pos[s].cost }; }).sort((a, b) => b.v - a.v);
    const v = nav(end);
    return { cash, fees, trades, skipped, timeline, holdings, value: v, pnl: v - pf.start, ret: v / pf.start - 1, dd: drawdown(timeline.map(t => t.v)) };
  }
  function drawdown(a) { let hi = -Infinity, dd = 0; a.forEach(v => { hi = Math.max(hi, v); dd = Math.min(dd, v / hi - 1); }); return dd; }
  function bench(book, sym, startDay) {
    const a = at(book, sym, startDay) || (book[sym] || [])[0], b = last(book, sym);
    return a && b && b.day > a.day ? b.p / a.p - 1 : null;
  }

  /* Yön tahmini: en az 5 gün sonra, %1'den büyük harekette doğru ya da yanlış sayılır. */
  function scores(recs, days) {
    const book = priceBook(days), out = {}, list = [];
    recs.forEach(r => {
      const l = last(book, r.sym), p0 = num(r.price), t0 = localDay(num(r.at));
      const due = l && p0 > 0 && Date.parse(l.day) - Date.parse(t0) >= 5 * DAY, mv = due ? l.p / p0 - 1 : null;
      const votes = Object.assign({}, r.votes); votes.ceo = r.verdict === 'AL' ? 'olumlu' : r.verdict === 'SAT' ? 'olumsuz' : 'nötr';
      for (const a in votes) {
        const s = out[a] = out[a] || { ok: 0, bad: 0, wait: 0, flat: 0 }, v = votes[a];
        let res = 'bekliyor';
        if (v !== 'olumlu' && v !== 'olumsuz') { s.flat++; res = 'yön yok'; }
        else if (!due) s.wait++;
        else if (Math.abs(mv) < 0.01) { s.flat++; res = 'yatay'; }
        else if ((mv > 0) === (v === 'olumlu')) { s.ok++; res = 'tuttu'; }
        else { s.bad++; res = 'tutmadı'; }
        list.push({ agent: a, sym: r.sym, at: r.at, vote: v, res, mv });
      }
    });
    return { by: out, list };
  }

  /* 2026 ay ay gerçekleşen değişimler, yüzde. Kaynaklar sayfada. */
  const HIST = {
    months: ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki'],
    BIST: [22.88, -0.87, -6.76, 12.91, -5.40, 3.36, -4.70, 6.51, -16.65, -9.94],
    ALTIN: [14.01, 9.30, -10.24, 0.57, -0.05, -10.26, 2.90, 11.48, -5.07, -5.06],
    USD: [1.24, 1.04, 1.14, 1.70, 1.58, 1.67, 1.88, 1.51, 1.57, 1.89],
    FON: [2.1757, 2.6146, 3.0327, 3.4294, 2.4678, 3.3478, 3.4545, 3.2483, 3.0461, 3.0899],
    BTCUSD: [87508.8, 78621.12, 66995.86, 68233.31, 76304.32, 73579.69, 58558.86, 62813.75, 78548.63, 83553.85, 77434.75],
    TUFE: [4.84, 2.96, 1.94, 4.18, 1.71, 0.99, 1.78, 1.84, 1.84, 2.58]
  };
  HIST.BTC = HIST.USD.map((u, i) => ((HIST.BTCUSD[i + 1] / HIST.BTCUSD[i]) * (1 + u / 100) - 1) * 100);
  const BT = { BIST: 'BIST 100', ALTIN: 'Gram altın', USD: 'Dolar', BTC: 'Bitcoin', FON: 'Para piyasası fonu' };
  const BTCOST = { BIST: 0.003, ALTIN: 0.005, USD: 0.004, BTC: 0.004, FON: 0 };
  function backtest(w, start, monthly) {
    const keys = Object.keys(BT), sum = keys.reduce((s, k) => s + (num(w[k]) || 0), 0);
    if (!(sum > 0) || !(start > 0)) return null;
    const W = {}; keys.forEach(k => W[k] = (num(w[k]) || 0) / sum);
    let hold = {}, paid = start, fee = 0, real = start, idx = 1, hi = 1, dd = 0; const line = [start];
    keys.forEach(k => { const x = start * W[k]; fee += x * BTCOST[k]; hold[k] = x * (1 - BTCOST[k]); });
    HIST.months.forEach((_, i) => {
      if (i) {
        const tot = keys.reduce((s, k) => s + hold[k], 0) + monthly; paid += monthly; real += monthly;
        keys.forEach(k => { const d = tot * W[k] - hold[k], f = Math.abs(d) * BTCOST[k]; fee += f; hold[k] = tot * W[k] - f; });
      }
      const a = keys.reduce((s, k) => s + hold[k], 0);
      keys.forEach(k => hold[k] *= 1 + HIST[k][i] / 100);
      const b = keys.reduce((s, k) => s + hold[k], 0);
      idx *= b / a; hi = Math.max(hi, idx); dd = Math.min(dd, idx / hi - 1); real *= 1 + HIST.TUFE[i] / 100; line.push(b);
    });
    const end = line[line.length - 1];
    return { end, paid, pnl: end - paid, ret: idx - 1, dd, fee, real: end / real - 1, need: real, line };
  }
  /* Hedefe ulaşmak için gereken sabit aylık getiri. */
  function needRate(start, target, months, monthly) {
    const f = r => { let v = start; for (let i = 0; i < months; i++) v = v * (1 + r) + monthly; return v; };
    if (!(start > 0) || !(months > 0)) return null;
    if (f(0) >= target) return 0;
    let a = 0, b = 10; for (let i = 0; i < 80; i++) { const m = (a + b) / 2; f(m) < target ? a = m : b = m; } return b;
  }
  function budget(s) {
    const inc = num(s.income) || 0, exp = num(s.expenses) || 0, em = num(s.emergency) || 0, mon = num(s.months) || 3, own = num(s.invest) || 0;
    const left = Math.max(0, inc - exp), goal = exp * mon, gap = Math.max(0, goal - em);
    const cap = gap > 0 ? 0 : left;
    return { left, goal, gap, cap, allowed: Math.min(own, cap), over: own > cap, monthsToGoal: gap > 0 && left > 0 ? Math.ceil(gap / left) : gap > 0 ? null : 0 };
  }
  /* Danışman'ın oranlarını denetler: toplam 100 olur, kesinliğe yakın oran ve aşırı riskli dağılım engellenir. */
  const PROFILES = { temkinli: { label: 'Temkinli', risky: 15, btc: 0 }, dengeli: { label: 'Dengeli', risky: 40, btc: 5 }, atak: { label: 'Atak', risky: 70, btc: 15 } };
  const to100 = a => { const s = a.reduce((x, y) => x + y, 0), r = a.map(x => Math.floor(x / s * 100)); r[r.indexOf(Math.max(...r))] += 100 - r.reduce((x, y) => x + y, 0); return r; };
  const tone = d => d >= 20 ? 'iyi olabilir' : d >= 6 ? 'hafif olumlu' : d > -6 ? 'kararsız' : d > -20 ? 'zayıf görünüyor' : 'şu an zorlayıcı';
  function opinion(raw) {
    const seen = {}, outlook = [], notes = [], pos = v => { v = num(v); return v !== null && v >= 0 ? v : null; };
    (Array.isArray(raw && raw.outlook) ? raw.outlook : []).forEach(o => {
      const v = o && BT[o.key] && !seen[o.key] ? [pos(o.up), pos(o.flat), pos(o.down)] : [null]; if (v.includes(null) || !(v[0] + v[1] + v[2] > 0)) return;
      let [u, f, x] = to100(v); if (u > 70) { f += u - 70; u = 70; notes.push(BT[o.key] + ' için olumlu oran %70 üst sınırına indirildi.'); } if (x > 70) { f += x - 70; x = 70; notes.push(BT[o.key] + ' için olumsuz oran %70 üst sınırına indirildi.'); }
      seen[o.key] = 1; outlook.push({ key: o.key, up: u, flat: f, down: x, tone: tone(u - x), why: String(o.why || ''), wrongIf: String(o.wrongIf || '') });
    });
    const mixes = {};
    for (const k in PROFILES) {
      const m = raw && raw.mixes && raw.mixes[k], keys = Object.keys(BT), v = keys.map(x => pos(m && m[x]) || 0); if (!(v.reduce((a, b) => a + b, 0) > 0)) continue;
      const w = {}, L = PROFILES[k]; to100(v).forEach((x, i) => w[keys[i]] = x);
      const b0 = w.BTC, r0 = w.BIST; w.BTC = Math.min(w.BTC, L.btc); w.BIST = Math.min(w.BIST, L.risky - w.BTC);
      const back = b0 - w.BTC + r0 - w.BIST; if (back) { w.FON += back; notes.push(L.label + ' dağılımda riskli pay sınıra indirildi, %' + back + ' fona aktarıldı.'); } mixes[k] = w;
    }
    return { outlook, mixes, notes };
  }
  /* Risk Yöneticisi'nin kullandığı hazır sayılar. */
  function riskTable(weight, price, closes) {
    const w = Math.min(LIMIT.maxWeight, weight || 10) / 100, c = (closes || []).map(num).filter(x => x > 0);
    const rows = PORTFOLIOS.map(p => ({ sermaye: p.start, pay: p.start * w, kayip10: p.start * w * 0.1, kayip30: p.start * w * 0.3 }));
    let vol = null; if (c.length >= 4) { const r = c.slice(1).map((x, i) => x / c[i] - 1), m = r.reduce((a, b) => a + b, 0) / r.length; vol = Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / (r.length - 1)); }
    return { agirlik: w * 100, fiyat: price, rows, oynaklik: vol, enDusuk: c.length ? Math.min(...c) : null, enYuksek: c.length ? Math.max(...c) : null, dusus: c.length > 1 ? drawdown(c) : null };
  }
  const E = { PROFILES, opinion, ASSETS, MARKETS, PORTFOLIOS, LIMIT, HIST, BT, num, localDay, priceBook, at, last, guard, replay, scores, bench, backtest, needRate, budget, riskTable, drawdown };
  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.Engine = E;
})(typeof self !== 'undefined' ? self : this);

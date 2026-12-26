{
const E = Engine, { AGENTS, BY, P, brief } = Agents;
const $ = i => document.getElementById(i), qa = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const nf = (v, d = 2) => Number(v).toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: d });
const tl = v => nf(v, Math.abs(v) < 1000 ? 2 : 0) + ' TL', pc = (v, d = 2) => (v > 0 ? '+' : v < 0 ? '−' : '') + '\u2060%' + nf(Math.abs(v * 100), d), cls = v => v > 0 ? 'up' : v < 0 ? 'down' : '';
const when = ms => new Date(ms).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const nowStr = () => new Date().toLocaleString('tr-TR', { dateStyle: 'full', timeStyle: 'short' }) + ' (İstanbul)';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const arr = v => Array.isArray(v) ? v : v ? [v] : [], str = v => typeof v === 'string' ? v : v == null ? '' : typeof v === 'object' ? Object.values(v).join(' ') : String(v);
const link = (u, t) => /^https:\/\//.test(u || '') ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t || new URL(u).hostname)}</a>` : esc(t || '');
const ADV = { BIST: 'XU100', ALTIN: 'ALTIN', USD: 'USDTRY', BTC: 'BTC', FON: 'KPI' };
const TRG = { sen: 'Sen başlattın', zamanlayici: 'Zamanlayıcı', kurulum: 'Kurulum çalışması' };
const avatar = (a, s = 44) => `<svg class="av" width="${s}" height="${s}" viewBox="0 0 44 44" aria-hidden="true"><rect width="44" height="44" fill="#8fd6f7"/><rect x="8" y="33" width="28" height="14" fill="${a.shirt}"/><rect x="11" y="9" width="22" height="22" fill="${a.skin}"/><rect x="10" y="6" width="24" height="7" fill="${a.hair}"/><rect x="16" y="18" width="3" height="4" fill="#1b2733"/><rect x="25" y="18" width="3" height="4" fill="#1b2733"/><path d="M17 25q5 4 10 0" fill="none" stroke="#1b2733" stroke-width="1.8"/></svg>`;

/* ---------- durum ---------- */
const D = { reports: [], meetings: [], recs: [], orders: [], days: [], ideas: [], tasks: [], chats: [], mvps: [], settings: [], system: [] };
let db = null, sample = null, ready = false, office = null, live = {}, ctl = null, curMeet = null, panel = null, tab = 'rapor', pfSel = 'p10000', view = 'ofis', busyTxt = '';
const byId = (c, id) => D[c].find(x => x.id === id);
const sorted = c => [...D[c]].sort((a, b) => b.at - a.at);
const say = t => { $('msg').hidden = !t; $('msg').firstElementChild.textContent = t || ''; };
$('msg').lastElementChild.onclick = () => say('');
const ERR = { not_granted: 'Claude çağrısına izin verilmedi. Tekrar başlatınca izin penceresi çıkar.', rate_limited: 'Kullanım sınırına takıldı. Biraz sonra yeniden dene.', quota_exceeded: 'Veri alanı doldu.', revoked: 'Veri bağlantısı kesildi. Sayfayı yenile.' };
const errText = e => e && (e.name === 'AbortError' || e.code === 'aborted' || e.code === 'cancelled') ? 'Durduruldu.' : ERR[e && e.code] || (e && e.message) || 'Bilinmeyen hata';
const locks = {};
const save = (c, id, data) => { const k = c + '/' + id, go = async () => { if (!db) throw new Error('Veri alanına bağlanılamadı.'); const o = JSON.parse(JSON.stringify(data)); delete o.id; try { await db.doc(k).set(o); } catch (e) { if (e.code !== 'unavailable') throw e; await new Promise(r => setTimeout(r, 900)); await db.doc(k).set(o); } }; return locks[k] = (locks[k] || Promise.resolve()).catch(() => { }).then(go); };
const put = (c, o) => { const i = D[c].findIndex(x => x.id === o.id); i < 0 ? D[c].push(o) : D[c][i] = o; paint(); return save(c, o.id, o); };
const bg = () => { const b = byId('system', 'bg'); return b && b.status === 'çalışıyor' && Date.now() - b.at < 20 * 6e4 ? b : null; };
const startDay = () => (byId('system', 'company') || {}).startDay || [...D.days].map(d => d.id).sort()[0] || E.localDay(Date.now());
const book = () => E.priceBook(D.days);

/* ---------- ajan çalıştırıcı ---------- */
const parse = t => { const a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b < a) throw new Error('Ajan okunabilir bir rapor döndürmedi.'); try { return JSON.parse(t.slice(a, b + 1)); } catch { throw new Error('Ajanın raporu bozuk geldi, kaydedilmedi.'); } };
let canSearch = null;
async function call(prompt, web, big) {
  if (!sample) throw new Error('Bu görünümde Claude çağrısı yapılamıyor.');
  if (web && canSearch === null) { try { canSearch = !!(await sample.limits()).webSearch; } catch { canSearch = false; } }
  if (web && !canSearch) throw new Error('Bu görünümde web araması kapalı. Kaynaksız rapor üretmemek için görev çalıştırılmadı.');
  const o = { signal: ctl && ctl.signal, modelTier: big ? 'complex' : 'default' }; if (web) o.webSearch = true;
  const r = await sample(prompt, o); if (r.truncated) throw new Error('Yanıt yarıda kesildi, kaydedilmedi.'); return r;
}
async function run(agent, task, prompt, opt = {}) {
  const t0 = Date.now(), base = { id: uid(), agent, task, at: t0, trigger: 'sen', meeting: opt.meeting || '' }, web = opt.web ?? BY[agent].web;
  live[agent] = { task, at: t0 }; status();
  try {
    const r = await call(prompt, web, opt.big), j = parse(r.text);
    const rep = { ...j, ...base, status: 'bitti', web, headline: str(j.headline), summary: str(j.summary), points: arr(j.points).map(str).slice(0, 6), unknowns: arr(j.unknowns).map(str), view: ['olumlu', 'olumsuz', 'nötr'].includes(j.view) ? j.view : 'nötr', confidence: Math.max(0, Math.min(100, E.num(j.confidence) || 0)), sources: arr(r.sources).filter(s => /^https:\/\//.test(s.url)).slice(0, 12).map(s => ({ title: str(s.title) || s.url, url: s.url })), objections: arr(j.objections).filter(o => o && o.claim && o.why).slice(0, 2), ms: Date.now() - t0 };
    if (web && !rep.sources.length) rep.noSource = true;
    if (opt.after) await opt.after(rep, j);
    await put('reports', rep); return rep;
  } catch (e) {
    const rep = { ...base, status: 'hata', headline: 'Görev tamamlanamadı', summary: errText(e), points: [], unknowns: [], sources: [], view: 'nötr', confidence: 0, ms: Date.now() - t0 };
    put('reports', rep).catch(() => { }); throw e;
  } finally { delete live[agent]; status(); }
}
async function job(name, fn) {
  if (ctl) return say('Şu an başka bir görev sürüyor: ' + busyTxt); if (!db) return say('Veri alanına bağlanılamadı, sonuç kaydedilemeyeceği için görev başlatılmadı.');
  if (!sample) return say('Bu görünümde ajan çalıştırılamıyor. Sayfayı kendi Claude hesabınla aç.');
  ctl = new AbortController(); busyTxt = name; say(''); status(); let out;
  try { out = await fn(); } catch (e) { say(name + ': ' + errText(e)); } finally { ctl = null; busyTxt = ''; live = {}; curMeet = null; status(); paint(); }
  return out;
}
/* Ajanın bulduğu fiyat, ancak tarihli, kaynaklı ve makulse kaydedilir. */
function checkPrice(sym, q) {
  const p = E.num(q && q.p), d = Date.parse((q && q.at) || ''), l = E.last(book(), sym);
  if (!(p > 0)) return 'fiyat yok'; if (!d || d > Date.now() + 864e5) return 'tarih geçersiz'; if (Date.now() - d > 6 * 864e5) return 'fiyat eski (' + q.at + ')';
  if (!/^https:\/\//.test(q.url || '')) return 'kaynak bağlantısı yok'; if (l && Math.abs(p / l.p - 1) > .35) return 'son kayda göre %35\'ten fazla farklı'; return '';
}
async function savePrices(list, meta = {}) {
  const day = E.localDay(Date.now()), prices = { ...((byId('days', day) || {}).prices || {}) }, bad = []; let n = 0;
  arr(list).forEach(q => { const s = str(q.sym).toUpperCase(), a = E.ASSETS[s] || meta; if (!a.ccy) return; const w = checkPrice(s, q); if (w) return bad.push(s + ': ' + w); prices[s] = { p: E.num(q.p), ch: E.num(q.ch), at: q.at, src: str(q.src), url: q.url, ccy: a.ccy }; n++; });
  if (n) await put('days', { id: day, at: Date.now(), prices }); return { n, bad };
}
const pfText = () => E.PORTFOLIOS.map(p => { const r = E.replay(p, D.recs, D.orders, D.days, startDay()); return `${p.start} TL kasa: değer ${r.value.toFixed(2)}, nakit ${r.cash.toFixed(2)}, varlıklar ${r.holdings.map(h => h.sym + ' ' + h.v.toFixed(2)).join(', ') || 'yok'}`; }).join('\n');
const priceText = () => { const b = book(); return Object.keys(b).map(s => { const l = E.last(b, s); return `${s} ${l.p} (${l.ch == null ? '?' : l.ch + '%'}, ${l.at}, ${l.src})`; }).join('; '); };
const setStep = (m, agent, label, s, report) => { const i = m.steps.findIndex(x => x.agent === agent && x.label === label), v = { agent, label, status: s, report: report || '' }; i < 0 ? m.steps.push(v) : m.steps[i] = v; curMeet = m; status(); paint(); return put('meetings', m); };
async function step(m, agent, label, prompt, opt) { await setStep(m, agent, label, 'run'); try { const r = await run(agent, m.title + ': ' + label, prompt, { ...opt, meeting: m.id }); await setStep(m, agent, label, 'bitti', r.id); return r; } catch (e) { await setStep(m, agent, label, 'hata').catch(() => { }); throw e; } }
const fatal = e => ctl && ctl.signal.aborted || ['not_granted', 'rate_limited', 'revoked'].includes(e && e.code);
async function wrapMeet(m, fn) { try { await put('meetings', m); await fn(); m.status = 'bitti'; } catch (e) { m.status = ctl && ctl.signal.aborted ? 'durduruldu' : 'hata'; m.result = errText(e); throw e; } finally { m.end = Date.now(); await put('meetings', m).catch(() => { }); $('mpick').value = m.id; } }

const scan = () => job('Günlük tarama', async () => {
  const m = { id: uid(), kind: 'gunluk', title: 'Günlük tarama', at: Date.now(), trigger: 'sen', status: 'sürüyor', steps: [], who: ['global', 'bist', 'us', 'crypto', 'fund', 'hunter', 'ceo'] };
  await wrapMeet(m, async () => {
    const reps = [], one = id => { const list = Object.entries(E.ASSETS).filter(([, a]) => a.by === id).map(([sym, a]) => ({ sym, ...a })); return step(m, id, 'Piyasa taraması', P.scan(id, nowStr(), list), { after: async (rep, j) => { if (!list.length) return; const s = await savePrices(j.prices); rep.saved = s.n; rep.rejected = s.bad; delete rep.prices; } }); };
    const rs = await Promise.allSettled(['global', 'bist', 'us', 'crypto', 'fund'].map(one));
    rs.forEach(x => { if (x.status === 'fulfilled') reps.push(x.value); else if (fatal(x.reason)) throw x.reason; });
    if (reps.length < 2) throw new Error('Yeterli piyasa raporu gelmediği için özet yazılmadı.');
    try { reps.push(await step(m, 'hunter', 'Aday arama', P.hunt(nowStr(), reps))); } catch (e) { if (fatal(e)) throw e; }
    const c = await step(m, 'ceo', 'Günlük özet', P.daily(nowStr(), reps, pfText())); m.result = c.headline;
  });
});
const resolve = t => { const u = t.trim().toLocaleUpperCase('tr-TR'), k = Object.keys(E.ASSETS).find(s => s === u || E.ASSETS[s].name.toLocaleUpperCase('tr-TR') === u || (u.length > 3 && E.ASSETS[s].name.toLocaleUpperCase('tr-TR').includes(u))); return k ? { sym: k, ...E.ASSETS[k] } : null; };
const meet = text => job('Toplantı: ' + text, async () => {
  const k = resolve(text), x = k ? `${k.name} (${k.sym})` : text.trim(), mk = k ? k.by : 'global';
  const m = { id: uid(), kind: 'varlik', title: x, at: Date.now(), trigger: 'sen', status: 'sürüyor', steps: [], who: ['news', 'fundamental', 'technical', mk, 'risk', 'auditor', 'ceo'] };
  await wrapMeet(m, async () => {
    const T = nowStr(), first = await Promise.allSettled([
      step(m, 'news', '1. Haber incelemesi', P.news(T, x)), step(m, 'fundamental', '2. Temel analiz', P.fundamental(T, x)),
      step(m, 'technical', '3. Teknik analiz', P.technical(T, x)), step(m, mk, '4. Piyasa ortamı', P.market(mk, T, x))]);
    const bad = first.find(r => r.status === 'rejected' && fatal(r.reason)); if (bad) throw bad.reason;
    const by = {}; ['news', 'fundamental', 'technical', 'market'].forEach((n, i) => { if (first[i].status === 'fulfilled') by[n] = first[i].value; });
    if (Object.keys(by).length < 3) throw new Error('Dört incelemeden en az üçü tamamlanmadı, karar verilmedi.');
    const te = by.technical || {}, as = te.asset || {}, sym = k ? k.sym : (str(as.sym).toUpperCase().replace(/[^A-Z0-9.\-]/g, '').slice(0, 12) || 'BILINMEYEN');
    const info = k || { name: str(as.name) || x, market: E.MARKETS[as.market] ? as.market : 'DIGER', ccy: ['TRY', 'USD', 'EUR'].includes(as.ccy) ? as.ccy : 'USD' };
    let q = te.price; if (q && !checkPrice(sym, q)) await savePrices([{ ...q, sym }], info); else { const l = E.last(book(), sym); q = l ? { p: l.p, at: l.at, src: l.src, url: l.url } : null; }
    const tab = E.riskTable(10, q && q.p, arr(te.closes).map(c => c && c.p)), table = `Örnek ağırlık %${tab.agirlik}. ` + tab.rows.map(r => `${r.sermaye} TL kasada pay ${r.pay} TL, %10 düşüşte kayıp ${r.kayip10.toFixed(2)} TL, %30 düşüşte ${r.kayip30.toFixed(2)} TL`).join('; ') + `. Bulunan kapanışların günlük oynaklığı: ${tab.oynaklik == null ? 'hesaplanamadı' : '%' + (tab.oynaklik * 100).toFixed(2)}.`;
    const reps = Object.values(by); by.risk = await step(m, 'risk', '5. Risk hesabı ve itiraz', P.risk(T, x, reps, table)); reps.push(by.risk);
    by.auditor = await step(m, 'auditor', '6. Bağımsız denetim', P.audit(T, x, reps)); reps.push(by.auditor);
    const obs = {}; [['risk', by.risk], ['auditor', by.auditor]].forEach(([from, r]) => r.objections.forEach(o => { if (by[o.to] && o.to !== from) (obs[o.to] = obs[o.to] || []).push({ ...o, from }); }));
    for (const to of Object.keys(obs).slice(0, 2)) { const ag = by[to].agent; try { const r = await step(m, ag, 'İtiraza yanıt', P.reply(ag, T, by[to], obs[to]), { web: false }); r.replyTo = obs[to]; put('reports', r); reps.push(r); by[to] = { ...by[to], view: r.view }; } catch (e) { if (fatal(e)) throw e; } }
    const c = await step(m, 'ceo', '7. CEO kararı', P.decide(T, x, reps, table, pfText()), { big: true }), u = E.last(book(), 'USDTRY');
    const rec = E.guard({ id: uid(), sym, name: info.name, market: info.market, ccy: info.ccy, at: Date.now(), trigger: 'sen', meeting: m.id, verdict: c.verdict, weight: c.weight, price: q && q.p, priceAt: q && q.at, priceSrc: q && q.src, priceUrl: q && q.url, usdtry: u && u.p, reasons: arr(c.reasons).map(str), risk: ['Düşük', 'Orta', 'Yüksek'].includes(c.risk) ? c.risk : 'Yüksek', bull: str(c.bull), bear: str(c.bear), unknowns: c.unknowns, invalid: arr(c.invalid).map(str), dissent: str(c.dissent), confidence: c.confidence, summary: c.summary, votes: Object.fromEntries(['news', 'fundamental', 'technical', 'market', 'risk', 'auditor'].filter(n => by[n]).map(n => [by[n].agent, by[n].view])) }, Date.now());
    if (k && k.index && rec.verdict !== 'BEKLE') { rec.verdict = 'BEKLE'; rec.weight = 0; rec.guard = ['Endeks doğrudan alınamaz, karar yalnızca izleme amaçlı.']; }
    if (rec.ccy === 'USD' && !rec.usdtry && rec.verdict === 'AL') { rec.verdict = 'BEKLE'; rec.weight = 0; rec.guard = ['Dolar kuru kaydı olmadığı için karar BEKLE yapıldı. Önce günlük taramayı çalıştır.']; }
    await put('recs', rec); m.rec = rec.id; m.result = rec.verdict + ': ' + c.headline;
  });
});
const challenge = (rid, who) => job('İtiraz', async () => { const r = byId('reports', rid), a = await run(who, `${BY[r.agent].name} raporuna itiraz`, P.challenge(who, nowStr(), r)); a.about = rid; await put('reports', a); if (a.objections.length) { const b = await run(r.agent, `${BY[who].name} itirazına yanıt`, P.reply(r.agent, nowStr(), r, a.objections.map(o => ({ ...o, from: who }))), { web: false }); b.about = rid; b.replyTo = a.objections.map(o => ({ ...o, from: who })); await put('reports', b); } openAgent(who, 'rapor'); });
const ctxFor = id => `Fiyatlar: ${priceText() || 'yok'}\nPortföyler:\n${pfText()}\nSenin son raporların:\n${brief(sorted('reports').filter(r => r.agent === id && r.status === 'bitti').slice(0, 3)) || 'yok'}\nSon kararlar: ${sorted('recs').slice(0, 3).map(r => `${r.sym} ${r.verdict} (${when(r.at)}): ${r.summary}`).join(' | ') || 'yok'}`;
const ideas = w => job('Fikir araştırması', async () => { await run('business', 'Gelir fikri araştırması', P.ideas(nowStr(), w, D.ideas.map(i => i.title).join(', ')), { after: async (rep, j) => { const l = arr(j.ideas).filter(i => i && i.title); if (!l.length) throw new Error('Fikir gelmedi.'); for (const i of l) await put('ideas', { ...i, id: uid(), at: Date.now(), report: rep.id, trigger: 'sen' }); delete rep.ideas; rep.points = l.map(i => str(i.title)); } }); });
const advise = ask => job('Danışman görüşü', async () => {
  const fresh = [], seen = {}; sorted('reports').forEach(r => { if (r.status === 'bitti' && ['global', 'bist', 'us', 'crypto', 'fund', 'risk', 'ceo'].includes(r.agent) && !seen[r.agent] && Date.now() - r.at < 3 * 864e5) { seen[r.agent] = 1; fresh.push(r); } });
  const enough = ['bist', 'crypto', 'fund'].every(x => seen[x]);
  await run('advisor', ask ? 'Soru: ' + ask : 'Genel görüş', P.advise(nowStr(), fresh, priceText(), ask), { web: !enough, big: true, after: async (rep, j) => {
    const o = E.opinion(j); if (o.outlook.length < 3 || !Object.keys(o.mixes).length) throw new Error('Danışman oranları eksik verdi, kaydedilmedi.');
    const b = book(), px = {}; for (const [k, s] of Object.entries(ADV)) { const l = E.last(b, s); if (l) px[k] = { p: l.p, day: l.day }; }
    Object.assign(rep, o, { mixWhy: str(j.mixWhy), px, basis: fresh.map(r => r.id) });
  } });
});
const mvp = id => job('MVP üretimi', async () => { const i = byId('ideas', id), t0 = Date.now(); live.business = { task: 'MVP yazıyor: ' + i.title, at: t0 }; status(); const r = await call(P.mvp(nowStr(), i), false, true); const a = r.text.search(/<!doctype html/i), z = r.text.lastIndexOf('</html>'); if (a < 0 || z < a) throw new Error('Kod eksik geldi, kaydedilmedi.'); const html = r.text.slice(a, z + 7); await put('mvps', { id, at: Date.now(), html }); await put('reports', { id: uid(), agent: 'business', task: 'MVP üretimi', at: t0, trigger: 'sen', status: 'bitti', headline: i.title + ' için ilk sürüm hazır', summary: `${html.length.toLocaleString('tr-TR')} karakterlik tek dosya. Gelir bölümünde çalıştırıp deneyebilirsin.`, points: [], unknowns: [], sources: [], view: 'nötr', confidence: 0, ms: Date.now() - t0 }); });

/* ---------- görünüm parçaları ---------- */
const list = a => a && a.length ? `<ul>${a.map(x => `<li>${esc(str(x))}</li>`).join('')}</ul>` : '';
function repHTML(r, open) {
  const a = BY[r.agent] || BY.ceo, ex = [];
  if (r.status === 'hata') return `<article class="rep"><header>${avatar(a)}<div><b>${esc(a.name)}</b><br><small>${esc(r.task)} · ${when(r.at)}</small></div></header><span class="bad">Başarısız:</span> ${esc(r.summary)}</article>`;
  if (r.checks) ex.push('<h3>Haber testi</h3>' + `<ul>${arr(r.checks).map(c => `<li><b>${esc(c.q)}</b> ${esc(c.a)}</li>`).join('')}</ul>`);
  if (r.metrics) ex.push('<h3>Göstergeler</h3>' + `<ul>${arr(r.metrics).map(c => `<li><b>${esc(c.k)}:</b> ${esc(c.v)}</li>`).join('')}</ul>`);
  if (r.levels && arr(r.levels).length) ex.push('<h3>Seviyeler</h3>' + `<ul>${arr(r.levels).map(c => `<li><b>${esc(c.k)}:</b> ${esc(c.v)} <small>${esc(c.src)}</small></li>`).join('')}</ul>`);
  if (r.watch) ex.push('<h3>İzlenecekler</h3>' + list(arr(r.watch))); if (r.disagreements) ex.push('<h3>Fikir ayrılıkları</h3>' + list(arr(r.disagreements)));
  if (r.counter) ex.push(`<h3>En güçlü karşı görüş</h3><p>${esc(r.counter)}</p>`);
  if (r.unknowns && r.unknowns.length) ex.push('<h3>Bilinmeyenler</h3>' + list(r.unknowns)); if (r.rejected && r.rejected.length) ex.push('<h3>Kaydedilmeyen fiyatlar</h3>' + list(r.rejected));
  const cand = arr(r.candidates).map(c => `<div class="obj"><b>${esc(c.name)} (${esc(c.sym)})</b><p>${esc(c.why)}</p><p><b>Tuzak:</b> ${esc(c.trap)}</p><button type="button" class="b2" data-meet="${esc(c.sym && E.ASSETS[c.sym] ? c.sym : c.name + ' (' + c.sym + ')')}">Toplantıya al</button></div>`).join('');
  const obj = arr(r.objections).map(o => `<div class="obj"><b>İtiraz: ${esc(str(o.claim))}</b><p>${esc(str(o.why))}</p></div>`).join('') + arr(r.replyTo).map(o => `<div class="obj"><small>${esc((BY[o.from] || {}).name)} itiraz etmişti:</small> ${esc(o.claim)}<br><b>Yanıt: ${esc(r.stance || '')}</b></div>`).join('');
  return `<article class="rep"><header>${avatar(a)}<div><b>${esc(a.name)}</b>, ${esc(a.role)}<br><small>${esc(r.task)} · ${when(r.at)} · ${TRG[r.trigger] || ''}${r.ms ? ' · ' + Math.round(r.ms / 1000) + ' sn' : ''}</small></div><span class="chip">${esc(r.view)}</span></header><h3>${esc(r.headline)}</h3><p>${esc(r.summary)}</p>${r.noSource ? '<p class="bad">Kaynak dönmedi, sayıları doğrulanmamış say.</p>' : ''}${list(r.points)}${cand}${obj}<details${open ? ' open' : ''}><summary>Ayrıntı ve kaynaklar</summary>${ex.join('')}<div class="src">${arr(r.sources).map(s => link(s.url, s.title)).join('') || '<small>Dış kaynak kullanılmadı, ekip raporlarına dayanır.</small>'}</div>${r.agent === 'advisor' && r.outlook ? '<p><a href="#danisman">Oranları Danışman bölümünde gör</a></p>' : ''}${['risk', 'auditor'].includes(r.agent) ? '' : `<button type="button" class="b2" data-chal="${r.id}" data-by="risk">Risk Yöneticisi itiraz etsin</button>`}</details></article>`;
}
const recHTML = r => `<article class="rep"><div class="row" style="justify-content:space-between;align-items:center"><h2>${esc(r.name)} <small>${esc(r.sym)}</small></h2><div><span class="chip ${r.verdict}">${r.verdict}${r.verdict === 'AL' ? ' %' + nf(r.weight) : ''}</span> <span class="chip">Risk: ${esc(r.risk)}</span></div></div><p>${esc(r.summary)}</p><p class="mute">Fiyat ${r.price ? nf(r.price) + ' ' + esc(r.ccy) : 'yok'} · veri tarihi ${esc(r.priceAt || 'yok')} · kaynak ${link(r.priceUrl, r.priceSrc) || 'yok'} · karar ${when(r.at)} · ${TRG[r.trigger] || ''}</p>${arr(r.guard).map(g => `<p class="bad">Sınır uygulandı: ${esc(g)}</p>`).join('')}<div class="g"><div><h3>Gerekçeler</h3>${list(r.reasons)}</div><div><h3>Olumlu senaryo</h3><p>${esc(r.bull)}</p><h3>Olumsuz senaryo</h3><p>${esc(r.bear)}</p></div><div><h3>Belirsizlikler</h3>${list(arr(r.unknowns))}<h3>Hangi durumda geçersiz?</h3>${list(r.invalid)}</div></div>${r.dissent ? `<div class="obj"><b>Katılmayan:</b> ${esc(r.dissent)}</div>` : ''}${byId('meetings', r.meeting) ? `<button type="button" class="b2" data-open="${esc(r.meeting)}">Toplantı kaydını aç</button>` : ''}</article>`;
const tbl = (h, rows, stack = 1) => `<div class="scroll"><table class="${stack ? 'stack' : ''}"><thead><tr>${h.map(x => `<th class="${x[1] || ''}">${x[0]}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td class="${h[i][1] || ''}" data-l="${h[i][0]}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
function lineChart(el, labels, series) {
  const W = Math.max(280, el.clientWidth || 600), H = 220, l = 58, b = 26, all = series.flatMap(s => s.v), lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo) * .12 || hi * .02 || 1, a = lo - pad, z = hi + pad, X = i => l + (labels.length < 2 ? .5 : i / (labels.length - 1)) * (W - l - 14), Y = v => 10 + (z - v) / (z - a) * (H - b - 10), k = Math.ceil(labels.length / Math.max(2, Math.floor(W / 80)));
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(series.map(s => s.n + ' son değer ' + nf(s.v[s.v.length - 1])).join(', '))}">${[a + pad, (a + z) / 2, z - pad].map(v => `<line x1="${l}" x2="${W - 14}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="13" fill="var(--mute)">${nf(v, v < 1000 ? 1 : 0)}</text>`).join('')}${labels.map((t, i) => i % k ? '' : `<text x="${X(i)}" y="${H - 6}" text-anchor="${i ? 'middle' : 'start'}" font-size="13" fill="var(--mute)">${esc(t)}</text>`).join('')}${series.map(s => `<path d="${s.v.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('')}" fill="none" stroke="${s.c}" stroke-width="3" ${s.d ? 'stroke-dasharray="6 5"' : ''}/>${s.v.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="${labels.length > 40 ? 0 : 4}" fill="${s.c}"><title>${esc(labels[i])}: ${esc(tl(v))}</title></circle>`).join('')}`).join('')}</svg><small>${series.map(s => `<b style="color:${s.c}">${s.d ? '╌' : '━'}</b> ${esc(s.n)}`).join(' &nbsp; ')}</small>`;
}

/* ---------- ekranlar ---------- */
const V = {
  ofis() { },
  toplanti() {
    const m = curMeet; $('live').innerHTML = m ? `<h2>${esc(m.title)} sürüyor</h2><div class="steps" style="margin-top:10px">${m.steps.map(s => `<div class="${s.status}"><b>${esc(BY[s.agent].name)}</b><br>${esc(s.label)}: ${s.status === 'run' ? 'çalışıyor' : s.status}</div>`).join('')}</div>` : '';
    const l = sorted('meetings'), o = $('mpick').value; $('mpick').innerHTML = l.map(x => `<option value="${esc(x.id)}">${esc(when(x.at) + ' · ' + x.title + ' · ' + stat(x))}</option>`).join('') || '<option value="">Henüz toplantı yok</option>'; if (l.some(x => x.id === o)) $('mpick').value = o;
    const x = byId('meetings', $('mpick').value); if (!x) return $('mview').innerHTML = '<div class="empty">İlk toplantıyı yukarıdan başlatabilirsin.</div>';
    const key = JSON.stringify([x, D.reports.length, D.recs.length]); if ($('mview')._k === key) return; $('mview')._k = key;
    const rec = byId('recs', x.rec); $('mview').innerHTML = `<h2>${esc(x.title)}</h2><p>${esc(x.result || '')} <span class="chip ${stat(x) === 'bitti' ? '' : 'w'}">${stat(x)}</span> <small>${TRG[x.trigger] || ''}</small></p>${rec ? recHTML({ ...rec, meeting: '' }) : ''}<h2 style="margin:22px 0 10px">Tutanak</h2>` + x.steps.map(s => { const r = byId('reports', s.report); return r ? repHTML(r) : `<article class="rep"><b>${esc(BY[s.agent].name)}</b> · ${esc(s.label)}: <span class="bad">${s.status === 'run' ? (stat(x) === 'sürüyor' ? 'çalışıyor' : 'yarım kaldı') : 'tamamlanamadı'}</span></article>`; }).join('');
  },
  oneriler() {
    const l = sorted('recs'); $('recs').innerHTML = l.map(recHTML).join('') || '<div class="empty">Henüz karar yok. Toplantı odasında bir varlık seç.</div>';
    const s = E.scores(D.recs, D.days); $('score').innerHTML = tbl([['Ajan'], ['Tuttu', 'n'], ['Tutmadı', 'n'], ['Bekliyor', 'n'], ['Yön yok / yatay', 'n']], AGENTS.filter(a => s.by[a.id]).map(a => { const x = s.by[a.id]; return [esc(a.name + ', ' + a.role), x.ok, x.bad, x.wait, x.flat]; })) + (s.list.some(x => x.res === 'tutmadı') ? '<h3>Tutmayan tahminler</h3>' + list(s.list.filter(x => x.res === 'tutmadı').map(x => `${BY[x.agent].name}: ${x.sym} için ${x.vote} dedi, fiyat ${pc(x.mv)} değişti (${when(x.at)})`)) : '');
  },
  danisman() {
    const all = sorted('reports').filter(r => r.agent === 'advisor' && r.status === 'bitti' && arr(r.outlook).length), r = all.find(x => x.id === $('avp').value) || all[0];
    $('avp').parentElement.hidden = all.length < 2; $('avp').innerHTML = all.map(x => `<option value="${esc(x.id)}">${esc(when(x.at) + ' · ' + x.task)}</option>`).join(''); if (r) $('avp').value = r.id;
    if (!r) return $('adv').innerHTML = '<div class="empty">Mert henüz görüş yazmadı.</div>';
    const b = book(), seg = (v, c, n) => v ? `<i style="width:${+v}%;background:${c}" title="${n} %${+v}">${v >= 7 ? '%' + (+v) : ''}</i>` : '';
    $('adv').innerHTML = `<h2>${esc(r.headline)}</h2><p>${esc(r.summary)}</p><p class="mute">${when(r.at)} · kendi güveni %${nf(r.confidence)} · ${TRG[r.trigger] || ''} · dayanak: ${arr(r.basis).map(i => (byId('reports', i) || {}).agent).filter(Boolean).map(i => BY[i].name).join(', ') || 'web araması'}</p>
<h2 class="gap">Enflasyonu geçme ihtimali, 3 ay</h2><p class="mute"><b class="k" style="background:#157a43"></b> geçebilir &nbsp; <b class="k" style="background:#5d6b78"></b> yakın kalır &nbsp; <b class="k" style="background:#c22a24"></b> altında kalır. Oranlar Mert'in tahminidir, ölçülmüş olasılık değildir.</p>
${arr(r.outlook).map(o => { const p0 = (r.px || {})[o.key], l = E.last(b, ADV[o.key]), mv = p0 && l && l.day > p0.day ? l.p / p0.p - 1 : null; return `<div class="opn"><div><b>${esc(E.BT[o.key])}</b> <span class="chip">${esc(o.tone)}</span></div><div class="bar3">${seg(o.up, '#157a43', 'Geçebilir')}${seg(o.flat, '#5d6b78', 'Yakın kalır')}${seg(o.down, '#c22a24', 'Altında kalır')}</div><p>${esc(o.why)}</p><p class="mute"><b>Şu olursa yanılırım:</b> ${esc(o.wrongIf)}${mv === null ? '' : ` · Görüşten bu yana fiyat ${pc(mv)}`}</p></div>`; }).join('')}
<h2 class="gap">Örnek dağılımlar</h2><p>${esc(r.mixWhy)}</p><div class="g">${Object.keys(E.PROFILES).filter(k => r.mixes && r.mixes[k]).map(k => { const w = r.mixes[k], t = E.backtest(w, 10000, 0); return `<div class="card"><h3>${E.PROFILES[k].label}</h3>${Object.keys(E.BT).filter(x => w[x] > 0).sort((x, y) => w[y] - w[x]).map(x => `<div class="mix"><span>${E.BT[x]}</span><b>%${nf(w[x])}</b><i style="width:${+w[x]}%"></i></div>`).join('')}<p class="mute">Bu dağılım Ocak-Ekim 2026'da: getiri ${pc(t.ret, 1)}, enflasyondan sonra ${pc(t.real, 1)}, en büyük düşüş ${pc(t.dd, 1)}.</p><button type="button" class="b2" data-mix="${k}" data-rep="${esc(r.id)}">Geçmiş testinde aç</button></div>`; }).join('')}</div>${arr(r.notes).map(n => `<p class="mute">Sınır uygulandı: ${esc(n)}</p>`).join('')}${list(r.unknowns) ? '<h3 class="gap">Bilmedikleri</h3>' + list(r.unknowns) : ''}<div class="src">${arr(r.sources).map(s => link(s.url, s.title)).join('')}</div>`;
  },
  portfoy() {
    const sd = startDay(), R = E.PORTFOLIOS.map(p => [p, E.replay(p, D.recs, D.orders, D.days, sd)]), b = book();
    $('pfs').innerHTML = R.map(([p, r]) => `<button type="button" class="card" data-pf="${p.id}" aria-pressed="${pfSel === p.id}" style="text-align:left;color:var(--ink);background:var(--soft);outline:${pfSel === p.id ? '3px solid var(--btn)' : 'none'}"><small>${nf(p.start)} TL ile başladı</small><div class="big">${tl(r.value)}</div><span class="${cls(r.pnl)}">${tl(r.pnl)} (${pc(r.ret)})</span></button>`).join('');
    const [p, r] = R.find(x => x[0].id === pfSel), bn = [['BIST 100', 'XU100'], ['Gram altın', 'ALTIN'], ['Para piyasası fonu', 'KPI']].map(([n, s]) => [n, E.bench(b, s, sd)]);
    $('pfd').innerHTML = `<div class="g2"><div><h2>${nf(p.start)} TL kasası</h2><p>Nakit ${tl(r.cash)} · ödenen maliyet ${tl(r.fees)} · en büyük düşüş ${pc(r.dd)}</p><div class="chart" id="pfc"></div><p class="mute">Başlangıç: ${esc(sd)}. Karşılaştırma: ${bn.map(([n, v]) => `${n} ${v == null ? 'ikinci fiyat bekleniyor' : pc(v)}`).join(' · ')}. Stopaj düşülmedi.</p></div><div><h2>Varlıklar</h2>${r.holdings.length ? tbl([['Varlık'], ['Değer', 'n'], ['Kâr/zarar', 'n']], r.holdings.map(h => [`<b>${esc(h.sym)}</b> ${nf(h.q, 6)} adet`, tl(h.v), `<span class="${cls(h.pnl)}">${tl(h.pnl)}</span>`])) : '<div class="empty">Bu kasada henüz varlık yok, tamamı nakit.</div>'}</div></div><h2 style="margin-top:22px">İşlemler</h2>${r.trades.length ? tbl([['Zaman'], ['İşlem'], ['Tutar', 'n'], ['Maliyet', 'n'], ['Gerekçe']], [...r.trades].reverse().map(t => [when(t.at), `<span class="chip ${t.side}">${t.side}</span> ${esc(t.sym)} ${nf(t.q, 6)} × ${tl(t.unit)}`, tl(t.gross), tl(t.fee), `${esc(t.why)} <small>(${t.kind}${t.pnl == null ? '' : ', sonuç ' + tl(t.pnl)})</small>`])) : '<p class="mute">Gerçekleşen işlem yok.</p>'}${r.skipped.length ? '<h3 style="margin-top:14px">Gerçekleşmeyen emirler</h3>' + list(r.skipped.map(s => `${when(s.at)} ${s.side} ${s.sym}: ${s.why}`)) : ''}`;
    lineChart($('pfc'), r.timeline.map(t => t.day.slice(8) + '.' + t.day.slice(5, 7)), [{ n: 'Kasa değeri', v: r.timeline.map(t => t.v), c: 'var(--red)' }, { n: 'Başlangıç', v: r.timeline.map(() => p.start), c: 'var(--mute)', d: 1 }]);
    $('cost').innerHTML = '<p>Bunlar benzetim için seçilmiş yuvarlak varsayımlardır, belirli bir kurumun tarifesi değildir.</p>' + tbl([['Piyasa'], ['Tek yön maliyet', 'n'], ['En küçük adım', 'n']], Object.values(E.MARKETS).map(m => [m.label, '%' + nf(m.cost * 100), nf(m.step, 6)])) + `<p>Tek varlık en çok %${E.LIMIT.maxWeight}, yüksek riskli varlık en çok %${E.LIMIT.highRiskWeight}. Bu sınırları kod uygular, ajanlar aşamaz.</p>`;
    fillOrder();
  },
  piyasa() {
    const b = book(); $('mkt').innerHTML = Object.keys(E.MARKETS).map(mk => { const ks = Object.keys({ ...E.ASSETS, ...b }).filter(s => (E.ASSETS[s] || { market: 'DIGER' }).market === mk); return ks.length ? `<h2 style="margin:20px 0 6px">${E.MARKETS[mk].label}</h2>` + tbl([['Varlık'], ['Son', 'n'], ['Günlük', 'n'], ['Veri tarihi'], ['Kaynak']], ks.map(s => { const l = E.last(b, s), a = E.ASSETS[s] || { name: s }; return [`<b>${esc(s)}</b> ${esc(a.name === s ? '' : a.name)}`, l ? nf(l.p, l.p < 10 ? 4 : 2) + (l.ccy && l.ccy !== 'PUAN' ? ' ' + esc(l.ccy) : '') : 'veri yok', l && l.ch != null ? `<span class="${cls(l.ch)}">${pc(l.ch / 100)}</span>` : '-', l ? esc(l.at) : '-', l ? link(l.url, l.src) : 'ilk tarama bekleniyor']; })) : ''; }).join('');
  },
  gelir() {
    $('ideas').innerHTML = sorted('ideas').map(i => { const m = byId('mvps', i.id); return `<article class="rep"><div class="row" style="justify-content:space-between"><h2>${esc(i.title)}</h2><span class="chip">${esc(i.kind)} · puan ${esc(i.score)}</span></div><p><b>Sorun:</b> ${esc(i.problem)}</p><p><b>Müşteri:</b> ${esc(i.customer)}</p><p><b>Rakip ve fiyat:</b> ${esc(i.competitors)}</p><p><b>Maliyet:</b> ${esc(i.cost)}</p><p><b>Gelir varsayımı:</b> ${esc(i.revenue)}</p><p><b>En büyük risk:</b> ${esc(i.risk)}</p><p><b>İlk adım:</b> ${esc(i.firstStep)}</p><div class="src">${arr((byId('reports', i.report) || {}).sources).map(s => link(s.url, s.title)).join('')}</div><div class="row"><button type="button" data-mvp="${i.id}" data-run>${m ? 'MVP\'yi yeniden üret' : 'Çalışan MVP üret'}</button>${m ? `<button type="button" class="b2" data-play="${i.id}">Çalıştır</button><button type="button" class="b2" data-copy="${i.id}">Kodu kopyala</button>` : ''}</div><div id="play-${i.id}"></div></article>`; }).join('') || '<div class="empty">Henüz fikir yok. Bora boştayken yukarıdan görev verebilirsin.</div>'; gate();
  },
  test() { bt(); goal(); },
  butce() { const s = byId('settings', 'main'); if (s && !$('bf')._d) { $('bf')._d = 1;[['bi', 'income'], ['be', 'expenses'], ['bm', 'emergency'], ['bk', 'months'], ['bv', 'invest']].forEach(([i, k]) => { if (!$(i).value || i === 'bk') $(i).value = s[k] ?? ''; }); } bud(); },
  kayitlar() {
    const b = byId('system', 'bg'), sc = byId('system', 'company') || {}; $('bg').innerHTML = `<h2>Arka plan zamanlayıcısı</h2><p>${esc(sc.schedule || 'Henüz kurulmadı.')}</p><p>${b ? `Son durum: <b>${esc(b.status)}</b> · ${when(b.at)}${b.note ? ' · ' + esc(b.note) : ''}` : 'Zamanlayıcı henüz hiç çalışmadı.'}${b && Date.now() - b.at > 4 * 864e5 ? ' <span class="bad">4 günden uzun süredir çalışmadı.</span>' : ''}</p>`;
    const q = sorted('tasks'); $('queue').innerHTML = q.length ? '<h2>Arka plana bırakılan görevler</h2>' + tbl([['Ajan'], ['Görev'], ['Durum'], ['']], q.map(t => [esc(BY[t.agent].name), esc(t.text), esc(t.status), t.status === 'bekliyor' ? `<button type="button" class="b2" data-deltask="${t.id}">Sil</button>` : ''])) : '';
    const f = $('lf').value, l = sorted('reports').filter(r => !f || r.agent === f); $('log').innerHTML = l.slice(0, 40).map(r => repHTML(r)).join('') + (l.length > 40 ? `<p class="mute">Son 40 kayıt gösteriliyor, toplam ${l.length}.</p>` : '') || '<div class="empty">Kayıt yok.</div>';
  }
};
const stat = m => m.status === 'sürüyor' && !(curMeet && curMeet.id === m.id) && Date.now() - m.at > 30 * 6e4 ? 'yarım kaldı' : m.status;
let pq = 0; const paint = () => { if (pq) return; pq = requestAnimationFrame(() => { pq = 0; const box = $('v-' + view), t = box.scrollTop, op = [...box.querySelectorAll('.rep details')].map(d => d.open); V[view](); if (view === 'kayitlar' || view === 'oneriler') [...box.querySelectorAll('.rep details')].forEach((d, i) => { if (op[i]) d.open = true; }); box.scrollTop = t; gate(); if (panel && !$('pan').contains(document.activeElement)) drawPanel(); status(); }); };
const gate = () => { qa('[data-act=stop]').forEach(b => b.hidden = !ctl); qa('[data-act=scan],[data-run],[data-chal],[data-meet]').forEach(b => { b.disabled = !!ctl || !ready; }); };

/* ---------- ofisin gerçek durumu ---------- */
function status() {
  const b = bg(), last = {}; sorted('reports').forEach(r => { if (!last[r.agent] && r.status === 'bitti') last[r.agent] = r; });
  const inM = curMeet && curMeet.kind === 'varlik' ? curMeet.who : [];
  if (office) AGENTS.forEach(a => { const w = live[a.id] || (b && b.agent === a.id ? { task: b.task } : null), r = last[a.id]; office.set(a.id, { work: !!w, meeting: inM.includes(a.id), sub: w ? 'çalışıyor' : r ? 'son: ' + when(r.at) : 'henüz görev almadı', title: w ? 'Şu an' : r ? 'Son rapor' : 'Boşta', body: w ? w.task : r ? r.headline : 'Görev bekliyor' }); });
  if (office) { const k = book(), g = (s, d = 0, u = '') => { const l = E.last(k, s); return l ? nf(l.p, d) + u : 'veri yok'; }; const pf = E.replay(E.PORTFOLIOS[3], D.recs, D.orders, D.days, startDay()); office.wall([['BIST 100', g('XU100')], ['Gram altın', g('ALTIN', 0, ' TL')], ['Dolar', g('USDTRY', 2, ' TL')], ['S&P 500', g('SPX')], ['Bitcoin', g('BTC', 0, ' $')], ['50.000 TL kasası', tl(pf.value)]]); }
  const w = Object.keys(live), lr = sorted('reports')[0]; $('now').textContent = w.length ? `${w.map(i => BY[i].name).join(', ')} çalışıyor: ${live[w[0]].task}` : b ? `Zamanlayıcı çalışıyor: ${BY[b.agent] ? BY[b.agent].name + ', ' : ''}${b.task || ''}` : !ready ? 'Kayıtlar yükleniyor…' : lr ? `Ekip boşta. Son iş: ${BY[lr.agent].name}, ${when(lr.at)}. Bir çalışana tıkla.` : 'Ekip boşta.';
  const ps = $('pst'); if (ps && panel) ps.textContent = live[panel] ? 'Çalışıyor: ' + live[panel].task : 'Boşta'; gate();
}

/* ---------- ajan ekranı ---------- */
function openAgent(id, t) { panel = id; tab = t || tab; $('pan').hidden = false; drawPanel(); $('who').value = id; }
function drawPanel() {
  const a = BY[panel], rs = sorted('reports').filter(r => r.agent === panel), c = byId('chats', panel) || { msgs: [] }; const keep = $('ctext') ? $('ctext').value : '', sc = $('pan').scrollTop;
  $('pan').innerHTML = `<div class="ph">${avatar(a, 64)}<div><h2>${esc(a.name)}</h2>${esc(a.role)}<br><small id="pst"></small></div><button type="button" class="b2" id="pclose" aria-label="Kapat">✕</button></div><div class="tabs">${[['rapor', 'Raporlar'], ['konus', 'Konuş'], ['gorev', 'Görev ver'], ['kart', 'Görev tanımı']].map(([k, n]) => `<button type="button" data-tab="${k}" aria-pressed="${tab === k}">${n}</button>`).join('')}</div>` + ({
    rapor: () => rs.slice(0, 12).map(r => repHTML(r)).join('') || `<div class="empty">${esc(a.name)} henüz görev almadı.</div>`,
    konus: () => `<div class="chat" id="chat">${c.msgs.map(m => `<div class="${m.r === 'user' ? 'u' : ''}">${esc(m.t)}</div>${arr(m.src).length ? `<span class="src">${m.src.map(s => link(s.url, s.title)).join('')}</span>` : ''}`).join('') || `<p class="mute">${esc(a.trait)}</p>`}</div><form id="cf"><label>Mesajın<textarea id="ctext" rows="2" maxlength="1500" required></textarea></label><label style="display:flex;gap:8px;align-items:center;margin:8px 0;font-weight:400"><input type="checkbox" id="cweb" style="width:20px;min-height:20px;margin:0"> Yanıt için web'de arasın</label><button data-run>Gönder</button></form>`,
    gorev: () => `<form id="tf"><label>Görev<textarea id="ttext" rows="4" maxlength="800" required placeholder="Örneğin: Bu hafta açıklanacak önemli verileri listele"></textarea></label><div class="row" style="margin-top:10px"><button data-run value="now">Şimdi çalıştır</button><button class="b2" value="bg">Arka plana bırak</button></div><p class="mute">Arka plana bırakılan görevi sabah zamanlayıcısı yapar.</p></form>`,
    kart: () => `<h3>Görevi</h3><p>${esc(a.duty)}</p><h3>Karakteri</h3><p>${esc(a.trait)}</p><h3>Analiz yöntemi</h3>${list(a.method)}<h3>Veri kaynakları</h3>${list(a.sources)}<p>${a.web ? 'Web araması yapar.' : 'Web araması yapmaz, yalnızca ekip raporlarıyla çalışır.'}</p><h3>Çalışma geçmişi</h3><p>${rs.filter(r => r.status === 'bitti').length} tamamlanan, ${rs.filter(r => r.status === 'hata').length} başarısız görev.</p>`
  })[tab](); $('pan').scrollTop = sc; if ($('ctext')) $('ctext').value = keep; status();
}
async function chat(text, web) {
  const id = panel, c = JSON.parse(JSON.stringify(byId('chats', id) || { id, msgs: [] })); c.msgs.push({ r: 'user', t: text, at: Date.now() }); await put('chats', c); $('ctext').value = ''; drawPanel();
  await job('Sohbet', async () => {
    live[id] = { task: 'seninle konuşuyor', at: Date.now() }; status(); const h = c.msgs.slice(-9).map(m => ({ role: m.r, content: m.t })); while (h[0].role !== 'user') h.shift(); h[0] = { role: 'user', content: P.chat(id, nowStr(), ctxFor(id)) + '\n\nMesaj: ' + h[0].content };
    const r = await call(h, web); c.msgs.push({ r: 'assistant', t: r.text.trim(), at: Date.now(), src: arr(r.sources).filter(s => /^https:/.test(s.url)).slice(0, 6).map(s => ({ title: str(s.title), url: s.url })) }); c.msgs = c.msgs.slice(-40); await put('chats', c);
  }); if (panel === id && tab === 'konus') { drawPanel(); $('pan').scrollTop = 1e6; }
}

/* ---------- formlar ---------- */
const W0 = { BIST: 20, ALTIN: 20, USD: 0, BTC: 5, FON: 55 };
$('btw').innerHTML = Object.keys(E.BT).map(k => `<label>${E.BT[k]} <span id="w-${k}-t"></span><input type="range" id="w-${k}" min="0" max="100" step="5" value="${W0[k]}"></label>`).join('');
function bt() {
  const w = {}; Object.keys(E.BT).forEach(k => w[k] = +$('w-' + k).value); const s = Object.values(w).reduce((a, b) => a + b, 0); Object.keys(w).forEach(k => $('w-' + k + '-t').textContent = s ? '%' + nf(w[k] / s * 100, 0) : '%0');
  const r = E.backtest(w, +$('bts').value, Math.max(0, +$('btm').value || 0)); if (!r) return $('btr').innerHTML = '<div class="empty">En az bir varlığa pay ver.</div>';
  $('btr').innerHTML = `<div class="g"><div><small>10 ay sonunda</small><div class="big">${tl(r.end)}</div>yatırılan ${tl(r.paid)}</div><div><small>Kâr/zarar</small><div class="big ${cls(r.pnl)}">${tl(r.pnl)}</div>getiri ${pc(r.ret)}</div><div><small>Enflasyondan sonra</small><div class="big ${cls(r.real)}">${pc(r.real)}</div>alım gücü değişimi</div><div><small>En büyük düşüş</small><div class="big down">${pc(r.dd)}</div>ay sonlarına göre</div></div><div class="chart" id="btc" style="margin-top:16px"></div><p class="mute">Tek başına: ${Object.keys(E.BT).map(k => `${E.BT[k]} ${pc(E.backtest({ [k]: 1 }, 1000, 0).ret, 1)}`).join(' · ')}. On ay, sonuç çıkarmak için çok kısa bir dönemdir.</p>`;
  let p = +$('bts').value; const mo = Math.max(0, +$('btm').value || 0); lineChart($('btc'), ['Baş.', ...E.HIST.months], [{ n: 'Karışım', v: r.line, c: 'var(--red)' }, { n: 'Yatırılan para', v: r.line.map((_, i) => p + mo * Math.max(0, i - 1)), c: 'var(--mute)', d: 1 }]);
}
function goal() { const s = +$('gs').value, t = +$('gt').value, m = Math.floor(+$('gm').value), a = Math.max(0, +$('ga').value || 0), r = E.needRate(s, t, m, a); $('gr').textContent = r === null ? 'Başlangıç ve süre gir.' : r === 0 ? 'Eklemeler tek başına hedefe yetiyor, getiri gerekmiyor.' : `Her ay %${nf(r * 100)} kazandırması gerekir. Tek bir ay %20 düşerse, aynı sürede kalan aylarda gereken oran %${m > 1 ? nf(E.needRate(s * .8 + a, t, m - 1, a) * 100) : '-'} olur.`; }
function bud() {
  const s = { income: $('bi').value, expenses: $('be').value, emergency: $('bm').value, months: $('bk').value, invest: $('bv').value }; if (!s.income || !s.expenses) return $('br').innerHTML = '<div class="empty">Gelir ve gider girince korunacak tutar burada görünür. Aylık gelirinin tamamı yatırıma ayrılmış sayılmaz.</div>';
  const b = E.budget(s); $('br').innerHTML = `<div class="g"><div><small>Ay sonunda artan</small><div class="big">${tl(b.left)}</div></div><div><small>Acil durum hedefi</small><div class="big">${tl(b.goal)}</div>${b.gap ? 'eksik ' + tl(b.gap) : 'tamam'}</div><div><small>Yatırım bütçesi tavanı</small><div class="big">${tl(b.cap)}</div></div></div><p>${b.gap ? `Kalkan kuralı, acil durum parası tamamlanana kadar tavanı 0 TL tutar. Artanın tamamı oraya giderse ${b.monthsToGoal ? 'yaklaşık ' + b.monthsToGoal + ' ay sürer' : 'bu gelir ve giderle dolmaz'}.` : b.over ? `Yazdığın bütçe artan paradan yüksek. Kural ${tl(b.allowed)} ile sınırlar.` : 'Yazdığın bütçe yaşam giderine ve acil durum parasına dokunmuyor.'}</p>`;
}
const fillOrder = () => { const b = book(), ks = Object.keys(b).filter(s => !(E.ASSETS[s] || {}).index), o = $('osym').value; if ($('osym').options.length !== ks.length) { $('osym').innerHTML = ks.map(s => `<option value="${esc(s)}">${esc(s + ' ' + ((E.ASSETS[s] || {}).name || ''))}</option>`).join(''); if (ks.includes(o)) $('osym').value = o; } const l = E.last(b, $('osym').value); $('oinfo').textContent = l ? `Kayıtlı son fiyat ${nf(l.p, 4)} ${l.ccy || ''}, veri tarihi ${l.at}. Emir bu fiyattan işlenir.` : 'Önce fiyat kaydı gerekiyor.'; };
$('opf').innerHTML = E.PORTFOLIOS.map(p => `<option value="${p.id}">${nf(p.start)} TL kasası</option>`).join(''); $('opf').value = pfSel;
$('syms').innerHTML = Object.keys(E.ASSETS).map(s => `<option value="${s}">${E.ASSETS[s].name}</option>`).join('');
$('lf').innerHTML = '<option value="">Bütün ajanlar</option>' + AGENTS.map(a => `<option value="${a.id}">${a.name}, ${a.role}</option>`).join('');
$('who').innerHTML = '<option value="">Çalışanın yanına git</option>' + AGENTS.map(a => `<option value="${a.id}">${a.name}, ${a.role}</option>`).join('');
$('who').onchange = e => { const id = e.target.value; if (id) office && view === 'ofis' ? office.go(id) : openAgent(id); };
$('bt').oninput = bt; $('bt').onsubmit = e => e.preventDefault(); ['gs', 'gt', 'gm', 'ga'].forEach(i => $(i).oninput = goal); $('bf').oninput = bud; $('osym').onchange = fillOrder; $('mpick').onchange = () => V.toplanti(); $('lf').onchange = () => V.kayitlar(); $('avp').onchange = () => V.danisman();
$('adf').onsubmit = e => { e.preventDefault(); $('avp').value = ''; $('avp').innerHTML = ''; advise($('adq').value.trim()); };
$('mf').onsubmit = e => { e.preventDefault(); const t = $('msym').value.trim(); if (t) meet(t); };
$('idf').onsubmit = e => { e.preventDefault(); ideas($('idw').value.trim()); };
$('bf').onsubmit = async e => { e.preventDefault(); try { await put('settings', { id: 'main', income: +$('bi').value || 0, expenses: +$('be').value || 0, emergency: +$('bm').value || 0, months: +$('bk').value || 3, invest: +$('bv').value || 0, at: Date.now() }); $('bmsg').textContent = 'Kaydedildi, ' + when(Date.now()); } catch (x) { $('bmsg').textContent = 'Kaydedilemedi: ' + errText(x); } };
$('of').onsubmit = async e => {
  e.preventDefault(); const s = $('osym').value, l = E.last(book(), s), a = E.ASSETS[s] || { name: s, market: 'DIGER', ccy: (l || {}).ccy }, side = $('oside').value, amt = +$('otl').value || 0, u = E.last(book(), 'USDTRY'); if (!l) return say('Bu varlık için fiyat kaydı yok.'); if (side === 'AL' && !(amt > 0)) return say('Alım için tutar yaz.');
  const o = { id: uid(), pf: $('opf').value, sym: s, name: a.name, market: a.market, ccy: a.ccy, side, tl: amt || null, price: l.p, priceAt: l.at, usdtry: u && u.p, at: Date.now(), why: $('owhy').value.trim() };
  const r = E.replay(E.PORTFOLIOS.find(p => p.id === o.pf), D.recs, [...D.orders, o], D.days, startDay()), sk = r.skipped.find(x => x.at === o.at); if (sk) return say('Emir gerçekleşmez: ' + sk.why);
  try { await put('orders', o); pfSel = o.pf; e.target.reset(); $('opf').value = pfSel; say('Sanal emir kaydedildi.'); paint(); } catch (x) { say('Kaydedilemedi: ' + errText(x)); }
};
document.addEventListener('submit', async e => {
  if (e.target.id === 'cf') { e.preventDefault(); const t = $('ctext').value.trim(); if (!t) return; if (ctl) return say('Önce süren görev bitsin: ' + busyTxt); if (!sample) return say('Bu görünümde ajanla konuşulamıyor.'); chat(t, $('cweb').checked).catch(x => say(errText(x))); }
  if (e.target.id === 'tf') { e.preventDefault(); const id = panel, t = $('ttext').value.trim(); if (!t) return; if (e.submitter && e.submitter.value === 'bg') { try { await put('tasks', { id: uid(), agent: id, text: t, status: 'bekliyor', at: Date.now() }); $('ttext').value = ''; say('Görev kuyruğa alındı. Kayıtlar bölümünden izleyebilirsin.'); } catch (x) { say(errText(x)); } } else { document.activeElement.blur(); await job('Görev', () => run(id, t, P.task(id, nowStr(), t, ctxFor(id)))); tab = 'rapor'; if (panel) drawPanel(); } }
});
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.act === 'scan') scan(); else if (d.act === 'stop') { ctl && ctl.abort(); } else if (d.cam) office && office.turn(+d.cam); else if (d.zoom) office && office.zoom(+d.zoom);
  else if (d.tab) { tab = d.tab; drawPanel(); } else if (b.id === 'pclose') { panel = null; $('pan').hidden = true; $('who').value = ''; }
  else if (d.pf) { pfSel = d.pf; $('opf').value = pfSel; V.portfoy(); } else if (d.open) { location.hash = 'toplanti'; setTimeout(() => { $('mpick').value = d.open; V.toplanti(); }, 60); }
  else if (d.chal) challenge(d.chal, d.by); else if (d.meet) { panel = null; $('pan').hidden = true; $('msym').value = d.meet; location.hash = 'toplanti'; meet(d.meet); }
  else if (d.mix) { const w = byId('reports', d.rep).mixes[d.mix]; Object.keys(E.BT).forEach(k => $('w-' + k).value = w[k] || 0); location.hash = 'test'; }
  else if (d.mvp) mvp(d.mvp); else if (d.play) { const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts allow-forms'); f.title = 'MVP önizleme'; f.srcdoc = byId('mvps', d.play).html; $('play-' + d.play).replaceChildren(f); }
  else if (d.copy) navigator.clipboard.writeText(byId('mvps', d.copy).html).then(() => say('Kod kopyalandı.'), () => say('Tarayıcı kopyalamaya izin vermedi.'));
  else if (d.deltask) { D.tasks = D.tasks.filter(t => t.id !== d.deltask); paint(); db.doc('tasks/' + d.deltask).delete().catch(x => say(errText(x))); }
});

/* ---------- açılış ---------- */
const route = () => { const h = location.hash.slice(1); view = V[h] ? h : 'ofis'; qa('main>section').forEach(s => s.hidden = s.id !== 'v-' + view); qa('#nav a').forEach(a => { const on = a.hash === '#' + view; on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); if (on) a.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }); if (office) office.active(view === 'ofis'); paint(); };
try { office = window.createOffice && createOffice($('cv'), AGENTS, { open: id => openAgent(id) }); } catch (e) { console.error(e); }
if (!office) { $('cv').hidden = true; say('Bu tarayıcı üç boyutlu ofisi açamadı. Çalışanlara soldaki listeden ulaşabilirsin.'); }
const theme = () => { const t = document.documentElement.dataset.theme; office && office.setTheme(t ? t === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches); };
const thObs = new MutationObserver(theme); thObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', theme); theme();
if (document.fonts) document.fonts.load('700 40px "Baloo 2"').then(() => { AGENTS.forEach(a => { }); status(); });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (view === 'portfoy' || view === 'test') paint(); }, 200); });
addEventListener('hashchange', route); route(); status();
setInterval(() => { if (bg() || curMeet) status(); }, 60000);
(async () => {
  if (!window.claude || !claude.use) { ready = false; return say('Kayıtlar yalnızca Claude içinde açılınca yüklenir.'); }
  claude.use('sample').then(s => { sample = s; gate(); if (!s && !document.documentElement.classList.contains('site')) say('Bu görünümde ajanlara canlı görev verilemiyor, kayıtlı raporlar okunabilir.'); });
  db = await claude.use('db'); if (!db) return say('Veri alanına bağlanılamadı. Sayfayı Claude hesabınla açıp yenile.');
  const names = Object.keys(D), got = new Set(), slow = setTimeout(() => say('Kayıtlara ulaşmak uzun sürüyor, ekrandakiler eski olabilir.'), 10000);
  names.forEach(c => { let q = db.collection(c); q = ['reports', 'meetings', 'recs', 'orders', 'ideas', 'tasks'].includes(c) ? q.orderBy('at', 'desc').limit(c === 'reports' ? 300 : 500) : q.limit(1000); q.onSnapshot(s => { D[c] = s.docs.map(d => ({ ...d.data(), id: d.id })); if (!s.metadata.fromCache) got.add(c); if (got.size === names.length && !ready) { ready = true; clearTimeout(slow); if (/uzun sürüyor/.test($('msg').textContent)) say(''); } paint(); }, e => { clearTimeout(slow); say('Kayıtlar okunamadı: ' + errText(e)); }); });
})();
window.__ofis = { D, get office() { return office; } };
}

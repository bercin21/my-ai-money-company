/* Claude dışında (örneğin GitHub Pages) çalışan sürüm.
   - Kayıtlı raporlar data/ofis.json dosyasından okunur.
   - Ziyaretçinin sanal emirleri ve bütçesi yalnızca kendi tarayıcısında kalır.
   - Canlı ajanlar burada çalışmaz: Claude bağlantısı ister. Bu yüzden ilgili düğmeler gizlenir.
   - Kripto ve kur fiyatı açık API'lerden canlı alınabilir (CoinGecko, Frankfurter). */
if (!window.claude) {
  document.documentElement.classList.add('site');
  const KEY = 'yatirim-ofisim', own = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
  const store = {}, subs = {};
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(own)); } catch { } };
  const docs = c => Object.entries(store).filter(([k]) => k.startsWith(c + '/')).map(([k, v]) => ({ id: k.slice(c.length + 1), exists: true, data: () => v }));
  const fire = c => (subs[c] || []).forEach(f => f({ docs: docs(c), metadata: { fromCache: false } }));
  const loaded = fetch('data/ofis.json').then(r => { if (!r.ok) throw new Error('Kayıt dosyası okunamadı.'); return r.json(); }).then(j => { for (const c in j) for (const { id, ...d } of j[c]) store[c + '/' + id] = d; Object.assign(store, own); });
  const q = c => ({ orderBy: () => q(c), limit: () => q(c), onSnapshot(f, bad) { loaded.then(() => { (subs[c] = subs[c] || []).push(f); f({ docs: docs(c), metadata: { fromCache: false } }); }, e => bad && bad(e)); } });
  const db = { collection: q, doc: p => ({ async set(d) { store[p] = own[p] = d; keep(); fire(p.split('/')[0]); }, async delete() { delete store[p]; delete own[p]; keep(); fire(p.split('/')[0]); } }) };
  window.claude = { use: async n => n === 'db' ? db : null };
  window.canliFiyat = async () => {
    const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(new URL(u).hostname + ' yanıt vermedi (' + r.status + ')'); return r.json(); };
    const day = Engine.localDay(Date.now()), res = await Promise.allSettled([get('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd&include_24hr_change=true'), get('https://api.frankfurter.dev/v1/latest?base=USD&symbols=TRY'), get('https://api.frankfurter.dev/v1/latest?base=EUR&symbols=TRY')]);
    const prices = { ...((store['days/' + day] || {}).prices || {}) }; let n = 0; const bad = res.filter(r => r.status === 'rejected').map(r => r.reason.message);
    const put = (s, p, ch, at, src, url, ccy) => { if (p > 0) { prices[s] = { p, ch, at, src, url, ccy }; n++; } };
    if (res[0].value) for (const [s, k] of [['BTC', 'bitcoin'], ['ETH', 'ethereum']]) { const x = res[0].value[k]; x && put(s, x.usd, x.usd_24h_change == null ? null : +x.usd_24h_change.toFixed(2), day, 'CoinGecko', 'https://www.coingecko.com/en/coins/' + k, 'USD'); }
    [['USDTRY', res[1]], ['EURTRY', res[2]]].forEach(([s, r]) => r.value && put(s, r.value.rates && r.value.rates.TRY, null, r.value.date, 'Frankfurter (ECB)', 'https://frankfurter.dev/', 'TRY'));
    if (n) await db.doc('days/' + day).set({ at: Date.now(), prices }); return { n, bad };
  };
}

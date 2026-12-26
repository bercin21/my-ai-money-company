const E=require('../engine.js'),A=require('assert');
const t=Date.parse('2026-12-28T12:00:00'),D=864e5,days=[{id:'2026-12-26',prices:{USDTRY:{p:50},THYAO:{p:300},SPY:{p:700},XU100:{p:11000}}},{id:'2027-01-05',prices:{USDTRY:{p:52},THYAO:{p:330},XU100:{p:10000}}}];
const rec={id:'r',sym:'THYAO',market:'BIST',ccy:'TRY',verdict:'AL',weight:20,price:300,priceAt:'2026-12-28',at:t,votes:{news:'olumlu',risk:'olumsuz',tech:'nötr'},reasons:['x']};
let r=E.replay({id:'p10000',start:10000},[rec],[],days,'2026-12-26');
A.equal(r.holdings[0].q,6);A(Math.abs(r.value-(10000-1800-5.4+6*330))<1e-6);A(Math.abs(r.cash-8194.6)<1e-6);
r=E.replay({id:'p100',start:100},[rec],[],days,'2026-12-26');A.equal(r.trades.length,0);A.match(r.skipped[0].why,/en küçük alım 300/);A.equal(r.value,100);
r=E.replay({id:'p1000',start:1000},[],[{pf:'p1000',sym:'SPY',market:'ABD',ccy:'USD',side:'AL',tl:500,price:700,usdtry:50,at:t}],days,'2026-12-26');
A(r.holdings[0].v>500&&r.holdings[0].v<530,'kur etkisi');A(r.cash>=0);
r=E.replay({id:'p1000',start:1000},[],[{pf:'p1000',sym:'SPY',market:'ABD',ccy:'USD',side:'AL',tl:5000,price:700,usdtry:50,at:t},{pf:'p1000',sym:'SPY',market:'ABD',ccy:'USD',side:'SAT',price:700,usdtry:50,at:t+1}],days,'2026-12-26');
A.equal(r.holdings.length,0);A(r.cash<1000&&r.cash>985);A(Math.abs(1000-r.cash-r.fees)<1e-6);
let s=E.scores([rec],days).by;A.equal(s.news.ok,1);A.equal(s.risk.bad,1);A.equal(s.tech.flat,1);
A.equal(E.guard({...rec,price:null},t).verdict,'BEKLE');A.equal(E.guard({...rec,priceAt:'2026-12-01'},t).verdict,'BEKLE');A.equal(E.guard({...rec,weight:90,risk:'Yüksek'},t).weight,5);
let b=E.backtest({FON:100},10000,0);A(Math.abs(b.ret-(E.HIST.FON.reduce((a,x)=>a*(1+x/100),1)-1))<1e-9);A.equal(b.dd,0);
b=E.backtest({BIST:100},10000,1000);A.equal(b.paid,19000);A(b.dd<-.2);console.log('BIST',E.backtest({BIST:100},50000,0),'BTC',E.backtest({BTC:1},50000,0).ret);
A(Math.abs(E.needRate(50000,100000,12,0)-(2**(1/12)-1))<1e-9);A.equal(E.needRate(50000,60000,12,1000),0);
b=E.budget({income:50000,expenses:35000,emergency:40000,months:3,invest:5000});A.equal(b.gap,65000);A.equal(b.allowed,0);A.equal(b.monthsToGoal,5);
console.log('motor testleri geçti');
{const o=E.opinion({outlook:[{key:'BIST',up:95,flat:3,down:2},{key:'ALTIN',up:1,flat:1,down:1},{key:'BIST',up:1,flat:1,down:1},{key:'X',up:1,flat:1,down:1},{key:'USD',up:'a',flat:1,down:1}],mixes:{temkinli:{BIST:50,BTC:20,FON:30},atak:{BIST:3,ALTIN:3,USD:3},dengeli:{}}});
A.equal(o.outlook.length,2);A.equal(o.outlook[0].up,70);o.outlook.forEach(x=>A.equal(x.up+x.flat+x.down,100));A.equal(o.mixes.temkinli.BTC,0);A.equal(o.mixes.temkinli.BIST,15);A.equal(o.mixes.temkinli.FON,85);A(!o.mixes.dengeli);A.equal(Object.values(o.mixes.atak).reduce((a,b)=>a+b),100);A.equal(E.opinion(null).outlook.length,0);console.log('danışman testleri geçti');}

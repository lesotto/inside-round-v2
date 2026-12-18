const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  const dir = __dirname, out = dir + '/../site/materials/';
  const jobs = [['deck.html','Inside_Round_Investor_Presentation.pdf',{width:'1280px',height:'720px'}],['fact.html','Inside_Round_Fact_Sheet_Q4_2026.pdf',{format:'Letter'}],['card.html','IR-MoE-6_Model_Card.pdf',{format:'Letter'}]];
  for (const [f,o,opt] of jobs) { await p.goto('file://'+dir+'/'+f,{waitUntil:'networkidle'}); await p.evaluate(()=>document.fonts.ready); await p.pdf({path:out+o,printBackground:true,...opt}); }
  await b.close();
})();

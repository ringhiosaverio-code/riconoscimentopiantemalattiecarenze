const { chromium } = require('playwright'); const fs=require('fs'), path=require('path');
const ROOT='/home/user/riconoscimentopiantemalattiecarenze';
(async()=>{
 const b=await chromium.launch(); const p=await b.newPage({viewport:{width:390,height:900}}); p.setDefaultTimeout(600000);
 const errs=[]; p.on('console',m=>{ if(m.type()==='error') errs.push('CONSOLE '+m.text()); }); p.on('pageerror',e=>errs.push('PAGEERR '+e.message));
 await p.route('http://app.local/**', r=>{ const u=new URL(r.request().url()); let f=path.join(ROOT,decodeURIComponent(u.pathname)); if(f.endsWith('/'))f+='index.html';
   if(!fs.existsSync(f)) return r.fulfill({status:404,body:''});
   const ext=path.extname(f); const ct={'.html':'text/html','.js':'application/javascript','.json':'application/json','.wasm':'application/wasm','.css':'text/css','.mjs':'application/javascript'}[ext]||'application/octet-stream';
   r.fulfill({status:200,body:fs.readFileSync(f),headers:{'content-type':ct}}); });
 await p.goto('http://app.local/index.html'); await p.waitForTimeout(3000);
 for (const f of process.argv.slice(3)) {
   const t0=Date.now();
   await p.locator('#btn-gal').click().catch(()=>{});
   await p.evaluate(()=>{ document.querySelector('#out').innerHTML=''; });
   await p.setInputFiles('#file', ROOT+'/data/'+f);
   await p.waitForSelector('#out .verdetto', {timeout:600000});
   await p.waitForFunction(()=>!document.querySelector('#riq-stato'), null, {timeout:600000}); await p.waitForTimeout(2500);
   const t=await p.textContent('#out'); const i=t.indexOf('Possibile anche');
   console.log(path.basename(f), ((Date.now()-t0)/1000).toFixed(0)+'s', '| verdetto:', (await p.textContent('#out .verdetto')).slice(0,110).replace(/\s+/g,' '));
   console.log('   dal nome:', i>=0 ? t.slice(i, i+200).replace(/\s+/g,' ') : 'nessuna segnalazione');
 }
 const card = p.locator('#out .card.warn').filter({hasText:'Possibile anche'}).first();
 if (await card.count()) { await card.scrollIntoViewIfNeeded(); await card.screenshot({path: process.argv[2]+'/dal_nome_card.png'}); }
 console.log('ERRORI:', errs.length? errs.join('\n'): 'nessuno');
 await b.close(); })().catch(e=>{console.log('ERR',e.message);process.exit(1)});

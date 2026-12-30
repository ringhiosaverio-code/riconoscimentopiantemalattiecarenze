"""«Invia al cliente» (app/condividi.js): dalle lezioni si ricavano schede (PNG), un PDF e un video (MP4) da mandare ai clienti.
Ogni scheda porta la frase che l'articolo 66 del regolamento (CE) 1107/2009 impone alla pubblicità dei prodotti fitosanitari.
Qui si provano, con node e un contesto di disegno finto, la frase su ogni scheda, il testo senza tagli, il PDF e i file registrati;
il disegno vero, il PDF e il video si provano nel browser (vedi docs/lezioni.md)."""
import base64
import io
import json
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "app"
DATI = APP / "data" / "lezioni.json"
pytestmark = pytest.mark.skipif(not DATI.exists(), reason="app/data/lezioni.json non costruito")
node = pytest.mark.skipif(shutil.which("node") is None, reason="node non disponibile")

# art. 66 del regolamento (CE) n. 1107/2009 (testo italiano; apostrofi tipografici)
FRASE = "Usare i prodotti fitosanitari con precauzione. Prima dell\u2019uso leggere sempre l\u2019etichetta e le informazioni sul prodotto."

PRE = f"""
const C=require({json.dumps(str(APP / 'condividi.js'))});
const D=JSON.parse(require('fs').readFileSync({json.dumps(str(DATI))},'utf8'));
function finto(){{
  const o={{testi:[],font:'20px x'}};
  return new Proxy(o,{{
    get(t,k){{
      if(k==='testi') return t.testi;
      if(k==='measureText') return s=>({{width:String(s).length*parseFloat((/(\\d+(?:\\.\\d+)?)px/.exec(t.font)||[0,20])[1])*0.5}});
      if(k==='fillText') return s=>{{t.testi.push(String(s));}};
      if(k==='createLinearGradient') return ()=>({{addColorStop(){{}}}});
      if(k in t) return t[k];
      return function(){{}};
    }},
    set(t,k,v){{t[k]=v;return true;}}
  }});
}}
const norm=s=>String(s).replace(/\\s+/g,' ').trim();
const testoCarta=c=>norm(c.corpo.paras.map(p=>p.ls.join(' ')).join(' '));
"""


def js(expr):
    out = subprocess.run(["node"], input=PRE + f"console.log(JSON.stringify({expr}))", capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def dati():
    return json.load(open(DATI, encoding="utf-8"))


# --------------------------------------------------------------------------- la frase di legge
def test_la_frase_di_legge_e_quella_dell_articolo_66():
    src = (APP / "condividi.js").read_text(encoding="utf-8")
    assert src.count("var FRASE_LEGGE") == 1
    if shutil.which("node"):
        assert js("C.FRASE_LEGGE") == FRASE


@node
def test_ogni_scheda_di_ogni_lezione_porta_la_frase_di_legge():
    """Immagini, pagine del PDF e fotogrammi del video sono la stessa scheda: se la frase c'è su tutte, c'è dappertutto.
    Vale anche senza e con il nome dell'agente (la riga dell'agente non può spingere via la frase)."""
    r = js("""(()=>{const out={schede:0,senza:[],agente:[]};
      for(const l of D.lezioni){ for(const video of [false,true]){
        const ctx=finto(), cards=C.schede(l,D,C.misuratore(ctx),{video,passoCopertina:1});
        for(const ag of [null,{nome:'Nome Cognome',ruolo:'Ruolo',contatto:'333 0000000'}]){
          for(const c of cards){ ctx.testi.length=0; C.disegna(ctx,c,null,ag); out.schede++;
            const t=ctx.testi.join(' ');
            if(!t.includes(%s)) out.senza.push([l.id,video,c.tipo,c.indice]);
            if(ag&&!t.includes(ag.nome)) out.agente.push([l.id,video,c.tipo,c.indice]);
          }}}}
      return out;})()""" % json.dumps(FRASE))
    assert r["schede"] > 1000
    assert r["senza"] == [], r["senza"][:5]
    assert r["agente"] == [], r["agente"][:5]


@node
def test_le_schede_non_tagliano_il_testo_delle_lezioni():
    """Nelle immagini e nel PDF c'è tutto il testo di ogni passo e di ogni elenco (se non sta in una scheda, ne servono due)."""
    r = js("""(()=>{const out={passi:0,mancano:[],liste:0,listeMancano:[],lunghe:0};
      for(const l of D.lezioni){
        const ctx=finto(), cards=C.schede(l,D,C.misuratore(ctx),{video:false,passoCopertina:1});
        l.passi.forEach((p,i)=>{ const t=norm(cards.filter(c=>c.tipo==='passo'&&c.num===i+1).map(testoCarta).join(' '));
          out.passi++; if(t!==norm(p.testo)) out.mancano.push([l.id,i+1,t.length,norm(p.testo).length]);
          if(cards.filter(c=>c.tipo==='passo'&&c.num===i+1).length>1) out.lunghe++; });
        for(const [titolo,voci] of [['In parole semplici',l.semplice],['Da ricordare',l.ricorda],['Attenzione',l.attenzione]]){
          if(!voci||!voci.length) continue; out.liste++;
          const t=norm(cards.filter(c=>c.tipo==='elenco'&&c.titolo.indexOf(titolo)===0).map(testoCarta).join(' '));
          if(t!==norm(voci.join(' '))) out.listeMancano.push([l.id,titolo]);
        }
        const cop=cards[0]; if(norm(testoCarta(cop))!==norm(l.breve)) out.mancano.push([l.id,'breve']);
      }
      return out;})()""")
    assert r["passi"] > 300 and r["liste"] > 100
    assert r["mancano"] == [], r["mancano"][:5]
    assert r["listeMancano"] == [], r["listeMancano"][:5]


@node
def test_il_video_e_un_riassunto_fedele_e_dura_il_giusto():
    """Nel video ogni passo mostra le prime frasi del testo (mai parole nuove) e la durata resta fra mezzo minuto e tre minuti."""
    r = js("""(()=>{const out={fuori:[],diverso:[],durate:[]};
      for(const l of D.lezioni){
        const ctx=finto(), cards=C.schede(l,D,C.misuratore(ctx),{video:true,passoCopertina:1});
        const tot=cards.reduce((s,c)=>s+C.durata(c),0); out.durate.push(Math.round(tot));
        if(tot<30||tot>180) out.fuori.push([l.id,Math.round(tot)]);
        l.passi.forEach((p,i)=>{ const t=cards.filter(c=>c.tipo==='passo'&&c.num===i+1).map(testoCarta).join(' ');
          if(norm(p.testo).indexOf(norm(t))!==0) out.diverso.push([l.id,i+1]); });
        if(cards.some(c=>c.tipo==='elenco'&&/Da ricordare/.test(c.titolo))) out.diverso.push([l.id,'ricorda nel video']);
      }
      return out;})()""")
    assert r["fuori"] == [], r["fuori"][:5]
    assert r["diverso"] == [], r["diverso"][:5]
    assert max(r["durate"]) <= 180 and min(r["durate"]) >= 30


@node
def test_funzioni_di_testo():
    r = js("""(()=>{
      const mis=f=>s=>String(s).length*f*0.5;
      const lungo=Array.from({length:14},(_,i)=>'Frase numero '+(i+1)+' con alcune parole in più per riempire lo spazio disponibile.').join(' ');
      const pag=C.impagina(mis,[{t:lungo}],968,328,36,30,{});
      return {fr:C.frasi('Prima frase (DMI). Seconda con n. 18109 e 0,5 L/ha. Terza.'),
        br:C.testoBreve('Uno due tre. Quattro cinque sei. Sette.',33),
        br1:C.testoBreve('Una sola frase molto molto lunga che supera il limite.',10),
        av:C.avvolgi(s=>s.length*10,'aaa bbb ccc ddd',80),
        pag:pag.length, parole:norm(pag.map(p=>p.paras.map(q=>q.ls.join(' ')).join(' ')).join(' '))===norm(lungo),
        alt:pag.every(p=>p.alt<=328)};})()""")
    assert r["fr"] == ["Prima frase (DMI).", "Seconda con n. 18109 e 0,5 L/ha.", "Terza."]
    assert r["br"] == "Uno due tre. Quattro cinque sei."
    assert r["br1"] == "Una sola frase molto molto lunga che supera il limite."
    assert r["av"] == ["aaa bbb", "ccc ddd"]
    assert r["pag"] >= 2 and r["parole"] and r["alt"]


@node
def test_un_passo_lungo_si_divide_in_schede_simili_senza_una_frase_sola_alla_fine():
    """Se un passo non sta in una scheda si divide in parti di lunghezza simile: niente ultima scheda con una frase sola."""
    r = js("""(()=>{
      const mis=f=>s=>String(s).length*f*0.5;
      const prova=n=>{
        const t=Array.from({length:n},(_,i)=>'Frase numero '+(i+1)+' con alcune parole in più per riempire lo spazio disponibile.').join(' ');
        const pag=C.impagina(mis,[{t}],968,328,36,30,{});
        const per=pag.map(p=>p.paras.map(q=>q.ls.join(' ')).join(' ').length);
        return {n:pag.length, per, parole:norm(pag.map(p=>p.paras.map(q=>q.ls.join(' ')).join(' ')).join(' '))===norm(t), alt:pag.every(p=>p.alt<=328)};};
      return [13,14,19,27,40].map(prova);})()""")
    for x in r:
        assert x["n"] >= 2 and x["parole"] and x["alt"], x
        assert min(x["per"]) >= 0.6 * max(x["per"]), x  # la parte più corta non è un avanzo


# --------------------------------------------------------------------------- il PDF
@node
def test_il_pdf_si_apre_e_ha_le_pagine_giuste():
    pypdf = pytest.importorskip("pypdf")
    PIL = pytest.importorskip("PIL.Image")
    jp = []
    for colore in ((200, 30, 30), (30, 120, 200), (40, 160, 60)):
        b = io.BytesIO()
        PIL.new("RGB", (108, 135), colore).save(b, "JPEG")
        jp.append(base64.b64encode(b.getvalue()).decode())
    b64 = js("""(()=>{const J=%s.map(x=>({dati:new Uint8Array(Buffer.from(x,'base64')),w:108,h:135}));
      return Buffer.from(C.pdfDaJpeg(J,540,675,'Prova àèìòù: titolo')).toString('base64');})()""" % json.dumps(jp))
    r = pypdf.PdfReader(io.BytesIO(base64.b64decode(b64)))
    assert len(r.pages) == 3
    assert [float(x) for x in r.pages[0].mediabox[2:]] == [540.0, 675.0]
    assert r.metadata.title == "Prova àèìòù: titolo"
    im = r.pages[1].images[0].image
    assert im.size == (108, 135) and im.getpixel((5, 5))[2] > 150   # la seconda pagina è quella blu


# --------------------------------------------------------------------------- nessuna dicitura vietata
VIETATE = re.compile(r"non\s+tossic|atossic|innocu|basso\s+rischio|rischio\s+zero|senza\s+rischi\b|rispettos\w+\s+dell|eco-?compatibil|ecologic|"
                     r"non\s+nocivo|non\s+pericolos|totalmente\s+sicur", re.I)


def test_nessuna_dicitura_vietata_dall_articolo_66_nei_testi_delle_lezioni_e_nelle_schede():
    """L'art. 66 vieta nella pubblicità informazioni che possono ingannare sui rischi per la salute o l'ambiente («non tossico», «innocuo»,
    «a basso rischio»...). I testi delle lezioni sono quelli che finiscono sulle schede dei clienti: qui non ci devono essere."""
    d = dati()
    for l in d["lezioni"]:
        testo = " ".join([l["titolo"], l["breve"]] + [p["titolo"] + " " + p["testo"] for p in l["passi"]] + l.get("semplice", []) +
                         l.get("ricorda", []) + l.get("attenzione", []))
        assert not VIETATE.search(testo), (l["id"], VIETATE.search(testo).group(0))
    assert not VIETATE.search((APP / "condividi.js").read_text(encoding="utf-8"))
    assert not VIETATE.search(d["avvertenza"])


# --------------------------------------------------------------------------- file registrati
def test_i_file_sono_registrati_nell_app_e_nella_cache():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    sw = (ROOT / "sw.js").read_text(encoding="utf-8")
    i1, i2 = html.find("app/lezioni.js?v="), html.find("app/condividi.js?v=")
    assert 0 < i1 < i2 < html.find("app/app.js?v="), "condividi.js va dopo lezioni.js e prima di app.js"
    assert "'./app/condividi.js'" in sw and "'./app/lib/mp4-muxer.js'" in sw
    v = re.search(r"app/condividi\.js\?v=(\w+)", html).group(1)
    assert f"var VERSIONE = '{v}'" in (APP / "condividi.js").read_text(encoding="utf-8"), "la versione del file e quella del muxer vanno insieme"
    assert (APP / "lib" / "mp4-muxer.js").exists() and (APP / "lib" / "LICENSE-mp4-muxer.txt").exists()
    note = (ROOT / "NOTICE").read_text(encoding="utf-8")
    assert "mp4-muxer" in note and "MIT" in note


@node
def test_la_pagina_della_lezione_ha_il_posto_per_i_comandi():
    r = subprocess.run(["node"], input=f"""const L=require({json.dumps(str(APP / 'lezioni.js'))});
      const D=JSON.parse(require('fs').readFileSync({json.dumps(str(DATI))},'utf8'));
      console.log(JSON.stringify(L.htmlLezione(D.lezioni[0],D).indexOf('id="lz-invia"')>0));""", capture_output=True, text=True, check=True).stdout
    assert json.loads(r) is True

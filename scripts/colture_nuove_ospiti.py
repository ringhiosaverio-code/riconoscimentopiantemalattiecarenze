"""Colture ospiti delle colture nuove (configs/colture_nuove.json) -> configs/ospiti_colture_nuove.yaml.

Le colture nuove non sono nel modello: nessuna foto di malattia le nomina. Perché l'app, con la coltura vista o scelta,
non scarti le malattie che le colpiscono davvero, ereditano gli ospiti per parentela con le colture del modello:
  - famiglia (cavoli e ravanello dalle crucifere, carota/sedano/prezzemolo dal finocchio, porro dall'aglio e dalla
    cipolla, zucca dalla zucchina, fagiolo dell'occhio dal fagiolo, cece/lenticchia/lupino dalle leguminose);
  - avversità su molte ortive (almeno 4 ospiti di almeno 2 famiglie erbacee: muffa grigia, sclerotinia, afidi, ragnetto,
    mosche bianche, cimici, virus del mosaico del cetriolo...) valgono per tutte le ortive e i legumi nuovi;
  - per il noce: avversità del pistacchio (come noce, frutto secco con gli stessi parassiti del legno) e quelle di
    almeno 5 famiglie di colture arboree.
  - giro BK: aromatiche e ombrellifere dal finocchio, crucifere dai cavoli, solanacee dal pomodoro e dalla patata, leguminose
    foraggere dai legumi, loglio dai cereali, amarena dal ciliegio, cotogno, nespolo e sorbo dal melo e dal pero, gelso dal fico,
    guava e mirto dalla feijoa, rovo dalle malattie del lampone, liquirizia dai legumi; palma da dattero e pino domestico non ereditano dalle regole generali: solo i danni visibili su qualunque pianta
    (cocciniglie, ragnetti; afidi sul pino), elencati in DANNI_PALMA_PINO.
Le malattie con un solo ospite proprio di un'altra famiglia (oidio del melo, ruggine del frumento...) non cambiano.

Uso: PYTHONPATH=src python scripts/colture_nuove_ospiti.py [--prova]
poi: PYTHONPATH=src python scripts/aggiorna_ospiti.py   (porta l'elenco in app/data/readers.json e nei trattamenti)
"""
import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

ERBACEE = {"allium_cepa_tropea", "allium_sativum", "asparagus_officinalis", "brassica_oleracea_italica", "capsicum_annuum",
           "cichorium_spp", "citrullus_lanatus", "cucumis_melo", "cucumis_sativus", "cucurbita_pepo", "cynara_cardunculus",
           "eruca_vesicaria", "foeniculum_vulgare", "fragaria_ananassa", "lactuca_sativa", "phaseolus_vulgaris",
           "pisum_sativum", "solanum_lycopersicum", "solanum_melongena", "solanum_tuberosum", "vicia_faba", "zea_mays",
           "triticum_aestivum", "triticum_durum", "altro:soia"}
FAMIGLIA_ALTRO = {"altro:soia": "Fabaceae"}
ARBOREE_ESCLUSE = {"musa_spp", "carica_papaya", "opuntia_ficus_indica"}  # erbacee giganti o succulente: non contano come legno
# colture del modello da cui una coltura nuova eredita gli ospiti (basta una); "2+" = ne servono almeno due
EREDITA = {
    "brassica_oleracea_botrytis": (["brassica_oleracea_italica", "eruca_vesicaria"], 1),
    "brassica_oleracea_capitata": (["brassica_oleracea_italica", "eruca_vesicaria"], 1),
    "brassica_oleracea_acephala": (["brassica_oleracea_italica", "eruca_vesicaria"], 1),
    "brassica_oleracea_gongylodes": (["brassica_oleracea_italica", "eruca_vesicaria"], 1),
    "brassica_rapa": (["brassica_oleracea_italica", "eruca_vesicaria"], 1),
    "raphanus_sativus": (["brassica_oleracea_italica", "eruca_vesicaria"], 1),
    "daucus_carota_sativus": (["foeniculum_vulgare"], 1),
    "pastinaca_sativa": (["foeniculum_vulgare"], 1),
    "hordeum_vulgare": (["triticum_aestivum", "triticum_durum"], 1),
    "avena_sativa": (["triticum_aestivum", "triticum_durum"], 1),
    "secale_cereale": (["triticum_aestivum", "triticum_durum"], 1),
    "allium_schoenoprasum": (["allium_cepa_tropea", "allium_sativum"], 1),
    "apium_graveolens": (["foeniculum_vulgare"], 1),
    "petroselinum_crispum": (["foeniculum_vulgare"], 1),
    "allium_porrum": (["allium_cepa_tropea", "allium_sativum"], 1),
    "cucurbita_maxima_moschata": (["cucurbita_pepo"], 1),
    "vigna_unguiculata": (["phaseolus_vulgaris"], 1),
    "cicer_arietinum": (["phaseolus_vulgaris", "pisum_sativum", "vicia_faba"], 2),
    "lens_culinaris": (["phaseolus_vulgaris", "pisum_sativum", "vicia_faba"], 2),
    "lupinus_albus": (["phaseolus_vulgaris", "pisum_sativum", "vicia_faba"], 2),
    "juglans_regia": (["pistacia_vera"], 1),
    # giro BJ: leguminose foraggere come le leguminose del giro BI
    "medicago_sativa": (["phaseolus_vulgaris", "pisum_sativum", "vicia_faba"], 2),
    "hedysarum_coronarium": (["phaseolus_vulgaris", "pisum_sativum", "vicia_faba"], 2),
    # giro BK: per parentela con le colture del modello
    "coriandrum_sativum": (["foeniculum_vulgare"], 1),
    "anethum_graveolens": (["foeniculum_vulgare"], 1),
    "sinapis_alba": (["brassica_oleracea_italica", "eruca_vesicaria"], 1),
    "armoracia_rusticana": (["brassica_oleracea_italica", "eruca_vesicaria"], 1),
    "nasturtium_officinale": (["brassica_oleracea_italica", "eruca_vesicaria"], 1),
    "physalis_peruviana": (["solanum_lycopersicum", "solanum_melongena", "solanum_tuberosum", "capsicum_annuum"], 2),
    "nicotiana_tabacum": (["solanum_lycopersicum", "solanum_melongena", "solanum_tuberosum", "capsicum_annuum"], 2),
    "lagenaria_siceraria": (["cucurbita_pepo"], 1),
    "trifolium_spp": (["phaseolus_vulgaris", "pisum_sativum", "vicia_faba"], 2),
    "vicia_sativa": (["phaseolus_vulgaris", "pisum_sativum", "vicia_faba"], 2),
    "onobrychis_viciifolia": (["phaseolus_vulgaris", "pisum_sativum", "vicia_faba"], 2),
    "lolium_spp": (["triticum_aestivum", "triticum_durum"], 1),
    "prunus_cerasus": (["prunus_avium"], 1),
    "cydonia_oblonga": (["malus_domestica", "pyrus_communis"], 1),
    "mespilus_germanica": (["malus_domestica", "pyrus_communis"], 1),
    "sorbus_domestica": (["malus_domestica", "pyrus_communis"], 1),
    "morus_spp": (["ficus_carica"], 1),
    "psidium_guajava": (["acca_sellowiana"], 1),
    "myrtus_communis": (["acca_sellowiana"], 1),
    "rubus_spp": (["altro:lampone"], 1),
    "glycyrrhiza_glabra": (["phaseolus_vulgaris", "pisum_sativum", "vicia_faba"], 2),
}
# classi con ospiti segnati "altro:..." perché la coltura non c'era: ora hanno la coltura vera
SOSTITUZIONI = {
    "inat:cercospora_beticola": ["beta_vulgaris", "spinacia_oleracea"],
    "inat:colletotrichum": ["cicer_arietinum", "lens_culinaris", "lupinus_albus", "vigna_unguiculata", "arachis_hypogaea"],
    "bw:colletotrichum_lindemuthianum": ["vigna_unguiculata"],
    "inat:erysiphe_pisi": ["cicer_arietinum", "lens_culinaris", "lupinus_albus", "vigna_unguiculata"],
    "inat:peronospora_viciae": ["lens_culinaris"],
    "inat:uromyces_appendiculatus": ["vigna_unguiculata"],
    "inat:uromyces_viciae_fabae": ["lens_culinaris"],
}
LEGNOSE_NUOVE = {"juglans_regia", "laurus_nobilis",  # alberi e arbusti: seguono le avversità delle colture arboree
                 "morus_spp", "arbutus_unedo", "capparis_spinosa", "cydonia_oblonga", "ziziphus_jujuba", "sambucus_nigra",
                 "myrtus_communis", "mespilus_germanica", "prunus_cerasus", "ribes_spp", "lycium_barbarum", "psidium_guajava",
                 "rubus_spp", "sorbus_domestica"}
# palma e pino non sono né ortive né latifoglie da frutto: non seguono le regole generali, solo i danni degli insetti e degli acari
SENZA_REGOLE_GENERALI = {"phoenix_dactylifera", "pinus_pinea"}
DANNI_PALMA_PINO = {"danno:cocciniglie": ["phoenix_dactylifera", "pinus_pinea"], "danno:ragnatele_acari": ["phoenix_dactylifera", "pinus_pinea"],
                    "danno:afidi": ["pinus_pinea"]}
PLACEHOLDER_SOSTITUITI = {"altro:leguminose", "altro:bietola"}


def calcola(readers: dict, nuove: list[dict]) -> dict[str, list[str]]:
    """{malattia: colture nuove da aggiungere}, partendo dagli ospiti già nel modello (senza le colture nuove)."""
    etichette = {c["label"] for c in nuove}
    famiglia = {c["label"]: c.get("family") for c in readers["plant"]["classes"]}
    famiglia.update(FAMIGLIA_ALTRO)
    cereali_nuovi = sorted(c["label"] for c in nuove if c.get("famiglia") == "Poaceae")
    ortive_nuove = sorted(c["label"] for c in nuove if c["label"] not in LEGNOSE_NUOVE | SENZA_REGOLE_GENERALI and c.get("famiglia") != "Poaceae")
    legnose_vecchie = {k for k in famiglia if k not in ERBACEE and k not in ARBOREE_ESCLUSE and not k.startswith("altro:")}
    out: dict[str, list[str]] = {}
    for c in readers["disease"]["classes"]:
        ospiti = [x for x in (c.get("crops") or []) if x not in etichette and x not in PLACEHOLDER_SOSTITUITI]
        aggiunte = set(SOSTITUZIONI.get(c["label"], []))
        if not ospiti and not aggiunte:
            continue  # classe generica: vale già per tutte le colture
        erb = [x for x in ospiti if x in ERBACEE]
        orto = [x for x in erb if famiglia.get(x) != "Poaceae"]
        if len(orto) >= 4 and len({famiglia.get(x) for x in orto}) >= 2:  # avversità su molte ortive: valgono per le ortive nuove
            aggiunte.update(ortive_nuove)
        if len(erb) > len(orto) and len(erb) >= 4 and len({famiglia.get(x) for x in erb}) >= 2:  # e se c'è anche il frumento o il mais, per i cereali nuovi
            aggiunte.update(cereali_nuovi)
        legn = [x for x in ospiti if x in legnose_vecchie]
        if len({famiglia.get(x) for x in legn}) >= 5:
            aggiunte.update(LEGNOSE_NUOVE)
        aggiunte.update(DANNI_PALMA_PINO.get(c["label"], []))
        for nuova, (donatori, quanti) in EREDITA.items():
            if sum(d in ospiti for d in donatori) >= quanti:
                aggiunte.add(nuova)
        aggiunte &= etichette
        if aggiunte:
            out[c["label"]] = sorted(aggiunte)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--prova", action="store_true", help="stampa il riepilogo senza scrivere il file")
    a = ap.parse_args()
    readers = json.load(open(ROOT / "app" / "data" / "readers.json", encoding="utf-8"))
    nuove = json.load(open(ROOT / "configs" / "colture_nuove.json", encoding="utf-8"))["colture"]
    out = calcola(readers, nuove)
    per_coltura = {c["label"]: sum(c["label"] in v for v in out.values()) for c in nuove}
    print(f"{len(out)} malattie con colture nuove tra gli ospiti")
    print("; ".join(f"{k}: {v}" for k, v in per_coltura.items()))
    if a.prova:
        return
    righe = ["# Colture ospiti per le colture nuove (configs/colture_nuove.json): generato da scripts/colture_nuove_ospiti.py,",
             "# non modificare a mano. Regole e fonti nel docstring dello script (parentela con le colture del modello,",
             "# avversità su molte ortive). Si somma a configs/ospiti_classi.yaml (src/plantcare/ospiti.py).",
             "ospiti:"]
    for k in sorted(out):
        righe.append(f"  {json.dumps(k, ensure_ascii=False)}: [{', '.join(out[k])}]")
    (ROOT / "configs" / "ospiti_colture_nuove.yaml").write_text("\n".join(righe) + "\n", encoding="utf-8")
    print("scritto configs/ospiti_colture_nuove.yaml")


if __name__ == "__main__":
    main()

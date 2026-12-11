"""Banchi di prova di olivo, vite e pomodoro: foto vere di campo, solo per misurare (mai per addestrare).

Come il banco degli agrumi (scripts/banco_agrumi.py): foto di iNaturalist con licenza CC0, CC BY o CC BY-NC, di
osservazioni con grado "ricerca" dei patogeni e degli insetti della coltura e della coltura sana. Si saltano le
osservazioni e le foto già presenti in qualunque fonte e gli autori di iNaturalist che compaiono in una fonte di
addestramento con quella coltura; al massimo 2 osservazioni per autore. CLIP (ViT-B/32, indipendente dal nostro
modello) ordina le foto (in alto foglie, frutti e rami sulla pianta con sintomi; in basso piante lontane, insetti
su fondo bianco, preparati al microscopio). Le etichette si decidono a vista, una foto alla volta: l'ospite deve
essere la coltura e il sintomo visibile (configs/banco_<coltura>.json).

Uso: python scripts/banco_colture.py olivo|vite|pomodoro
Uscita: data/external/banco_<coltura>/candidati.json e le foto in data/external/images/banco_<coltura>/.
"""
import json
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import banco_agrumi as ba  # noqa: E402
from import_cocciniglie_agrumi import gia_presenti, taxon_id  # noqa: E402
from import_inat_quiz import get  # noqa: E402

# per ogni coltura: specie della pianta sana (iNaturalist), patogeni e insetti (nome, rango, osservazioni da
# cercare, etichetta proposta), parole per riconoscere gli autori delle fonti di addestramento, frasi per CLIP
COLTURE = {
    "olivo": {
        "pianta": "Olea europaea",
        "taxa": [("Venturia oleaginea", "species", 150, "inat:venturia_oleaginea"),
                 ("Pseudomonas savastanoi", "species", 120, "inat:pseudomonas_savastanoi"),
                 ("Euphyllura olivina", "species", 120, "danno:cotonosita_psilla_olivo"),
                 ("Saissetia oleae", "species", 120, "inat:saissetia_oleae"),
                 ("Bactrocera oleae", "species", 120, "inat:bactrocera_oleae"),
                 ("Prays oleae", "species", 80, "inat:prays_oleae"),
                 ("Dasineura oleae", "species", 60, "inat:dasineura_oleae"),
                 ("Parlatoria oleae", "species", 40, "inat:parlatoria_oleae"),
                 ("Xylella fastidiosa", "species", 60, "inat:xylella_fastidiosa")],
        "parole": ("olea", "olive", "olivo", "ulivo", "olivier"),
        "positivi": ["olive tree leaves with round dark spots", "an olive branch with galls or knots",
                     "olive leaves with white cottony insects", "an olive twig with scale insects",
                     "olives on the tree damaged by fruit fly", "a close-up of green olive leaves on a branch",
                     "dried olive tree branches with brown leaves", "olive leaves with insect damage"],
    },
    "vite": {
        "pianta": "Vitis vinifera",
        "taxa": [("Plasmopara viticola", "species", 150, "grapevine_downy_mildew"),
                 ("Erysiphe necator", "species", 150, "powdery_mildew_grapevine"),
                 ("Phyllosticta ampelicida", "species", 100, "Grape___Black_rot"),
                 ("Colomerus vitis", "species", 120, "danno:erinosi_vite"),
                 ("Lobesia botrana", "species", 80, "inat:lobesia_botrana"),
                 ("Scaphoideus titanus", "species", 60, "inat:scaphoideus_titanus"),
                 ("Empoasca vitis", "species", 60, "inat:empoasca_vitis"),
                 ("Planococcus ficus", "species", 60, "inat:planococcus_ficus")],
        "parole": ("vitis", "grape", "vite", "vigna", "uva", "vine"),
        "positivi": ["grapevine leaves with yellow oily spots", "grape leaves with white powdery mildew",
                     "grape leaves with brown spots and black dots", "grape leaves with blisters and felt underneath",
                     "a grape bunch damaged by moth larvae", "a close-up of green grape leaves on the vine",
                     "a grape bunch with grey mould", "a leafhopper on a grape leaf"],
    },
    "pomodoro": {
        "pianta": "Solanum lycopersicum",
        "taxa": [("Phytophthora infestans", "species", 150, "tomato_late_blight"),
                 ("Alternaria solani", "species", 100, "tomato_early_blight"),
                 ("Alternaria linariae", "species", 60, "tomato_early_blight"),
                 ("Septoria lycopersici", "species", 100, "Tomato___Septoria_leaf_spot"),
                 ("Fulvia fulva", "species", 80, "Tomato___Leaf_Mold"),
                 ("Phthorimaea absoluta", "species", 120, "tomato_leafminer_damage"),
                 ("Helicoverpa armigera", "species", 80, "inat:helicoverpa_armigera"),
                 ("Aculops lycopersici", "species", 40, "inat:aculops_lycopersici")],
        "parole": ("lycopersic", "tomato", "pomodoro", "tomate"),
        "positivi": ["tomato leaves with brown spots and yellow halos", "tomato leaves with dark blight lesions",
                     "tomato leaves with mines made by larvae", "a tomato fruit on the plant with damage",
                     "tomato leaves with small spots with grey centres", "a close-up of green tomato leaves on the plant",
                     "tomato leaves with yellow patches and mould underneath", "a caterpillar on a tomato fruit"],
    },
}
NEGATIVI = ["a photo of a whole tree", "a photo of a field from far away", "a macro photo of a single insect",
            "an insect on a white background", "a fruit held in a hand", "a photo of a flower",
            "a microscope image", "a cut fruit on a table", "a photo of a street", "a pinned insect specimen"]


def main():
    nome = sys.argv[1]
    cfg = COLTURE[nome]
    out = ROOT / "data" / "external" / f"banco_{nome}"
    img = ROOT / "data" / "external" / "images" / f"banco_{nome}"
    out.mkdir(parents=True, exist_ok=True)
    img.mkdir(parents=True, exist_ok=True)
    ba.PAROLE_AGRUMI = cfg["parole"]
    ba.POSITIVI, ba.NEGATIVI = cfg["positivi"], NEGATIVI
    gia, autori = gia_presenti(), ba.autori_addestramento()
    print("osservazioni già presenti:", len(gia[0]), "foto:", len(gia[1]), "autori esclusi:", len(autori), flush=True)
    utenti, visti, cand = Counter(), set(), []
    t = taxon_id(cfg["pianta"], "species")
    if t:
        cand += ba.cerca({"taxon_id": t, "quality_grade": "research"}, 200, utenti, visti, gia, autori, "sana")
    print(cfg["pianta"], len(cand), flush=True)
    for nome_t, rango, n, etichetta in cfg["taxa"]:
        t = taxon_id(nome_t, rango)
        if not t:
            print("taxon non trovato", nome_t, flush=True)
            continue
        nuovi = ba.cerca({"taxon_id": t, "quality_grade": "research"}, n, utenti, visti, gia, autori, etichetta)
        cand += nuovi
        print(nome_t, len(nuovi), flush=True)

    def fetch(p):
        f = img / f"{p['photo_id']}.jpg"
        if not f.exists():
            try:
                f.write_bytes(get(p["url"], pause=0.3))
            except Exception:  # noqa: BLE001
                return None
        p["path"] = str(f.relative_to(ROOT / "data"))
        return p

    with ThreadPoolExecutor(4) as ex:
        cand = [p for p in ex.map(fetch, cand) if p]
    sc = ba.punteggi([str(ROOT / "data" / p["path"]) for p in cand])
    for p, s in zip(cand, sc):
        p["clip"] = round(s, 4)
    cand.sort(key=lambda p: -p["clip"])
    json.dump(cand, open(out / "candidati.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("candidati", len(cand), Counter(p["tipo"] for p in cand), flush=True)


if __name__ == "__main__":
    main()

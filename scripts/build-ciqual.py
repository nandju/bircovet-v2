#!/usr/bin/env python3
"""Convertit la table Ciqual (Excel .xls de l'Anses) en fichier compact pour Cliva.
Usage : python3 scripts/build-ciqual.py Table_Ciqual_2025_FR.xls   (nécessite : pip install xlrd)
Aucune valeur n'est modifiée : « - » (non mesuré), « traces » et « < x » sont gardés tels quels."""
import json, re, sys
import xlrd

# (clé, libellé, unité pour 100 g, groupe) dans l'ordre des colonnes 9 à 83 du fichier
C = [("kj","Énergie (règlement UE 1169/2011)","kJ","Énergie"),("kcal","Énergie (règlement UE 1169/2011)","kcal","Énergie"),("kjj","Énergie (facteur Jones, avec fibres)","kJ","Énergie"),("kcalj","Énergie (facteur Jones, avec fibres)","kcal","Énergie"),
("eau","Eau","g","Composants"),("protj","Protéines (facteur Jones)","g","Composants"),("prot","Protéines (N × 6,25)","g","Composants"),("gluc","Glucides","g","Composants"),("lip","Lipides","g","Composants"),
("sucres","Sucres","g","Glucides"),("fructose","Fructose","g","Glucides"),("galactose","Galactose","g","Glucides"),("glucose","Glucose","g","Glucides"),("lactose","Lactose","g","Glucides"),("maltose","Maltose","g","Glucides"),("saccharose","Saccharose","g","Glucides"),("amidon","Amidon","g","Glucides"),
("fibres","Fibres alimentaires","g","Composants"),("polyols","Polyols totaux","g","Glucides"),("cendres","Cendres","g","Composants"),("alcool","Alcool (éthanol)","g","Composants"),("acorg","Acides organiques","g","Composants"),
("ags","Acides gras saturés","g","Lipides"),("agmi","Acides gras mono-insaturés","g","Lipides"),("agpi","Acides gras polyinsaturés","g","Lipides"),("ag4","Butyrique 4:0","g","Lipides"),("ag6","Caproïque 6:0","g","Lipides"),("ag8","Caprylique 8:0","g","Lipides"),("ag10","Caprique 10:0","g","Lipides"),("ag12","Laurique 12:0","g","Lipides"),("ag14","Myristique 14:0","g","Lipides"),("ag16","Palmitique 16:0","g","Lipides"),("ag18","Stéarique 18:0","g","Lipides"),("ole","Oléique 18:1 n-9","g","Lipides"),("la","Linoléique 18:2 n-6","g","Lipides"),("ala","Alpha-linolénique 18:3 n-3","g","Lipides"),("ara","Arachidonique 20:4 n-6","g","Lipides"),("epa","EPA 20:5 n-3","g","Lipides"),("dha","DHA 22:6 n-3","g","Lipides"),("chol","Cholestérol","mg","Lipides"),
("sel","Sel (chlorure de sodium)","g","Minéraux"),("ca","Calcium","mg","Minéraux"),("cl","Chlorure","mg","Minéraux"),("cu","Cuivre","mg","Minéraux"),("fe","Fer","mg","Minéraux"),("i","Iode","µg","Minéraux"),("mg","Magnésium","mg","Minéraux"),("mn","Manganèse","mg","Minéraux"),("p","Phosphore","mg","Minéraux"),("k","Potassium","mg","Minéraux"),("se","Sélénium","µg","Minéraux"),("na","Sodium","mg","Minéraux"),("zn","Zinc","mg","Minéraux"),
("va","Vitamine A (équivalents rétinol)","µg","Vitamines"),("retinol","Rétinol","µg","Vitamines"),("carotene","Bêta-carotène","µg","Vitamines"),("vd","Vitamine D","µg","Vitamines"),("vd2","Vitamine D2","µg","Vitamines"),("vd3","Vitamine D3","µg","Vitamines"),("toco","Alpha-tocophérol","mg","Vitamines"),("ve","Vitamine E","mg","Vitamines"),("vk1","Vitamine K1","µg","Vitamines"),("vk2","Vitamine K2","µg","Vitamines"),("vc","Vitamine C","mg","Vitamines"),("b1","Vitamine B1","mg","Vitamines"),("b2","Vitamine B2","mg","Vitamines"),("b3","Vitamine B3 (niacine)","mg","Vitamines"),("b5","Vitamine B5","mg","Vitamines"),("b6","Vitamine B6","mg","Vitamines"),("b9dfe","Vitamine B9 (équivalents folates, DFE)","µg","Vitamines"),("b9","Vitamine B9 (folates totaux)","µg","Vitamines"),("folint","Folates intrinsèques","µg","Vitamines"),("folaj","Acide folique ajouté","µg","Vitamines"),("b12","Vitamine B12","µg","Vitamines")]

def main(src):
    s = xlrd.open_workbook(src).sheet_by_index(0)
    head = [re.sub(r"\s+", " ", str(h)) for h in s.row_values(0)]
    assert s.ncols == 84 and len(C) == 74, (s.ncols, len(C))
    # Contrôle : l'unité annoncée doit être celle de la colonne du fichier
    for n, (k, label, unit, _) in enumerate(C):
        assert ("(" + unit) in head[9 + n].replace("( ", "("), (k, head[9 + n])
    groups, foods = [], []
    def gid(name):
        name = name.strip()
        if not name or name == "-": name = "divers"
        if name not in groups: groups.append(name)
        return groups.index(name)
    def val(x):
        t = re.sub(r"\s+", " ", str(x)).strip().replace(",", ".")
        if t in ("", "-"): return ""
        if t.lower().startswith("trace"): return "t"
        m = re.fullmatch(r"(<\s*)?(\d+(?:\.\d+)?)", t)
        assert m, repr(x)
        num = repr(float(m[2])); num = num[:-2] if num.endswith(".0") else num
        return ("<" if m[1] else "") + num
    for r in range(1, s.nrows):
        v = s.row_values(r)
        foods.append([str(v[6]).split(".")[0], re.sub(r"\s+", " ", v[7]).strip(), gid(v[3]), gid(v[4]), v[8].strip() if v[8].strip() != "-" else "", ";".join(val(x) for x in v[9:83])])
    out = {"version": "Ciqual 2025 (Anses, novembre 2025)", "groups": groups, "cols": [list(c) for c in C], "foods": foods}
    json.dump(out, open("src/lib/ciqual/ciqual.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(len(foods), "aliments,", len(C), "constituants")

main(sys.argv[1])

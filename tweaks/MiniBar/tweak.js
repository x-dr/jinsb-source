// MiniBar : réduit la barre d'iOS en bas de l'écran (longueur et épaisseur), sans toucher aux gestes.
// Seul le dessin est réduit, par son calque : ni la taille réelle des vues ni la zone de balayage ne changent.
// Par YV5B0. Licence GPLv3.
const CLASSES = ["SBHomeGrabberView", "CSHomeAffordanceView"];      // apps et système ; écran verrouillé
const NEUTRE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
let actif = true, avertis = {}, reduites = 0;
function noter(m) { if (!avertis[m]) { avertis[m] = true; log("MiniBar : " + m); } }
const part = (cle, defaut) => Math.min(100, Math.max(15, Number(pref(cle)) || defaut)) / 100;
const nomDe = v => (String(v).match(/^<([^:;> ]+)/) || [])[1] || "?";

// Une barre : longue et fine, dans un sens ou dans l'autre
function enBarre(v) {
  const b = v.bounds(), long = Math.max(b[2], b[3]), fin = Math.min(b[2], b[3]);
  return fin >= 2 && fin <= 14 && long >= 60 && long <= 420;
}
// La pastille dessinée par iOS, à l'intérieur de la vue
function pastille(vue) {
  let etage = vue.subviews(), forme = null;
  const vus = [];
  for (let i = 0; i < 4 && etage.length; i++) {
    const suivant = [];
    for (const v of etage) {
      const nom = nomDe(v);
      vus.push(nom + " " + v.bounds().slice(2).map(Math.round).join("x"));
      if (enBarre(v)) { if (/Pill/i.test(nom)) return v; forme = forme || v; }
      suivant.push(...v.subviews());
    }
    if (forme) return forme;
    etage = suivant.slice(0, 20);
  }
  if (vue.window() && vue.bounds()[2] > 0) noter("pas de barre trouvée dans " + nomDe(vue) + " " + vue.bounds().slice(2).map(Math.round).join("x") + " : " + (vus.join(", ") || "vide"));
  return null;
}
const pareil = (a, b) => !!a && a.length === 16 && b.every((x, i) => Math.abs(x - a[i]) < 0.001);

function regler(vue, classe) {
  const p = pastille(vue);
  if (!p) return;
  const parent = p.superview(), calque = parent.layer();
  let voulu = NEUTRE;
  if (actif && (classe !== CLASSES[1] || pref("verrouille"))) {
    const t = p.bounds(), couchee = t[2] >= t[3], l = part("longueur", 50), e = part("epaisseur", 80);
    const sx = couchee ? l : e, sy = couchee ? e : l, b = parent.bounds(), c = p.center();
    // l'échelle part du milieu du parent : on décale pour que la barre garde sa place
    const dx = (1 - sx) * (c[0] - b[0] - b[2] / 2), dy = (1 - sy) * (c[1] - b[1] - b[3] / 2);
    voulu = [sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1, 0, dx, dy, 0, 1];
  }
  if (pareil(calque.sublayerTransform(), voulu)) return;
  calque.setSublayerTransform_(voulu);
  if (voulu !== NEUTRE) {
    reduites++;
    noter("barre réduite, " + nomDe(p) + " " + p.bounds().slice(2).map(x => x.toFixed(1)).join(" x ") + " dans " + nomDe(parent) + " (" + classe + ")");
  }
}
function essayer(vue, classe) { try { regler(vue, classe); } catch (e) { noter(classe + " : " + e); } }
function tout() {
  for (const classe of CLASSES) if (cls(classe)) for (const v of views(classe)) essayer(v, classe);
}
function demarrer() {
  const poses = [];
  for (const classe of CLASSES) {
    if (!cls(classe)) { noter(classe + " absente"); continue; }
    for (const s of ["layoutSubviews", "didMoveToWindow"])
      poses.push(hook(classe, s, (vue, orig) => { const r = orig(); if (actif) essayer(vue, classe); return r; }));
  }
  tout();
  log("MiniBar : crochets", poses.join(" "), "- barres réduites", reduites);
}
onPrefs(tout);
onSwitch(etat => { actif = etat; avertis = {}; tout(); });
after(2, demarrer);                                       // laisse l'injection se terminer

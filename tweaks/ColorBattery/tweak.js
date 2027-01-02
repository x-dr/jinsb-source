// ColorBattery : la batterie de la barre d'état est verte, orange ou rouge selon son niveau. Aucun réglage.
// Pendant la charge et en mode économie d'énergie, iOS garde ses propres couleurs (vert, jaune).
// Par YV5B0. Licence GPLv3.
const CLASSES = ["STUIStatusBarBatteryView", "STUIStatusBarStaticBatteryView"].filter(n => cls(n));
let actif = true, occupe = false, avertis = {}, colorees = 0;
const origines = {};                                       // la couleur d'iOS pour chaque batterie, à lui rendre ensuite
function noter(m) { if (!avertis[m]) { avertis[m] = true; log("ColorBattery : " + m); } }
const connait = (o, s) => !!o && !!o.respondsToSelector_(s);
const adresse = v => (String(v).match(/0x[0-9a-f]+/i) || [])[0] || "";
const rvb = h => cls("UIColor").call("colorWithRed:green:blue:alpha:", parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4), 16) / 255, 1);
const VERT = rvb("30D158"), ORANGE = rvb("FF9F0A"), ROUGE = rvb("FF453A"), NOTRES = [VERT, ORANGE, ROUGE];
const pareil = (a, b) => !!a && !!a.isEqual_(b);

function niveau(b) {
  let n = connait(b, "chargePercent") ? Number(b.chargePercent()) : -1;
  if (!(n >= 0 && n <= 1)) { const a = cls("UIDevice").currentDevice(); a.setBatteryMonitoringEnabled_(true); n = Number(a.batteryLevel()); }
  return n >= 0 ? Math.round(n * 100) : -1;
}
function colorer(b) {
  if (occupe) return;                                      // changer la couleur relance la mise à jour de la batterie
  occupe = true;
  try {
    const avant = b.fillColor(), notre = NOTRES.some(c => pareil(avant, c)), a = adresse(b);
    if (!actif) {
      if (notre) b.setFillColor_(origines[a] || cls("UIColor").labelColor());
      delete origines[a];
      return;
    }
    const n = niveau(b);
    if (n < 0) return;
    const c = n > 50 ? VERT : n > 20 ? ORANGE : ROUGE;
    if (!notre && avant) origines[a] = avant;
    if (!pareil(avant, c)) { b.setFillColor_(c); colorees++; }
  } catch (e) { noter("couleur : " + e); } finally { occupe = false; }
}
const ours = b => CLASSES.some(n => b.isKindOfClass_(cls(n)));
function toutes() { for (const n of CLASSES) for (const b of views(n)) colorer(b); }

function demarrer() {
  if (!CLASSES.length) { log("ColorBattery : batterie introuvable sur cette version d'iOS"); return; }
  const poses = [];
  // le style change avec le fond, clair ou sombre : iOS remet alors sa couleur
  for (const n of CLASSES) poses.push(!!hook(n, "applyStyleAttributes:", (b, orig) => { const r = orig(); colorer(b); return r; }));
  for (const s of ["setChargePercent:", "setChargingState:", "didMoveToWindow"])
    poses.push(!!hook("_UIBatteryView", s, (b, orig) => { const r = orig(); if (ours(b)) colorer(b); return r; }));
  toutes();
  every(10, () => { if (actif) toutes(); });
  log("ColorBattery : crochets", poses.join(" "), "- batteries colorées", colorees);
}
onSwitch(etat => { actif = etat; avertis = {}; toutes(); });
after(2, demarrer);                                       // laisse l'injection se terminer

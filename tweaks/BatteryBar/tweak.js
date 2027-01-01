// BatteryBar : une barre toujours visible en bas de l'écran, qui se remplit selon la batterie.
// Elle a sa propre petite fenêtre, au-dessus de tout et transparente aux touchers : les gestes d'iOS ne changent pas.
// Son fond est opaque et recouvre la barre d'iOS, sans la modifier. Licence GPLv3.
const ETIQUETTE = 730500, CENTRE = 10.7, HAUT = 13.8;                // assez haut pour recouvrir la barre d'iOS, assez bas pour passer sous le dock
let actif = true, fenetre = null, cadre = null, plein = null, texte = null, contour = null, sens = 0, dernier = "", anime = false, avertis = {};
function noter(m) { if (!avertis[m]) { avertis[m] = true; log(m); } }
const connait = (o, s) => !!o && !!o.respondsToSelector_(s);
const app = () => cls("UIApplication").sharedApplication();
const entre = (v, min, max, defaut) => Math.min(max, Math.max(min, Number(v) || defaut));
const couleur = h => cls("UIColor").call("colorWithRed:green:blue:alpha:", ...[0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255), 1);

function batterie() {
  const d = cls("UIDevice").currentDevice();
  if (!d.isBatteryMonitoringEnabled()) d.setBatteryMonitoringEnabled_(true);
  const n = Number(d.batteryLevel()), etat = Number(d.batteryState());      // 2 : en charge, 3 : pleine
  return { niveau: n < 0 ? 0 : Math.min(1, n), charge: etat === 2 || etat === 3 };
}
function teinte(b) {
  const fixe = String(pref("couleur") || "").replace("#", "").trim();
  if (/^[0-9a-f]{6}$/i.test(fixe)) return fixe;
  if (b.charge) return "30D158";
  if (cls("NSProcessInfo").processInfo().isLowPowerModeEnabled()) return "FFD60A";
  const n = Math.round(b.niveau * 100);
  return n > 50 ? "30D158" : n > 20 ? "FF9F0A" : "FF453A";
}
function taille() {
  const e = entre(pref("epaisseur"), 3, 16, 5);
  return [entre(pref("longueur"), 156, 320, 160), pref("chiffre") ? Math.max(13, e) : e];
}
function orientation() {
  const a = app(), o = connait(a, "activeInterfaceOrientation") ? Number(a.activeInterfaceOrientation()) : 1;
  return o >= 1 && o <= 4 ? o : 1;
}
function scene() {
  const a = app();
  if (connait(a, "windowSceneManager")) {
    const g = a.windowSceneManager(), s = connait(g, "activeDisplayWindowScene") ? g.activeDisplayWindowScene() : null;
    if (s) return s;
  }
  const f = a.keyWindow() || (a.windows() || [])[0];
  return f ? f.windowScene() : null;
}

// ---- construction ----
function construire() {
  if (fenetre) return true;
  const s = scene();
  if (!s) { noter("pas encore d'écran où poser la barre"); return false; }
  for (const f of views("UIWindow")) if (f.tag() === ETIQUETTE) f.setHidden_(true);      // celle d'une injection précédente
  const f = cls("UIWindow").alloc().initWithWindowScene_(s);
  f.setTag_(ETIQUETTE);
  f.setWindowLevel_(10000);
  f.setUserInteractionEnabled_(false);
  for (const m of ["_setWindowIgnoresHitTest:", "setWindowIgnoresHitTest:", "_setSecure:"]) if (connait(f, m)) f.call(m, true);   // _setSecure: : aussi sur l'écran verrouillé
  f.setBackgroundColor_(cls("UIColor").clearColor());
  f.setOpaque_(false);
  cadre = cls("UIView").alloc().init();
  cadre.setClipsToBounds_(true);
  cadre.layer().setBorderWidth_(0.5);
  f.addSubview_(cadre);
  plein = cls("UIView").alloc().init();
  cadre.addSubview_(plein);
  texte = cls("UILabel").alloc().init();
  texte.setTextAlignment_(1);
  cadre.addSubview_(texte);
  whenGone(f, "setHidden:", 1);
  fenetre = f;
  return true;
}
// Une fenêtre créée ici ne tourne pas avec l'interface : on la place sur le bon bord, et on tourne son contenu.
function placer() {
  const [l, e] = taille(), W = Math.min(device.width, device.height), H = Math.max(device.width, device.height), cote = sens >= 3;
  const bas = Math.max(Math.min(CENTRE, HAUT - e / 2), e / 2 + 0.8);      // du bord de l'écran au milieu de la barre
  const [x, y] = { 1: [W / 2, H - bas], 2: [W / 2, bas], 3: [bas, H / 2], 4: [W - bas, H / 2] }[sens];
  const [a, b] = cote ? [e, l] : [l, e], angle = [0, 0, Math.PI, Math.PI / 2, -Math.PI / 2][sens], c = Math.cos(angle), s = Math.sin(angle);
  fenetre.setFrame_([x - a / 2, y - b / 2, a, b]);
  cadre.setTransform_([1, 0, 0, 1, 0, 0]);
  cadre.setBounds_([0, 0, l, e]);
  cadre.setCenter_([a / 2, b / 2]);
  cadre.setTransform_([c, s, -s, c, 0, 0]);
  cadre.layer().setCornerRadius_(e / 2);
  texte.setFrame_([0, 0, l, e]);
  texte.setFont_(cls("UIFont").call("systemFontOfSize:weight:", Math.min(11, e * 0.75), 0.4));
}
function battre(oui) {
  if (oui === anime) return;
  anime = oui;
  const calque = plein.layer();
  if (!oui) { calque.removeAnimationForKey_("yv5b0.charge"); return; }
  const a = cls("CABasicAnimation").animationWithKeyPath_("opacity");
  a.setFromValue_(1);
  a.setToValue_(0.45);
  a.setDuration_(1.2);
  a.setAutoreverses_(true);
  a.setRepeatCount_(1e9);
  a.setRemovedOnCompletion_(false);
  calque.addAnimation_forKey_(a, "yv5b0.charge");
}

// ---- mise à jour ----
function remplir(tout) {
  const b = batterie(), t = teinte(b), n = Math.round(b.niveau * 100), cle = [n, t, b.charge].join("|");
  if (!tout && cle === dernier) return;
  const glisse = dernier && !tout, [l, e] = taille(), V = cls("UIView");
  dernier = cle;
  if (glisse) { V.beginAnimations_context_(null, null); V.setAnimationDuration_(0.5); }
  plein.setFrame_([0, 0, n ? Math.max(e / 2, l * b.niveau) : 0, e]);
  plein.setBackgroundColor_(couleur(t));
  if (glisse) V.commitAnimations();
  texte.setHidden_(!pref("chiffre"));
  texte.setText_(n + " %");
  battre(b.charge && n < 100 && !!pref("anime"));
}
function habiller() {
  const fond = { "Gris clair": "AEAEB2", "Light gray": "AEAEB2", "Noir": "000000", "Black": "000000", "Blanc": "FFFFFF", "White": "FFFFFF" }[pref("fond")] || "3A3A3C", clair = fond === "AEAEB2" || fond === "FFFFFF";
  cadre.setBackgroundColor_(couleur(fond));
  contour = cls("UIColor").call("colorWithWhite:alpha:", clair ? 0 : 1, 0.3);      // gardée : son CGColor ne vit pas plus longtemps qu'elle
  cadre.layer().setBorderColor_(contour.CGColor());
  texte.setTextColor_(cls("UIColor")[clair ? "blackColor" : "whiteColor"]());
}
function afficher() {
  if (!actif) return;
  try {
    if (!construire()) { after(3, afficher); return; }
    sens = orientation();
    placer(); habiller(); remplir(true);
    fenetre.setHidden_(false);
  } catch (e) { noter("barre : " + e); }
}
let tour = 0;
every(2, () => {
  if (!actif || !fenetre) return;
  try {
    const o = orientation();
    if (o !== sens) { sens = o; placer(); }
    if (++tour % 5 === 0) remplir(false);                // la batterie, toutes les 10 secondes
    if (tour % 15 === 0 && fenetre.isHidden()) fenetre.setHidden_(false);
  } catch (e) { noter("suivi : " + e); }
});
onPrefs(afficher);
onSwitch(etat => {
  actif = etat; avertis = {};
  if (etat) afficher(); else if (fenetre) { battre(false); fenetre.setHidden_(true); }
});
after(2, () => { afficher(); log("BatteryBar : " + (fenetre ? "affichée" : "en attente") + ", batterie " + dernier); });

// CloseMultitâche : un bouton dans le sélecteur d'apps, qui ferme toutes les apps d'un coup.
// Le bouton a sa propre petite fenêtre, montrée seulement quand le sélecteur est ouvert. Licence GPLv3.
const ETIQUETTE = 730600, CARTE = "SBFluidSwitcherItemContainer";
let actif = true, fenetre = null, bouton = null, visible = false, vus = 0, occupe = false, cartes = [], avertis = {};
function noter(m) { if (!avertis[m]) { avertis[m] = true; log("CloseMultitâche : " + m); } }
const connait = (o, s) => !!o && !!o.respondsToSelector_(s);
const app = () => cls("UIApplication").sharedApplication();
const simple = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();      // « WhatsApp » commence par un caractère invisible
const W = Math.min(device.width, device.height), H = Math.max(device.width, device.height);

// ======== le sélecteur d'apps d'iOS ========
let chef = null;
function selecteur() {
  if (chef) return chef;
  for (const nom of ["SBMainSwitcherControllerCoordinator", "SBMainSwitcherViewController"]) {
    const c = cls(nom);
    if (!c) continue;
    // « IfExists » d'abord : l'autre peut lancer une longue préparation
    for (const s of ["sharedInstanceIfExists", "sharedInstance"]) if (connait(c, s)) { chef = c.call(s); if (chef) return chef; break; }
  }
  return null;
}
// Ce que dit iOS : true, false, ou null s'il ne répond pas à cette question
function annonce() {
  const s = selecteur();
  for (const q of ["isAnySwitcherVisible", "isMainSwitcherVisible", "isSwitcherVisible"]) if (connait(s, q)) return !!s.call(q);
  return null;
}
// Ce que montrent les cartes : une app ouverte remplit l'écran, une carte du sélecteur est plus petite
function page(carte) {
  let etage = [carte];
  for (let i = 0; i < 3; i++) {
    const suite = [];
    for (const v of etage) for (const e of v.subviews()) { if (/PageView/.test(String(e))) return e; suite.push(e); }
    etage = suite.slice(0, 12);
  }
  return carte;
}
function regard() {
  cartes = cartes.filter(c => !!c.vue.window());
  if (!cartes.length) return null;
  for (const c of cartes.slice(-5)) {
    if (!c.page) c.page = page(c.vue);
    const b = c.page.bounds(), r = c.page.convertRect_toView_(b, null), large = Math.min(r[2], r[3]), part = large / W;
    if (!(part > 0.25 && part < 0.96)) continue;
    if (r[0] + r[2] < 20 || r[0] > H || r[1] + r[3] < 20 || r[1] > H) continue;
    let v = c.vue, montre = true;
    for (let i = 0; v && i < 12 && montre; i++, v = v.superview()) if (v.isHidden() || v.alpha() < 0.05) montre = false;
    if (montre) return true;
  }
  return false;
}
function ouvert() {
  const a = annonce();
  if (a === false) return false;
  const r = regard();
  if (a && r === false) noter("iOS dit ouvert, les cartes disent non");
  return a === null ? r === true : r !== false;
}

// ======== fermer ========
function nomDe(id) {
  const c = cls("SBApplicationController");
  const a = connait(c, "sharedInstance") ? c.sharedInstance().applicationWithBundleIdentifier_(id) : null;
  return a && connait(a, "displayName") ? String(a.displayName() || "") : "";
}
function enLecture() {
  const c = cls("SBMediaController");
  if (!connait(c, "sharedInstance")) return "";
  const m = c.sharedInstance(), a = connait(m, "nowPlayingApplication") ? m.nowPlayingApplication() : null;
  return a ? String(a.bundleIdentifier()) : "";
}
function identifiants() {
  const s = selecteur(), ids = [];
  const piles = connait(s, "recentAppLayouts") ? s.recentAppLayouts() : cartes.filter(c => connait(c.vue, "appLayout")).map(c => c.vue.appLayout());
  for (const pile of piles || []) {
    if (!connait(pile, "allItems")) continue;
    for (const e of pile.allItems() || []) {
      const id = connait(e, "bundleIdentifier") ? String(e.bundleIdentifier() || "") : "";
      if (id && !ids.includes(id)) ids.push(id);
    }
  }
  return ids;
}
function vibrer(type) {
  const g = cls("UINotificationFeedbackGenerator");
  if (g) g.alloc().init().notificationOccurred_(type);        // 0 : réussi, 1 : attention
}
function toutFermer() {
  const s = selecteur();
  if (!connait(s, "_deleteAppLayoutsMatchingBundleIdentifier:")) { noter("cette version d'iOS ne permet pas de fermer les apps ainsi"); vibrer(1); return; }
  const musique = enLecture();                            // toujours gardée, comme jinsb et Cyanide
  const exceptions = String(pref("garder") || "").split(/[,;،、，\n]/).map(simple).filter(Boolean), fermees = [];
  const file = identifiants().filter(id => {
    if (id === musique) return false;
    const nom = simple(nomDe(id));
    // le nom sous l'icône, l'identifiant, ou un morceau entier de l'identifiant (net.whatsapp.WhatsApp)
    const garder = /jinsb|cyanide/i.test(nom + " " + id) || [nom, simple(id), ...id.split(".").slice(1).map(simple)].some(x => x && exceptions.includes(x));
    if (!garder) fermees.push((nom || "?") + " (" + id + ")");
    return !garder;
  });
  log("CloseMultitâche : " + file.length + " app(s) à fermer" + (exceptions.length ? ", exceptions : " + exceptions.join(", ") : "") + (fermees.length ? " ; ferme " + fermees.join(", ") : ""));
  vibrer(file.length ? 0 : 1);
  if (!file.length) return;
  occupe = true;
  const suite = () => {                                        // l'une après l'autre, pour voir partir les cartes
    const id = file.shift();
    if (!id) { occupe = false; return; }
    s.call("_deleteAppLayoutsMatchingBundleIdentifier:", id);
    after(0.06, suite);
  };
  suite();
}
function toucher() {
  if (!actif || !visible || occupe) return;
  toutFermer();
}

// ======== le bouton ========
function scene() {
  const a = app();
  if (connait(a, "windowSceneManager")) {
    const g = a.windowSceneManager(), s = connait(g, "activeDisplayWindowScene") ? g.activeDisplayWindowScene() : null;
    if (s) return s;
  }
  const f = a.keyWindow() || (a.windows() || [])[0];
  return f ? f.windowScene() : null;
}
const ROND = 58;                                             // comme la lampe et l'appareil photo de l'écran verrouillé
function habiller() {
  if (!bouton) return;
  const C = cls("UIButtonConfiguration"), U = cls("UIColor"), rouge = /rouge|red/i.test(pref("style"));
  const sorte = (rouge ? ["prominentGlassButtonConfiguration"] : ["glassButtonConfiguration"]).concat("grayButtonConfiguration").find(s => connait(C, s));
  const c = C.call(sorte);
  c.setImage_(cls("UIImage").systemImageNamed_("trash.fill"));
  c.setPreferredSymbolConfigurationForImage_(cls("UIImageSymbolConfiguration").call("configurationWithPointSize:weight:", 23, 5));
  c.setContentInsets_([0, 0, 0, 0]);
  c.setCornerStyle_(4);
  c.setBaseForegroundColor_(U.whiteColor());
  if (rouge) c.setBaseBackgroundColor_(U.systemRedColor());
  bouton.setConfiguration_(c);
  const langue = String((cls("NSLocale").preferredLanguages() || [])[0] || "");
  bouton.setAccessibilityLabel_(/^fr/.test(langue) ? "Tout fermer" : "Close All");      // pour VoiceOver
}
function construire() {
  if (fenetre) return true;
  const s = scene();
  if (!s) return false;
  for (const f of views("UIWindow")) if (f.tag() === ETIQUETTE) f.setHidden_(true);
  const f = cls("UIWindow").alloc().initWithWindowScene_(s);
  f.setTag_(ETIQUETTE);
  f.setWindowLevel_(9000);
  f.setBackgroundColor_(cls("UIColor").clearColor());
  f.setOpaque_(false);
  f.setOverrideUserInterfaceStyle_(2);
  bouton = cls("UIButton").buttonWithType_(0);
  bouton.setTag_(ETIQUETTE);
  // L'action ne fait rien d'elle-même : c'est son passage que le crochet plus bas remarque.
  bouton.addTarget_action_forControlEvents_(bouton, "setNeedsLayout", 64);
  f.addSubview_(bouton);
  whenGone(f, "setHidden:", 1);
  fenetre = f;
  habiller();
  return true;
}
function orientation() {
  const a = app(), o = connait(a, "activeInterfaceOrientation") ? Number(a.activeInterfaceOrientation()) : 1;
  return o >= 1 && o <= 4 ? o : 1;
}
// Dans le sens de l'interface ; à gauche et à droite, aux places de la lampe et de l'appareil photo
function placer() {
  const o = orientation(), cote = o >= 3, ou = String(pref("position")), haut = /haut|^top/i.test(ou);
  const loin = (cote ? W : H) / 2 - (haut ? (cote ? 36 : 78) : (cote ? 44 : 87)), dy = haut ? -loin : loin;
  const bord = (cote ? H : W) / 2 - 83, dx = /gauche|left/.test(ou) ? -bord : /droite|right/.test(ou) ? bord : 0;
  const angle = [0, 0, Math.PI, Math.PI / 2, -Math.PI / 2][o], c = Math.cos(angle), s = Math.sin(angle);
  fenetre.setFrame_([W / 2 + dx * c - dy * s - ROND / 2, H / 2 + dx * s + dy * c - ROND / 2, ROND, ROND]);
  bouton.setTransform_([1, 0, 0, 1, 0, 0]);
  bouton.setBounds_([0, 0, ROND, ROND]);
  bouton.setCenter_([ROND / 2, ROND / 2]);
  bouton.setTransform_([c, s, -s, c, 0, 0]);
}
function fondu(vers) {
  const V = cls("UIView");
  V.beginAnimations_context_(null, null);
  V.setAnimationDuration_(0.22);
  fenetre.setAlpha_(vers);
  V.commitAnimations();
}
function montrer(oui) {
  if (oui === visible) return;
  if (oui) {
    if (!construire()) { noter("pas encore d'écran où poser le bouton"); return; }
    visible = true;
    habiller(); placer();
    fenetre.setAlpha_(0);
    fenetre.setHidden_(false);
    fondu(1);
    noter("sélecteur ouvert, bouton affiché");
  } else {
    visible = false;
    fondu(0);
    after(0.25, () => { if (!visible) fenetre.setHidden_(true); });
  }
}

// ======== surveillance ========
function verifier() {
  if (!actif) return;
  try {
    const o = ouvert();
    vus = o ? vus + 1 : 0;
    if (!o) montrer(false); else if (vus >= 2) montrer(true);          // deux fois de suite : pas pendant un simple retour à l'accueil
  } catch (e) { noter("surveillance : " + e); }
}
let regle = false;
function demarrer() {
  if (regle) return;
  regle = true;
  const retenir = vue => { if (!cartes.some(c => c.vue.isEqual_(vue))) cartes.push({ vue, page: null }); if (cartes.length > 40) cartes.shift(); };
  for (const v of views(CARTE)) retenir(v);
  const a = hook(CARTE, "didMoveToWindow", (vue, orig) => { orig(); after(0, () => { try { if (vue.window()) retenir(vue); } catch (e) { noter("carte : " + e); } }); });
  const b = hook("UIControl", "sendAction:to:forEvent:", (c, orig, action, cible, evenement) => {
    if (c.tag() === ETIQUETTE) after(0, () => { try { toucher(); } catch (e) { occupe = false; noter("fermeture : " + e); } });
    return orig();
  });
  const s = selecteur();
  log("CloseMultitâche : crochets", a, b, "- sélecteur", s ? String(s).slice(0, 48) : "introuvable", "- visible :", annonce(), "- liste :", connait(s, "recentAppLayouts"), "- fermeture :", connait(s, "_deleteAppLayoutsMatchingBundleIdentifier:"));
  every(0.35, verifier);
}
onPrefs(() => { if (fenetre) { habiller(); placer(); } });
onSwitch(etat => { actif = etat; avertis = {}; if (!etat && visible) montrer(false); });
after(3, demarrer);

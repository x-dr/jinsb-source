// iPad Dock : le dock de l'iPad, avec les apps récentes, sur iPhone.
// Adapté pour jinsb par YV5B0 (janvier 2027) depuis « iPad Dock » de Cyanide-terminus (kolbicz),
// https://github.com/kolbicz/Cyanide-terminus, lui-même porté de hxhlb/cyanide (Banana).
// Licence GNU AGPL v3, comme l'original : voir LICENSE dans ce dossier.
let actif = true, pose = null, garde = null, avertis = {};
const portes = [];                                                   // tours « toujours oui », à refermer
const connait = (o, s) => !!o && !!o.respondsToSelector_(s);
const lire = (o, s) => connait(o, s) ? o.call(s) : null;
function noter(m) { if (!avertis[m]) { avertis[m] = true; log("iPad Dock : " + m); } }

function endroit() {
  const app = cls("UIApplication").sharedApplication(), G = lire(app, "windowSceneManager");
  const scene = lire(G, "embeddedDisplayWindowScene") || lire(G, "activeDisplayWindowScene");
  const contexte = lire(lire(scene, "delegate"), "_sbWindowSceneContext");
  const icones = cls("SBIconController").sharedInstance(), gestion = lire(icones, "iconManager");
  const liste = lire(lire(gestion, "rootFolderController"), "dockListView") || lire(gestion, "dockListView") || lire(icones, "dockListView");
  return { app, scene, contexte, icones, origine: lire(liste, "superview") };
}
const vueDe = c => lire(c, "floatingDockViewController") || lire(c, "viewController");
function utilisable(c) { return !!c && !!c.isKindOfClass_(cls("SBFloatingDockController")) && !!vueDe(c); }
// Un dock d'iPad déjà créé dans ce SpringBoard : en refaire un deuxième serait une erreur
function dejaLa(e) {
  if (utilisable(garde)) return garde;
  const c = lire(e.contexte, "floatingDockController");
  if (utilisable(c)) return c;
  const F = cls("SBFloatingDockWindow");
  for (const f of F ? e.app.windows() || [] : []) if (f.isKindOfClass_(F)) {
    const d = lire(lire(f, "rootViewController"), "delegate");
    if (utilisable(d)) return d;
    throw "un dock d'iPad existe déjà mais n'est pas réutilisable : faites un respring";
  }
  return null;
}
function ouvrirPortes() {
  const C = cls("SBFloatingDockController");
  if (portes.length) return;
  for (const s of ["isFloatingDockSupported", "isFloatingDockUtilitiesSupported"]) if (connait(C, s)) {
    const tour = always("+SBFloatingDockController", s, 1);
    if (typeof tour === "function") portes.push(tour);
  }
  if (!C.isFloatingDockSupported()) throw "iOS refuse le dock d'iPad";
}
function fermerPortes() { for (const t of portes.splice(0)) t(false); }

function creer(e) {
  const accueil = lire(e.scene, "homeScreenController"), S = "createFloatingDockControllerForWindowScene:";
  for (const o of [e.icones, accueil]) if (connait(o, S)) return o.call(S, e.scene);
  // iOS 27 : la méthode d'iOS vérifie que l'appareil est un iPad. On fait donc ses étapes nous-mêmes.
  const C = cls("SBFloatingDockController"), I = "initWithWindowScene:homeScreenContextProvider:applicationController:", R = "_configureFloatingDockController:forWindowScene:";
  const apps = cls("SBApplicationController") ? cls("SBApplicationController").sharedInstance() : null;
  if (!apps || !connait(accueil, R) || !C.instancesRespondToSelector_(I)) throw "pas de moyen connu de créer le dock sur cette version d'iOS";
  const c = C.alloc().call(I, e.scene, accueil, apps);
  if (!c) throw "iOS n'a pas créé le dock";
  accueil.call(R, c, e.scene);
  if (connait(accueil, "updateHomeScreenTraitOverridesForWindowScene:")) accueil.updateHomeScreenTraitOverridesForWindowScene_(e.scene);
  return c;
}
// Les apps récentes sont affichées ; le bouton Bibliothèque d'apps est coupé, car il ne fonctionne pas bien sur iPhone
function reglages(c) {
  const v = vueDe(c);
  const d = lire(lire(lire(v, "suggestionsViewController"), "suggestionsModel") || lire(v, "suggestionsModel"), "floatingDockDefaults");
  if (!d) noter("réglages du dock introuvables");
  return d;
}
function regler(c) {
  const d = reglages(c);
  if (!d) return;
  for (const [nom, mettre, voulu] of [["recentsEnabled", "setRecentsEnabled:", true], ["appLibraryEnabled", "setAppLibraryEnabled:", false]]) {
    if (!connait(d, nom) || !connait(d, mettre)) { noter(nom + " absent"); continue; }
    const avant = !!d.call(nom);
    if (!(nom in pose.avant)) pose.avant[nom] = avant;
    if (avant !== voulu) d.call(mettre, voulu);
  }
}
function ranger(c) {
  const v = vueDe(c);
  if (connait(v, "_resizeDockForChangedNumberOfIconsAnimated:")) v.call("_resizeDockForChangedNumberOfIconsAnimated:", false);
  if (connait(v, "layoutUserControlledIconListsWithAnimationType:forceRelayout:")) v.call("layoutUserControlledIconListsWithAnimationType:forceRelayout:", 0, true);
  const vue = lire(v, "view");
  if (vue) { vue.setNeedsLayout(); vue.layoutIfNeeded(); }
}

// ======== le sélecteur d'apps (repris de CloseMultitâche) ========
const CARTE = "SBFluidSwitcherItemContainer", LARGE = Math.min(device.width, device.height), HAUT = Math.max(device.width, device.height);
let cartes = [], vus = 0;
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
function pageDe(carte) {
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
    if (!c.page) c.page = pageDe(c.vue);
    const b = c.page.bounds(), r = c.page.convertRect_toView_(b, null), large = Math.min(r[2], r[3]), part = large / LARGE;
    if (!(part > 0.25 && part < 0.96)) continue;
    if (r[0] + r[2] < 20 || r[0] > HAUT || r[1] + r[3] < 20 || r[1] > HAUT) continue;
    let v = c.vue, montre = true;
    for (let i = 0; v && i < 12 && montre; i++, v = v.superview()) if (v.isHidden() || v.alpha() < 0.05) montre = false;
    if (montre) return true;
  }
  return false;
}
// Le mode d'iOS, quand il le donne : 1 accueil, 2 sélecteur, 3 app
function mode() {
  const c = lire(pose.e.scene, "switcherController"), e = lire(c, "layoutState");
  for (const o of [e, c]) if (connait(o, "unlockedEnvironmentMode")) return Number(o.call("unlockedEnvironmentMode"));
  return null;
}
let etatVu = "", etats = 0;
function ouvert() {
  const a = annonce(), m = mode(), r = regard();
  const etat = "iOS " + a + ", mode " + m + ", cartes " + cartes.length + " " + r;
  if (etat !== etatVu && etats < 24) { etatVu = etat; etats++; log("iPad Dock : état : " + etat); }      // pour comprendre à distance
  if (a === false) return false;                           // vérifié sur iPhone 14 Plus, iOS 27.0
  return a === null ? r === true : r !== false;
}
function retenir(vue) { if (!cartes.some(c => c.vue.isEqual_(vue))) cartes.push({ vue, page: null }); if (cartes.length > 40) cartes.shift(); }
function guetterCartes() {
  for (const v of views(CARTE)) retenir(v);
  if (!hook(CARTE, "didMoveToWindow", (vue, orig) => { const x = orig(); after(0, () => { try { if (actif && vue.window()) retenir(vue); } catch (e) { noter("carte : " + e); } }); return x; })) noter("cartes du sélecteur introuvables");
}

// ======== hauteur, et page Bibliothèque d'apps ========
// À l'accueil le dock est un peu relevé, pour laisser la place de la barre du bas. Il s'efface sur la page Bibliothèque et dans le sélecteur d'apps.
// Quand une app est ouverte, iOS le place et le cache lui-même : on ne change rien.
const HAUSSE = 14, W = Math.min(device.width, device.height);
let page = null, tour = 0, hausse = 0, dedans = false;
const decale = y => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, y, 0, 1];
function appOuverte() {
  const a = cls("UIApplication").sharedApplication();
  const s = ["sb_frontmostApplication", "_accessibilityFrontMostApplication"].find(x => connait(a, x)), app = s ? a.call(s) : null;
  return !!app && String(app.bundleIdentifier()) !== "com.apple.springboard";
}
// La vue de la page Bibliothèque : celle, large comme l'écran, qui contient ses groupes
function trouverPage() {
  const F = cls("SBFloatingDockWindow");
  for (const l of views("SBIconListView")) {
    if (!/^SBIconLocationAppLibrary/.test(String(l.iconLocation() || ""))) continue;
    const f = l.window();
    if (!f || (F && f.isKindOfClass_(F))) continue;
    for (let v = l, i = 0; v && i < 16; v = v.superview(), i++) if (v.bounds()[2] >= W * 0.9) return v;
  }
  return null;
}
// Part visible de la page : 0 à l'accueil, 1 quand elle est affichée en entier
function part() {
  if (page && !page.window()) page = null;
  if (!page && tour % 6 === 0) page = trouverPage();
  if (!page) return 0;
  noter("page Bibliothèque repérée : " + String(page).slice(1, 48));
  for (let v = page, i = 0; v && i < 16; v = v.superview(), i++) if (v.isHidden() || v.alpha() < 0.05) return 0;
  const b = page.bounds(), c = page.call("convertRect:toView:", b, null);
  return Math.max(0, Math.min(1, 1 - Math.abs(c[0] + c[2] / 2 - W / 2) / W));
}
// Le conteneur du dock : c'est lui qu'on relève et qu'on efface. iOS peut le remettre comme avant : on vérifie à chaque passage.
function mettre(y, a, duree) {
  const vue = lire(vueDe(pose.controleur), "view"), boite = vue ? vue.superview() : null;
  if (!boite) { noter("vue du dock introuvable"); return; }
  const calque = boite.layer(), t = calque.sublayerTransform();
  if (Math.abs(boite.alpha() - a) < 0.02 && t && Math.abs(t[13] + y) < 0.5) return;
  const V = cls("UIView");
  hausse = y;
  V.beginAnimations_context_(null, null);
  V.setAnimationDuration_(duree);
  calque.setSublayerTransform_(decale(-y));
  boite.setAlpha_(a);
  V.commitAnimations();
}
function suivre() {
  tour++;
  if (!pose || !pose.controleur || !actif || (dedans && !vus && tour % 2)) return;
  try {
    vus = ouvert() ? vus + 1 : 0;
    if (vus >= 3) { noter("sélecteur d'apps ouvert, dock caché"); mettre(hausse, 0, 0.15); return; }      // pas pendant un simple retour à l'accueil
    dedans = appOuverte();
    if (dedans) { mettre(0, 1, 0.2); return; }
    const p = part();
    if (p > 0.9) noter("page Bibliothèque affichée, dock caché");
    mettre(HAUSSE, p > 0.9 ? 0 : p < 0.1 ? 1 : Math.max(0, 1 - p * 1.4), 0.15);
  } catch (x) { page = null; noter("suivi : " + x); }
}

// ======== poser et retirer ========
function poser() {
  if (pose || !actif) return;
  if (typeof newClass !== "function") { log("iPad Dock : activez « Stay without jinsb » dans les réglages de jinsb, rien n'a été changé"); return; }
  if (Number(cls("UIDevice").currentDevice().userInterfaceIdiom()) === 1) { log("iPad Dock : cet iPad a déjà ce dock"); return; }
  const e = endroit();
  for (const [nom, o] of [["scène", e.scene], ["contexte", e.contexte], ["dock d'origine", e.origine]]) if (!o) throw nom + " introuvable, rien n'a été changé";
  if (!cls("SBFloatingDockController") || !connait(e.contexte, "setFloatingDockController:")) throw "cette version d'iOS n'a pas ce dock, rien n'a été changé";
  pose = { e, controleur: null, avant: {} };
  try {
    ouvrirPortes();
    const trouve = dejaLa(e), c = trouve || creer(e);
    if (!utilisable(c)) throw "le dock créé n'est pas utilisable";
    garde = pose.controleur = c;
    regler(c);
    e.contexte.setFloatingDockController_(c);
    const v = vueDe(c);
    for (const s of ["setLibraryPodIconVisible:", "setLibraryPodIconEnabled:"]) if (connait(v, s)) v.call(s, false);
    e.origine.setHidden_(true);
    e.origine.setNeedsLayout();
    ranger(c);
    log("iPad Dock : en place,", trouve ? "dock réutilisé" : "dock créé");
  } catch (x) { retirer(); throw x; }
}
function retirer() {
  const p = pose;
  if (!p) return;
  if (p.controleur) try { mettre(0, 1, 0); } catch (x) { noter("retour : " + x); }
  pose = null;
  const essai = f => { try { f(); } catch (x) { noter("retour : " + x); } };
  essai(() => p.e.origine.setHidden_(false));                         // d'abord le dock d'origine, quoi qu'il arrive
  essai(() => p.e.origine.setNeedsLayout());
  essai(() => { const d = p.controleur && reglages(p.controleur); if (d) for (const [nom, mettre] of [["recentsEnabled", "setRecentsEnabled:"], ["appLibraryEnabled", "setAppLibraryEnabled:"]]) if (nom in p.avant) d.call(mettre, p.avant[nom]); });
  essai(() => p.e.contexte.setFloatingDockController_(null));
  essai(fermerPortes);
}
function essayer() { try { poser(); } catch (x) { log("iPad Dock : " + x); } }
onSwitch(etat => { actif = etat; avertis = {}; if (etat) essayer(); else { retirer(); log("iPad Dock : dock d'origine remis"); } });
every(0.15, suivre);
after(3, () => { try { guetterCartes(); } catch (x) { noter("sélecteur : " + x); } });
after(4, essayer);                                                   // laisse l'injection se terminer

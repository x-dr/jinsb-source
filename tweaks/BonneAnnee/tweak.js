// Bonne année 2027 : une bannière et des confettis pendant quelques secondes, puis plus rien.
// Par YV5B0. Licence GPLv3.
const ETIQUETTE = 730800, DUREE = 7;
const MOTS = { fr: "Bonne année 2027", en: "Happy New Year 2027", es: "Feliz año nuevo 2027", de: "Frohes neues Jahr 2027", it: "Buon anno 2027", pt: "Feliz ano novo 2027", nl: "Gelukkig nieuwjaar 2027" };
let actif = true, fenetre = null, revoir = null;
const connait = (o, s) => !!o && !!o.respondsToSelector_(s);
function message() {
  const libre = String(pref("texte") || "").trim();
  if (libre) return libre;
  for (const l of cls("NSLocale").preferredLanguages() || []) if (MOTS[String(l).slice(0, 2)]) return MOTS[String(l).slice(0, 2)];
  return MOTS.en;
}
function scene() {
  const a = cls("UIApplication").sharedApplication();
  if (connait(a, "windowSceneManager")) {
    const g = a.windowSceneManager(), s = connait(g, "activeDisplayWindowScene") ? g.activeDisplayWindowScene() : null;
    if (s) return s;
  }
  const f = a.keyWindow() || (a.windows() || [])[0];
  return f ? f.windowScene() : null;
}
function animer(duree, delai, action) {
  const V = cls("UIView");
  V.beginAnimations_context_(null, null);
  V.setAnimationDuration_(duree);
  V.setAnimationDelay_(delai);
  action();
  V.commitAnimations();
}
function etiquette(texte, taille, cadre) {
  const l = cls("UILabel").alloc().init();
  l.setText_(texte);
  l.setTextAlignment_(1);
  l.setFont_(cls("UIFont").call("systemFontOfSize:weight:", taille, 0.4));
  l.setFrame_(cadre);
  return l;
}
function finir(f) { if (f) { f.setHidden_(true); if (f === fenetre) fenetre = null; } }
function feter() {
  if (!actif || fenetre) return;
  const s = scene();
  if (!s) { log("Bonne année : pas encore d'écran"); return; }
  const W = Math.min(device.width, device.height), H = Math.max(device.width, device.height), U = cls("UIColor");
  const f = cls("UIWindow").alloc().initWithWindowScene_(s);
  fenetre = f;
  after(DUREE + 1, () => finir(f));                        // quoi qu'il arrive ensuite, la fenêtre s'en va
  whenGone(f, "setHidden:", 1);
  f.setTag_(ETIQUETTE);
  f.setFrame_([0, 0, W, H]);
  f.setWindowLevel_(9500);
  f.setUserInteractionEnabled_(false);                     // on peut toucher l'écran à travers
  for (const m of ["_setWindowIgnoresHitTest:", "setWindowIgnoresHitTest:"]) if (connait(f, m)) f.call(m, true);
  f.setBackgroundColor_(U.clearColor());
  f.setOpaque_(false);
  const signes = ["🎉", "✨", "🎊", "🎆", "⭐️", "🥂"];
  if (pref("confettis")) for (let i = 0; i < 26; i++) {
    const t = 18 + Math.random() * 18, x = Math.random() * (W - 40), l = etiquette(signes[i % signes.length], t, [x, -60, 44, 44]);
    f.addSubview_(l);
    animer(2.6 + Math.random() * 1.8, Math.random() * 2.2, () => l.setFrame_([x + Math.random() * 80 - 40, H + 30, 44, 44]));
  }
  const l = W - 48, b = cls("UIView").alloc().init();
  b.setFrame_([24, -90, l, 64]);
  b.setBackgroundColor_(U.call("colorWithRed:green:blue:alpha:", 0.09, 0.1, 0.24, 0.96));
  b.layer().setCornerRadius_(32);
  const mot = etiquette("🎉 " + message() + " 🎉", 20, [16, 0, l - 32, 64]);
  mot.setTextColor_(U.call("colorWithRed:green:blue:alpha:", 1, 0.84, 0.36, 1));
  mot.setAdjustsFontSizeToFitWidth_(true);
  b.addSubview_(mot);
  f.addSubview_(b);
  f.setHidden_(false);
  animer(0.5, 0, () => b.setFrame_([24, 64, l, 64]));
  after(DUREE - 1, () => animer(0.5, 0, () => b.setFrame_([24, -90, l, 64])));
  log("Bonne année : bannière affichée");
}
function essayer() { try { feter(); } catch (e) { log("Bonne année : " + e); finir(fenetre); } }
onPrefs(() => { if (!!pref("revoir") !== revoir) { revoir = !revoir; essayer(); } });
onSwitch(etat => { actif = etat; if (etat) essayer(); else finir(fenetre); });
revoir = !!pref("revoir");
after(4, essayer);                                        // laisse l'injection se terminer

// HideWidgy : retire le nom écrit sous les widgets Widgy. Les autres widgets, les apps et les dossiers gardent le leur.
// Par YV5B0. Licence GPLv3.
const ICONE = "SBIconView", WIDGET = "SBWidgetIcon";
let actif = true, prevu = false, file = [], avertis = {};
const caches = {};                                         // les vues dont on a caché le nom, pour ne rendre que celles-là
function noter(m) { if (!avertis[m]) { avertis[m] = true; log("HideWidgy : " + m); } }
const connait = (o, s) => !!o && !!o.respondsToSelector_(s);
const adresse = v => (String(v).match(/0x[0-9a-f]+/i) || [])[0] || "";
// le nom peut contenir des caractères invisibles
const estWidgy = t => /^widgy/.test(String(t || "").toLowerCase().replace(/[^a-z0-9.]/g, "")) || /\.widgy(\.|$)/i.test(String(t || ""));

function widgetWidgy(vue) {
  const icone = vue.icon();
  if (!icone || !icone.isKindOfClass_(cls(WIDGET))) return false;
  const nom = connait(icone, "displayName") ? String(icone.displayName() || "") : "";
  // dans une pile, le widget affiché à cet instant
  const source = connait(icone, "activeDataSource") ? icone.activeDataSource() : null;
  const app = connait(source, "containerBundleIdentifier") ? String(source.containerBundleIdentifier() || "") : "";
  noter("widget « " + nom + " » " + app);
  return nom ? estWidgy(nom) : estWidgy(app);
}
function traiter(vue) {
  const a = adresse(vue), oui = actif && widgetWidgy(vue);
  if (oui) { if (!vue.isLabelHidden()) { vue.setLabelHidden_(true); caches[a] = true; noter("nom caché"); } }
  else if (caches[a]) { delete caches[a]; vue.setLabelHidden_(false); }
}
function tout() {
  const classe = cls(ICONE);
  for (const liste of views("SBIconListView")) for (const v of liste.subviews()) try { if (v.isKindOfClass_(classe)) traiter(v); } catch (e) { noter("liste : " + e); }
}
// rien n'est changé pendant qu'iOS dessine
function suite() {
  prevu = false;
  const f = file; file = [];
  for (const v of f) try { if (v.window()) traiter(v); } catch (e) { noter("widget : " + e); }
}
function demarrer() {
  const classe = cls(ICONE);
  if (!classe || !cls(WIDGET) || !classe.instancesRespondToSelector_("setLabelHidden:") || !classe.instancesRespondToSelector_("isLabelHidden")) { log("HideWidgy : réglage du nom absent de cette version d'iOS"); return; }
  const a = hook(ICONE, "setIcon:", (vue, orig) => {
    const r = orig();
    if (actif && file.length < 400) { file.push(vue); if (!prevu) { prevu = true; after(0.1, suite); } }
    return r;
  });
  tout();
  every(3, () => { if (actif) tout(); });                  // iOS remet parfois le nom, et une pile change de widget
  log("HideWidgy : crochet", a, "- noms cachés", Object.keys(caches).length);
}
onSwitch(etat => { actif = etat; avertis = {}; tout(); });
after(3, demarrer);                                       // laisse l'injection se terminer

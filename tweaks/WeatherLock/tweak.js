// WeatherTime : la météo à gauche ; la batterie, l'heure et la date à droite, sur l'écran verrouillé. Aperçu en direct pendant les réglages.
// Par YV5B0. Licence GPLv3. Météo : Open-Meteo.com (CC BY 4.0), à partir de la ville écrite dans les réglages.
const CLASSE = "SBFLockScreenDateView", TAG = 731000;      // le bloc ; ses lignes portent TAG+1 à TAG+6
const W = Math.min(device.width, device.height), H = Math.max(device.width, device.height);
let actif = true, enCours = false, avertis = {}, dernier = "";
const nombre = cle => Number(pref(cle)) || 0;
const connait = (o, s) => !!o && !!o.respondsToSelector_(s);
function noter(m) { if (!avertis[m]) { avertis[m] = true; log("WeatherTime : " + m); } }

// ======== textes ========
// [modèle, jours depuis dimanche, mois] ; noms tirés des données de langue Unicode (CLDR)
const DATES = {
  fr: ["{j} {d} {m}", "dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi", "janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre"],
  en: ["{j}, {m} {d}", "Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday", "January|February|March|April|May|June|July|August|September|October|November|December"],
  es: ["{j}, {d} de {m}", "domingo|lunes|martes|miércoles|jueves|viernes|sábado", "enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre"],
  de: ["{j}, {d}. {m}", "Sonntag|Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag", "Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember"],
  it: ["{j} {d} {m}", "domenica|lunedì|martedì|mercoledì|giovedì|venerdì|sabato", "gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre"],
  pt: ["{j}, {d} de {m}", "domingo|segunda-feira|terça-feira|quarta-feira|quinta-feira|sexta-feira|sábado", "janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro"],
  nl: ["{j} {d} {m}", "zondag|maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag", "januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december"],
  pl: ["{j}, {d} {m}", "niedziela|poniedziałek|wtorek|środa|czwartek|piątek|sobota", "stycznia|lutego|marca|kwietnia|maja|czerwca|lipca|sierpnia|września|października|listopada|grudnia"],
  tr: ["{d} {m} {j}", "Pazar|Pazartesi|Salı|Çarşamba|Perşembe|Cuma|Cumartesi", "Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık"],
  ru: ["{j}, {d} {m}", "воскресенье|понедельник|вторник|среда|четверг|пятница|суббота", "января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря"],
  uk: ["{j}, {d} {m}", "неділя|понеділок|вівторок|середа|четвер|пʼятниця|субота", "січня|лютого|березня|квітня|травня|червня|липня|серпня|вересня|жовтня|листопада|грудня"],
  ar: ["{j}، {d} {m}", "الأحد|الاثنين|الثلاثاء|الأربعاء|الخميس|الجمعة|السبت", "يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر"],
  vi: ["{j}, {d} {m}", "Chủ Nhật|Thứ Hai|Thứ Ba|Thứ Tư|Thứ Năm|Thứ Sáu|Thứ Bảy", "tháng 1|tháng 2|tháng 3|tháng 4|tháng 5|tháng 6|tháng 7|tháng 8|tháng 9|tháng 10|tháng 11|tháng 12"],
  zh: ["{m}月{d}日{j}", "星期日|星期一|星期二|星期三|星期四|星期五|星期六", "1|2|3|4|5|6|7|8|9|10|11|12"],
  "zh-Hant": ["{m}月{d}日{j}", "星期日|星期一|星期二|星期三|星期四|星期五|星期六", "1|2|3|4|5|6|7|8|9|10|11|12"],
  ja: ["{m}月{d}日{j}", "日曜日|月曜日|火曜日|水曜日|木曜日|金曜日|土曜日", "1|2|3|4|5|6|7|8|9|10|11|12"],
  ko: ["{m} {d}일 {j}", "일요일|월요일|화요일|수요일|목요일|금요일|토요일", "1월|2월|3월|4월|5월|6월|7월|8월|9월|10월|11월|12월"]
};
const CHOIX = { "Français": "fr", "English": "en", "Español": "es", "Deutsch": "de", "Italiano": "it", "Português": "pt", "Nederlands": "nl", "Polski": "pl", "Türkçe": "tr",
  "Русский": "ru", "Українська": "uk", "العربية": "ar", "Tiếng Việt": "vi", "简体中文": "zh", "繁體中文": "zh-Hant", "日本語": "ja", "한국어": "ko" };
function langue() {
  const choix = CHOIX[pref("langue")];
  if (choix) return choix;
  for (const l of cls("NSLocale").preferredLanguages() || []) {        // celles de l'iPhone, par ordre de préférence
    const t = String(l);
    if (/^zh/.test(t)) return /Hant|TW|HK|MO/.test(t) ? "zh-Hant" : "zh";
    if (DATES[t.slice(0, 2)]) return t.slice(0, 2);
  }
  return "en";
}
function dateEcrite(d) {
  const l = langue(), [modele, jours, mois] = DATES[l], j = d.getDate();
  // anglais hors États-Unis : le jour passe avant le mois
  const sens = l === "en" && !/^en-(US|CA)|^en$/.test(regionAnglaise()) ? "{j} {d} {m}" : modele;
  return sens.replace("{j}", jours.split("|")[d.getDay()]).replace("{d}", l === "fr" && j === 1 ? "1er" : j).replace("{m}", mois.split("|")[d.getMonth()]);
}
function regionAnglaise() {
  for (const t of cls("NSLocale").preferredLanguages() || []) if (/^en/.test(String(t))) return String(t);
  return "en";
}
function texteDate(d) {
  const t = dateEcrite(d);
  return langue() === "tr" ? t : t.charAt(0).toUpperCase() + t.slice(1);
}
const texteHeure = d => String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
function texteBatterie() {
  const a = cls("UIDevice").currentDevice();
  a.setBatteryMonitoringEnabled_(true);
  const n = Math.round(a.batteryLevel() * 100);
  if (n < 0) return "";
  const l = langue();
  return (a.batteryState() >= 2 ? "⚡︎ " : "") + (l === "tr" ? "%" + n : n + (/^(fr|es|de|ru|uk)$/.test(l) ? " %" : "%"));
}
// soleil | nuit claire | éclaircies | couvert | brouillard | pluie | neige | orage
const CIEL = {
  fr: "Ensoleillé|Clair|Éclaircies|Couvert|Brouillard|Pluie|Neige|Orage", en: "Sunny|Clear|Partly Cloudy|Cloudy|Fog|Rain|Snow|Thunderstorm", es: "Soleado|Despejado|Algo nublado|Nublado|Niebla|Lluvia|Nieve|Tormenta",
  de: "Sonnig|Klar|Teils bewölkt|Bewölkt|Nebel|Regen|Schnee|Gewitter", it: "Soleggiato|Sereno|Poco nuvoloso|Nuvoloso|Nebbia|Pioggia|Neve|Temporale", pt: "Ensolarado|Limpo|Pouco nublado|Nublado|Nevoeiro|Chuva|Neve|Trovoada",
  nl: "Zonnig|Helder|Halfbewolkt|Bewolkt|Mist|Regen|Sneeuw|Onweer", pl: "Słonecznie|Bezchmurnie|Małe chmury|Pochmurno|Mgła|Deszcz|Śnieg|Burza", tr: "Güneşli|Açık|Parçalı bulutlu|Bulutlu|Sis|Yağmur|Kar|Fırtına",
  ru: "Солнечно|Ясно|Малооблачно|Облачно|Туман|Дождь|Снег|Гроза", uk: "Сонячно|Ясно|Мінлива хмарність|Хмарно|Туман|Дощ|Сніг|Гроза", ar: "مشمس|صافٍ|غائم جزئيًا|غائم|ضباب|مطر|ثلج|عاصفة رعدية",
  vi: "Nắng|Quang đãng|Ít mây|Nhiều mây|Sương mù|Mưa|Tuyết|Dông", zh: "晴|晴|局部多云|阴|雾|雨|雪|雷暴", "zh-Hant": "晴|晴|局部多雲|陰|霧|雨|雪|雷暴", ja: "晴れ|晴れ|一部曇り|曇り|霧|雨|雪|雷雨", ko: "맑음|맑음|구름 조금|흐림|안개|비|눈|뇌우"
};
const SYMBOLES = ["sun.max.fill", "moon.stars.fill", "cloud.sun.fill", "cloud.fill", "cloud.fog.fill", "cloud.rain.fill", "cloud.snow.fill", "cloud.bolt.rain.fill"];
// codes météo de l'OMM
function genre(code, jour) {
  if (code <= 1) return jour ? 0 : 1;
  if (code === 2) return 2;
  if (code === 3) return 3;
  if (code === 45 || code === 48) return 4;
  if (code >= 95) return 7;
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 6;
  return 5;
}

// ======== météo ========
// La page est lue par une opération d'iOS, hors du fil principal : rien ne se fige en attendant.
let meteo = null, endroit = null, occupe = false, prochaine = 0, file = null;
function telecharger(adresse, suite) {
  const url = cls("NSURL").URLWithString_(adresse);
  const op = cls("NSInvocationOperation").alloc().call("initWithTarget:selector:object:", cls("NSData"), "dataWithContentsOfURL:", url);
  file = file || cls("NSOperationQueue").alloc().init();
  file.addOperation_(op);
  let tours = 0;
  const voir = () => {
    try {
      if (!op.isFinished()) { if (++tours < 70) after(1, voir); else suite(null); return; }
      const d = op.result();
      if (!d || !d.length()) { suite(null); return; }
      suite(JSON.parse(String(cls("NSString").alloc().call("initWithData:encoding:", d, 4))));
    } catch (e) { noter("lecture de la météo : " + e); suite(null); }
  };
  after(1, voir);
}
const ville = () => String(pref("ville") || "").trim();
function fahrenheit() {
  const u = String(pref("unite"));
  return /°F/.test(u) || (!/°C/.test(u) && /US$/.test(String(cls("NSLocale").currentLocale().localeIdentifier())));
}
function echec(m) { occupe = false; prochaine = Date.now() + 300000; noter(m + ", nouvel essai dans 5 minutes"); }
function chercherMeteo() {
  const v = ville();
  if (!actif || occupe || !v) return;
  if (endroit && endroit.demande === v) { lireMeteo(); return; }
  occupe = true;
  telecharger("https://geocoding-api.open-meteo.com/v1/search?count=1&format=json&language=" + langue().slice(0, 2) + "&name=" + encodeURIComponent(v), r => {
    if (!r) { echec("ville non vérifiée, pas de réseau ?"); return; }
    const x = r.results && r.results[0];
    occupe = false;
    if (!x) { prochaine = Date.now() + 3600000; noter("ville introuvable, vérifiez son nom"); return; }
    endroit = { demande: v, lat: Number(x.latitude), lon: Number(x.longitude) };
    lireMeteo();
  });
}
function lireMeteo() {
  if (occupe || !endroit) return;
  occupe = true;
  const pour = endroit.demande;
  telecharger("https://api.open-meteo.com/v1/forecast?latitude=" + endroit.lat.toFixed(2) + "&longitude=" + endroit.lon.toFixed(2) + "&current=temperature_2m,weather_code,is_day", r => {
    const c = r && r.current;
    if (!c || !Number.isFinite(Number(c.temperature_2m))) { echec("météo non reçue"); return; }
    occupe = false;
    if (pour !== ville()) { prochaine = 0; return; }                // la ville a changé entre-temps
    meteo = { degres: Number(c.temperature_2m), code: Number(c.weather_code), jour: !!Number(c.is_day), lue: Date.now(), ville: pour };
    prochaine = Date.now() + 1800000;
    noter("météo reçue");
    toutAfficher();
  });
}
// [symbole, température, ciel], ou des vides quand la météo manque ou date de plus de 6 heures
function temps(exemple) {
  let m = meteo && meteo.ville === ville() && Date.now() - meteo.lue < 21600000 ? meteo : null;
  if (!m && exemple) m = { degres: 21, code: 1, jour: true };
  if (!m) return ["", "", ""];
  const g = genre(m.code, m.jour), t = Math.round(fahrenheit() ? m.degres * 9 / 5 + 32 : m.degres);
  return [SYMBOLES[g], (t === 0 ? 0 : t) + "°", CIEL[langue()].split("|")[g]];
}
function lignes(exemple) {
  const d = new Date();
  return [...temps(exemple), pref("voirBatterie") ? texteBatterie() : "", texteHeure(d), texteDate(d)];
}

// ======== vues ========
function creerBloc() {
  const bloc = cls("UIView").alloc().init();
  bloc.setTag_(TAG);
  bloc.setUserInteractionEnabled_(false);
  for (let i = 1; i <= 6; i++) {
    const v = cls(i === 1 ? "UIImageView" : "UILabel").alloc().init();
    v.setTag_(TAG + i);
    if (i === 1) v.setContentMode_(1); else { v.setAdjustsFontSizeToFitWidth_(true); v.setMinimumScaleFactor_(0.5); }
    bloc.addSubview_(v);
  }
  return bloc;
}
function teinte(alpha) {
  const code = String(pref("couleur") || "").replace("#", "").trim(), v = /^[0-9a-f]{6}$/i.test(code) ? parseInt(code, 16) : 0xffffff;
  return cls("UIColor").call("colorWithRed:green:blue:alpha:", ((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255, alpha);
}
function police(taille, graisse) {
  const f = cls("UIFont").call("systemFontOfSize:weight:", taille, graisse);
  const d = pref("ronde") ? f.fontDescriptor().fontDescriptorWithDesign_("NSCTFontUIFontDesignRounded") : null;
  return d ? cls("UIFont").fontWithDescriptor_size_(d, taille) : f;
}
const hauteurBloc = () => Math.ceil(nombre("taillePetit") * 1.35) * 2 + Math.ceil(nombre("tailleGrand") * 1.2);
// trois rangées : batterie ; température et heure ; ciel et date
function remplir(bloc, t, largeur) {
  const grand = nombre("tailleGrand"), petit = nombre("taillePetit"), hp = Math.ceil(petit * 1.35), hg = Math.ceil(grand * 1.2);
  const gauche = Math.floor(largeur * 0.44), droite = largeur - gauche - 8, meteoADroite = pref("inverser");
  const xM = meteoADroite ? largeur - gauche : 0, xH = meteoADroite ? 0 : largeur - droite, coteM = meteoADroite ? 2 : 0, coteH = meteoADroite ? 0 : 2;
  const mettre = (i, texte, x, y, l, h, taille, graisse, cote) => {
    const v = bloc.viewWithTag_(TAG + i);
    v.setHidden_(!texte);
    if (!texte) return;
    v.setText_(texte);
    v.setFont_(police(taille, graisse));
    v.setTextColor_(teinte(1));
    v.setTextAlignment_(cote);
    v.setFrame_([x, y, l, h]);
  };
  mettre(4, t[3], xH, 0, droite, hp, petit, 0, coteH);
  mettre(5, t[4], xH, hp, droite, hg, grand, 0.4, coteH);
  mettre(6, t[5], xH, hp + hg, droite, hp, petit, 0, coteH);
  const image = bloc.viewWithTag_(TAG + 1), cote = t[0] ? Math.round(grand * 0.95) : 0;
  image.setHidden_(!t[0]);
  mettre(2, t[1], 0, hp, gauche, hg, grand, 0.4, 0);
  mettre(3, t[2], xM, hp + hg, gauche, hp, petit, 0, coteM);
  if (!t[0]) return;
  const nom = bloc.viewWithTag_(TAG + 2), l = Math.min(gauche - cote - 6, Math.ceil(nom.intrinsicContentSize()[0]) + 1);
  const debut = meteoADroite ? largeur - l - cote - 6 : 0;
  image.setImage_(cls("UIImage").systemImageNamed_(t[0]));
  image.setTintColor_(teinte(1));
  image.setFrame_([debut, hp + (hg - cote) / 2, cote, cote]);
  nom.setFrame_([debut + cote + 6, hp, l, hg]);
}
function masquer(hote, oui) {
  for (const v of hote.subviews()) {
    if (v.tag() === TAG || v.isHidden() === oui) continue;
    v.setHidden_(oui);
  }
}
function afficher(hote, t, refaire) {
  let bloc = hote.viewWithTag_(TAG);
  const neuf = !bloc;
  if (neuf) { bloc = creerBloc(); hote.addSubview_(bloc); }
  const parent = hote.superview(), cadre = hote.frame(), largeur = parent ? parent.bounds()[2] : hote.bounds()[2];
  const f = hote.window(), encoche = Math.max(20, f ? f.safeAreaInsets()[0] : 47), marge = nombre("marge");
  const voulu = [marge - (parent ? cadre[0] : 0), Math.max(0, encoche + 24 - cadre[1]) + nombre("haut"), Math.max(200, largeur - 2 * marge), hauteurBloc()];
  const a = bloc.frame(), bouge = voulu.some((v, i) => Math.abs(v - a[i]) > 0.5);
  if (bouge) bloc.setFrame_(voulu);
  if (neuf || bouge || refaire) remplir(bloc, t, voulu[2]);
  masquer(hote, true);
  bloc.setAlpha_(hote.timeAlpha());
}
// Où l'afficher : « Lock Screen », « Home Screen » ou « Both »
const surVerrou = () => !/^Home/.test(pref("ou")), surAccueil = () => /^(Home|Both)/.test(pref("ou"));
function toutAfficher() {
  if (!actif) return;
  const t = lignes(false);
  dernier = JSON.stringify(t);
  if (surVerrou()) for (const hote of views(CLASSE)) afficher(hote, t, true); else retirerVerrou();
  accueil(t, true);
}
// La première page de l'accueil : le bloc est posé dedans, sous les icônes, et glisse avec elle
let hautPage = 0;
function accueil(t, refaire) {
  try {
    const pages = views("SBIconListView").filter(l => /^SBIconLocationRoot/.test(String(l.iconLocation() || "")) && !/Dock/.test(String(l.iconLocation())));
    const premiere = actif && surAccueil() ? pages.reduce((a, l) => !a || l.frame()[0] < a.frame()[0] ? l : a, null) : null;
    for (const l of pages) {
      let bloc = l.viewWithTag_(TAG);
      if (!premiere || !l.isEqual_(premiere)) { if (bloc) bloc.removeFromSuperview(); continue; }
      const neuf = !bloc;
      if (neuf) { bloc = creerBloc(); l.insertSubview_atIndex_(bloc, 0); }
      const marge = nombre("marge"), largeur = l.bounds()[2], vu = l.call("convertRect:toView:", l.bounds(), null);
      // pendant un zoom d'iOS (app ouverte, sélecteur), la page n'est pas à sa taille : on garde la dernière bonne mesure
      if (Math.abs(vu[2] - largeur) < 1 && vu[1] >= 0 && vu[1] < 200) hautPage = vu[1];
      const voulu = [marge, 67 - hautPage + nombre("hautAccueil"), Math.max(200, largeur - 2 * marge), hauteurBloc()];
      const a = bloc.frame(), bouge = voulu.some((v, i) => Math.abs(v - a[i]) > 0.5);
      if (bouge) bloc.setFrame_(voulu);
      if (neuf || bouge || refaire) remplir(bloc, t, voulu[2]);
    }
    if (premiere) noter("affiché sur la première page de l'accueil");
  } catch (e) { noter("accueil : " + e); }
}
function toutRetirer() { retirerVerrou(); accueil(null, false); }
function retirerVerrou() {
  for (const hote of views(CLASSE)) {
    const b = hote.viewWithTag_(TAG);
    if (b) b.removeFromSuperview();
    masquer(hote, false);
  }
}

// ======== aperçu ========
// Une carte au-dessus des réglages de jinsb, qui suit chaque changement et s'en va 6 secondes après le dernier
let carte = null, finApercu = 0;
function scene() {
  const a = cls("UIApplication").sharedApplication(), G = connait(a, "windowSceneManager") ? a.windowSceneManager() : null;
  const s = connait(G, "activeDisplayWindowScene") ? G.activeDisplayWindowScene() : null;
  if (s) return s;
  const f = a.keyWindow() || (a.windows() || [])[0];
  return f ? f.windowScene() : null;
}
function fermerApercu() { if (carte) { carte.setHidden_(true); carte = null; } }
function apercu() {
  const U = cls("UIColor"), e = (W - 24) / W, haut = hauteurBloc(), h = Math.round(haut * e + 52);
  if (!carte) {
    const s = scene();
    if (!s) return;
    carte = cls("UIWindow").alloc().initWithWindowScene_(s);
    carte.setWindowLevel_(9600);
    carte.setUserInteractionEnabled_(false);               // les réglages restent utilisables dessous
    for (const m of ["_setWindowIgnoresHitTest:", "setWindowIgnoresHitTest:"]) if (connait(carte, m)) carte.call(m, true);
    carte.setBackgroundColor_(U.call("colorWithRed:green:blue:alpha:", 0.36, 0.2, 0.5, 1));
    carte.layer().setCornerRadius_(30);
    carte.setClipsToBounds_(true);
    const titre = cls("UILabel").alloc().init();
    titre.setFont_(cls("UIFont").call("systemFontOfSize:weight:", 12, 0.3));
    titre.setTextColor_(U.call("colorWithRed:green:blue:alpha:", 1, 1, 1, 0.7));
    titre.setTextAlignment_(1);
    titre.setFrame_([0, 10, W - 24, 16]);
    titre.setText_(langue() === "fr" ? "Aperçu" : "Preview");
    carte.addSubview_(titre);
    carte.addSubview_(creerBloc());
  }
  carte.setFrame_([12, H - 104 - h, W - 24, h]);
  const b = carte.viewWithTag_(TAG), m = nombre("marge"), l = Math.max(200, W - 2 * m);
  b.setTransform_([1, 0, 0, 1, 0, 0]);
  b.setFrame_([0, 0, l, haut]);
  remplir(b, lignes(true), l);
  b.setTransform_([e, 0, 0, e, 0, 0]);                     // à l'échelle de l'écran
  b.setCenter_([(W - 24) / 2, 34 + haut * e / 2]);
  carte.setHidden_(false);
  finApercu = Date.now() + 6000;
  after(6.2, () => { if (Date.now() >= finApercu) fermerApercu(); });
}

// ======== branchements ========
hook(CLASSE, "layoutSubviews", (hote, orig) => {
  orig();
  if (!actif || enCours || !surVerrou()) return;
  enCours = true;
  try { const t = lignes(false), x = JSON.stringify(t), change = x !== dernier; dernier = x; afficher(hote, t, change); } catch (e) { noter("affichage : " + e); } finally { enCours = false; }
});
hook(CLASSE, "_updateLabelAlpha", (hote, orig) => {         // fondu quand les notifications passent dessus
  orig();
  const b = actif && hote.viewWithTag_(TAG);
  if (b) b.setAlpha_(hote.timeAlpha());
});
let villeVue = ville();
onPrefs(() => {
  if (!actif) return;
  try { toutAfficher(); if (pref("apercu")) apercu(); else fermerApercu(); } catch (e) { noter("réglages : " + e); }
  const v = ville();
  if (v !== villeVue) { villeVue = v; avertis = {}; after(2.5, () => { if (ville() === v) { prochaine = 0; chercherMeteo(); } }); }      // attend la fin de la saisie
});
onSwitch(etat => { actif = etat; if (etat) { toutAfficher(); prochaine = 0; } else { toutRetirer(); fermerApercu(); } });
every(5, () => {
  if (!actif) return;
  try {
    const t = lignes(false);
    if (JSON.stringify(t) !== dernier) toutAfficher(); else if (surAccueil()) accueil(t, false);      // la page peut avoir été refaite par iOS
    if (ville() && Date.now() >= prochaine) chercherMeteo();
  } catch (e) { noter("suivi : " + e); }
});
toutAfficher();
log("WeatherTime : horloges trouvées", views(CLASSE).length, "- ville", ville() ? "choisie" : "à écrire dans les réglages");

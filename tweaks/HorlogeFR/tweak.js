// Lunajin (Multi-Language) : date, heure et batterie, en 17 langues, sur l'écran verrouillé.
const CLASSE = "SBFLockScreenDateView";
const TAG = 730200;            // le bloc ; ses trois lignes portent TAG+1, TAG+2, TAG+3
let actif = true, enCours = false, dernierTexte = "", derniereMinute = 0;

const nombre = cle => Number(pref(cle)) || 0;
const minuteActuelle = () => Math.floor(Date.now() / 60000);

// ---- textes ----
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
// [batterie, en charge, chargée]
const MOTS = {
  fr: ["Batterie", "En charge", "Chargée"], en: ["Battery", "Charging", "Charged"], es: ["Batería", "Cargando", "Cargada"], de: ["Batterie", "Lädt", "Geladen"],
  it: ["Batteria", "In carica", "Carica"], pt: ["Bateria", "Carregando", "Carregada"], nl: ["Batterij", "Laadt op", "Opgeladen"], pl: ["Bateria", "Ładowanie", "Naładowana"],
  tr: ["Pil", "Şarj oluyor", "Şarj oldu"], ru: ["Аккумулятор", "Зарядка", "Заряжен"], uk: ["Акумулятор", "Заряджання", "Заряджено"], ar: ["البطارية", "جارٍ الشحن", "مشحونة"],
  vi: ["Pin", "Đang sạc", "Đã sạc"], zh: ["电池", "正在充电", "已充满"], "zh-Hant": ["電池", "正在充電", "已充飽"], ja: ["バッテリー", "充電中", "充電済み"], ko: ["배터리", "충전 중", "충전됨"]
};
function texteDate(d) {
  const t = dateEcrite(d);
  return langue() === "tr" ? t : t.charAt(0).toUpperCase() + t.slice(1);
}
const texteHeure = d => String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
function texteBatterie() {
  const appareil = cls("UIDevice").currentDevice();
  appareil.setBatteryMonitoringEnabled_(true);
  const niveau = appareil.batteryLevel(), etat = appareil.batteryState();
  if (niveau < 0) return "";
  const l = langue(), mot = MOTS[l][etat === 3 ? 2 : etat === 2 ? 1 : 0], n = Math.round(niveau * 100);
  return mot + " " + (l === "tr" ? "%" + n : n + (/^(fr|es|de|ru|uk)$/.test(l) ? " %" : "%"));
}
function lignes() {
  const d = new Date();
  return [pref("voirDate") ? texteDate(d) : "", texteHeure(d), pref("voirBatterie") ? texteBatterie() : ""];
}

// ---- vues ----
function creerPile(hote) {
  const pile = cls("UIView").alloc().init();
  pile.setTag_(TAG);
  pile.setUserInteractionEnabled_(false);
  for (let i = 1; i <= 3; i++) {
    const ligne = cls("UILabel").alloc().init();
    ligne.setTag_(TAG + i);
    ligne.setAdjustsFontSizeToFitWidth_(true);
    pile.addSubview_(ligne);
  }
  whenGone(pile, "removeFromSuperview", 0);   // si jinsb se ferme, l'horloge d'iOS revient
  hote.addSubview_(pile);
  return pile;
}
function masquerOriginal(hote, masquer) {
  for (const vue of hote.subviews()) {
    if (vue.tag() === TAG || vue.isHidden() === masquer) continue;
    if (masquer) whenGone(vue, "setHidden:", 0);
    vue.setHidden_(masquer);
  }
}
function teinte(alpha) {
  const code = String(pref("couleur") || "").replace("#", "").trim();
  const v = /^[0-9a-f]{6}$/i.test(code) ? parseInt(code, 16) : 0xffffff;
  return cls("UIColor").call("colorWithRed:green:blue:alpha:", ((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255, alpha);
}
function placer(hote, pile, textes) {
  const parent = hote.superview(), cadre = hote.frame();
  const largeur = parent ? parent.bounds()[2] : hote.bounds()[2];
  const fenetre = hote.window(), encoche = Math.max(20, fenetre ? fenetre.safeAreaInsets()[0] : 47);
  const marge = nombre("marge");
  let hauteur = 0;
  textes.forEach((t, i) => { if (t) hauteur += Math.ceil(nombre(i === 1 ? "tailleHeure" : "tailleTexte") * 1.25); });
  const voulu = [marge - (parent ? cadre[0] : 0), Math.max(0, encoche + 20 - cadre[1]) + nombre("haut"), Math.max(80, largeur - 2 * marge), hauteur];
  const actuel = pile.frame();
  if (!voulu.some((v, i) => Math.abs(v - actuel[i]) > 0.5)) return false;
  pile.setFrame_(voulu);
  return true;
}
function remplir(pile, textes) {
  const alignement = Math.max(0, ["Gauche", "Centre", "Droite", "Left", "Center", "Right"].indexOf(pref("position"))) % 3;
  const alpha = nombre("opacite") / 100, largeur = pile.bounds()[2];
  let y = 0, centreHeure = largeur / 2;
  textes.forEach((texte, i) => {
    const ligne = pile.viewWithTag_(TAG + 1 + i), heure = i === 1;
    ligne.setText_(texte);
    ligne.setHidden_(!texte);
    ligne.setTextAlignment_(alignement);
    ligne.setFont_(cls("UIFont").call("systemFontOfSize:weight:", nombre(heure ? "tailleHeure" : "tailleTexte"), heure ? 0.4 : 0.23));
    ligne.setTextColor_(teinte(heure ? alpha : alpha * 0.75));
    if (!texte) return;
    // chaque ligne a la largeur exacte de son texte, pour connaître le milieu de l'heure
    const l = Math.min(largeur, Math.ceil(ligne.intrinsicContentSize()[0]) + 1);
    const h = Math.ceil(nombre(heure ? "tailleHeure" : "tailleTexte") * 1.25);
    let x = (largeur - l) * alignement / 2;
    if (heure) centreHeure = x + l / 2;
    if (i === 2 && pref("batterieCentree")) x = Math.min(Math.max(0, centreHeure - l / 2), largeur - l);
    ligne.setFrame_([x, y, l, h]);
    y += h;
  });
}
function suivreFondu(hote, pile) { pile.setAlpha_(hote.timeAlpha()); }

function afficher(hote, textes, toutRefaire) {
  let pile = hote.viewWithTag_(TAG);
  const neuve = !pile;
  if (neuve) pile = creerPile(hote);
  const deplacee = placer(hote, pile, textes);
  if (neuve || toutRefaire || deplacee) remplir(pile, textes);
  masquerOriginal(hote, true);
  suivreFondu(hote, pile);
}
function toutAfficher() {
  if (!actif) return;
  const textes = lignes();
  dernierTexte = JSON.stringify(textes); derniereMinute = minuteActuelle();
  for (const hote of views(CLASSE)) afficher(hote, textes, true);
}
function toutRetirer() {
  for (const hote of views(CLASSE)) {
    const pile = hote.viewWithTag_(TAG);
    if (pile) pile.removeFromSuperview();
    masquerOriginal(hote, false);
  }
}

// ---- branchements ----
hook(CLASSE, "layoutSubviews", (hote, orig) => {
  orig();
  if (!actif || enCours) return;
  enCours = true;
  try {
    const change = !dernierTexte || derniereMinute !== minuteActuelle();
    if (change) { dernierTexte = JSON.stringify(lignes()); derniereMinute = minuteActuelle(); }
    afficher(hote, JSON.parse(dernierTexte), change);
  } finally { enCours = false; }
});
hook(CLASSE, "_updateLabelAlpha", (hote, orig) => {   // fondu quand les notifications passent dessus
  orig();
  const pile = actif && hote.viewWithTag_(TAG);
  if (pile) suivreFondu(hote, pile);
});
onPrefs(toutAfficher);
onSwitch(etat => { actif = etat; etat ? toutAfficher() : toutRetirer(); });
every(5, () => { if (actif && JSON.stringify(lignes()) !== dernierTexte) toutAfficher(); });
toutAfficher();
log("Lunajin (Multi-Language) : horloges trouvées", views(CLASSE).length);

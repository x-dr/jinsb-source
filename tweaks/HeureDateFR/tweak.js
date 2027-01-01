// 2nd (Multi-Language) : la date sous l'heure, en 17 langues, dans la barre d'état, à taille constante.
let actif = true;
const deja = {};
function noter(message) { if (!deja[message]) { deja[message] = true; log("2nd (Multi-Language) :", message); } }
const limite = (v, min, max, defaut) => Math.min(max, Math.max(min, Number(v) || defaut));

// ======== heure et date ========
const TEXTE = "STUIStatusBarStringView";
// [modèle, jours depuis dimanche, mois] ; noms tirés des données de langue Unicode (CLDR)
const DATES = {
  fr: ["{j} {d} {m}", "dim.|lun.|mar.|mer.|jeu.|ven.|sam.", "janv.|févr.|mars|avr.|mai|juin|juil.|août|sept.|oct.|nov.|déc."],
  en: ["{j}, {m} {d}", "Sun|Mon|Tue|Wed|Thu|Fri|Sat", "Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec"],
  es: ["{j}, {d} {m}", "dom|lun|mar|mié|jue|vie|sáb", "ene|feb|mar|abr|may|jun|jul|ago|sept|oct|nov|dic"],
  de: ["{j}, {d}. {m}", "So.|Mo.|Di.|Mi.|Do.|Fr.|Sa.", "Jan.|Feb.|März|Apr.|Mai|Juni|Juli|Aug.|Sept.|Okt.|Nov.|Dez."],
  it: ["{j} {d} {m}", "dom|lun|mar|mer|gio|ven|sab", "gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic"],
  pt: ["{j}, {d} de {m}", "dom.|seg.|ter.|qua.|qui.|sex.|sáb.", "jan.|fev.|mar.|abr.|mai.|jun.|jul.|ago.|set.|out.|nov.|dez."],
  nl: ["{j} {d} {m}", "zo|ma|di|wo|do|vr|za", "jan|feb|mrt|apr|mei|jun|jul|aug|sep|okt|nov|dec"],
  pl: ["{j}, {d} {m}", "niedz.|pon.|wt.|śr.|czw.|pt.|sob.", "sty|lut|mar|kwi|maj|cze|lip|sie|wrz|paź|lis|gru"],
  tr: ["{d} {m} {j}", "Paz|Pzt|Sal|Çar|Per|Cum|Cmt", "Oca|Şub|Mar|Nis|May|Haz|Tem|Ağu|Eyl|Eki|Kas|Ara"],
  ru: ["{j}, {d} {m}", "вс|пн|вт|ср|чт|пт|сб", "янв.|февр.|мар.|апр.|мая|июн.|июл.|авг.|сент.|окт.|нояб.|дек."],
  uk: ["{j}, {d} {m}", "нд|пн|вт|ср|чт|пт|сб", "січ.|лют.|бер.|квіт.|трав.|черв.|лип.|серп.|вер.|жовт.|лист.|груд."],
  ar: ["{j}، {d} {m}", "الأحد|الاثنين|الثلاثاء|الأربعاء|الخميس|الجمعة|السبت", "يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر|ديسمبر"],
  vi: ["{j}, {d} {m}", "CN|Thứ 2|Thứ 3|Thứ 4|Thứ 5|Thứ 6|Thứ 7", "thg 1|thg 2|thg 3|thg 4|thg 5|thg 6|thg 7|thg 8|thg 9|thg 10|thg 11|thg 12"],
  zh: ["{m}月{d}日{j}", "周日|周一|周二|周三|周四|周五|周六", "1|2|3|4|5|6|7|8|9|10|11|12"],
  "zh-Hant": ["{m}月{d}日{j}", "週日|週一|週二|週三|週四|週五|週六", "1|2|3|4|5|6|7|8|9|10|11|12"],
  ja: ["{m}月{d}日({j})", "日|月|火|水|木|金|土", "1|2|3|4|5|6|7|8|9|10|11|12"],
  ko: ["{m} {d}일 ({j})", "일|월|화|수|목|금|토", "1월|2월|3월|4월|5월|6월|7월|8월|9월|10월|11월|12월"]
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
const deux = n => String(n).padStart(2, "0");
let interne = false, minute = -1;
const heureActive = () => actif;
const minuteActuelle = () => Math.floor(Date.now() / 60000);

const estHeure = t => typeof t === "string" && /^\d{1,2}[:.]\d{2}(\s?[AP]\.?M\.?)?$/i.test(t.trim());
const estNotre = t => typeof t === "string" && /^\d{2}:\d{2}\n/.test(t);

function textes() {
  const d = new Date(), jour = DATES[langue()][1].split("|")[d.getDay()], j = d.getDate(), m = d.getMonth();
  const date = {
    "jeu. 31/12": jour + " " + deux(j) + "/" + deux(m + 1),
    "Thu 31/12": jour + " " + deux(j) + "/" + deux(m + 1),
    "31/12/2026": deux(j) + "/" + deux(m + 1) + "/" + d.getFullYear()
  }[pref("format")] || dateEcrite(d);
  return [deux(d.getHours()) + ":" + deux(d.getMinutes()), date];
}
// Tout ce que le tweak écrit lui-même passe par ici : les crochets laissent alors faire iOS.
function enInterne(action) {
  const avant = interne;
  interne = true;
  try { return action(); } finally { interne = avant; }
}
function poserHeure(vue) {
  const [heure, date] = textes(), police = cls("UIFont");
  const texte = cls("NSMutableAttributedString").alloc().initWithString_(heure + "\n" + date);
  const mettre = (taille, graisse, debut, longueur) =>
    texte.call("addAttribute:value:range:", "NSFont", police.call("systemFontOfSize:weight:", taille, graisse), [debut, longueur]);
  mettre(limite(pref("tailleHeure"), 8, 20, 15), 0.3, 0, heure.length);
  mettre(limite(pref("tailleDate"), 5, 14, 9), 0.23, heure.length + 1, date.length);
  enInterne(() => {
    vue.setNumberOfLines_(2);
    vue.setTextAlignment_(1);
    vue.setAttributedText_(texte);
  });
}
function rendreHeure(vue) {
  enInterne(() => {
    vue.setNumberOfLines_(1);
    vue.setFont_(cls("UIFont").call("systemFontOfSize:weight:", 17, 0.3));
    vue.setText_(textes()[0]);
  });
}
function toutesLesHeures() {
  minute = minuteActuelle();
  for (const vue of views(TEXTE)) {
    const t = vue.text();
    if (heureActive()) { if (estHeure(t) || estNotre(t)) poserHeure(vue); }
    else if (estNotre(t)) rendreHeure(vue);
  }
}
hook(TEXTE, "setText:", (vue, orig, t) => {
  if (!interne && heureActive() && estHeure(t)) { poserHeure(vue); return; }
  if (!interne && vue.numberOfLines() === 2 && !estNotre(t)) enInterne(() => vue.setNumberOfLines_(1));
  orig();
});
hook(TEXTE, "setAttributedText:", (vue, orig, t) => {
  if (!interne && heureActive() && t && estHeure(t.string())) { poserHeure(vue); return; }
  orig();
});
// iOS remet sa grande police en changeant d'application : on garde ses couleurs, puis on repose nos tailles.
hook(TEXTE, "applyStyleAttributes:", (vue, orig) => {
  if (!heureActive() || !estNotre(vue.text())) { orig(); return; }
  enInterne(orig);
  poserHeure(vue);
});
hook(TEXTE, "setFont:", (vue, orig) => {
  if (!interne && heureActive() && estNotre(vue.text())) return;
  orig();
});

// ======== branchements ========
function tout() {
  for (const cle of Object.keys(deja)) delete deja[cle];
  try { toutesLesHeures(); } catch (e) { noter("heure : " + e); }
}
onPrefs(tout);
onSwitch(etat => { actif = etat; tout(); });
every(5, () => {
  if (heureActive() && minute !== minuteActuelle()) toutesLesHeures();
});
tout();

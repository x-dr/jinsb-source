// LabelBadge : le nom de l'app devient sa notification, « 3 messages », dans une étiquette de couleur.
// Autres styles : une petite barre de la couleur de l'app, sans aucun nom ; ou un point de couleur devant le nom de l'app. Dans tous les cas, le badge est caché.
// Écrit par YV5B0, d'après l'idée de CozyBadges, de NoisyFlake (aucun code repris). Licence GPLv3.
const CONNUES = {"com.apple.mobilephone":"30D158","com.apple.MobileSMS":"30D158","com.apple.facetime":"30D158","com.apple.mobilemail":"1E8DF5","com.apple.AppStore":"1E8DF5","com.apple.Preferences":"8E8E93","com.apple.reminders":"FF9500","com.apple.mobilecal":"FF3B30","com.apple.Health":"FF2D55","com.apple.Home":"FF9500","com.apple.Passbook":"3A3A3C","com.apple.mobileslideshow":"BF5AF2","net.whatsapp.WhatsApp":"25D366","net.whatsapp.WhatsAppSMB":"25D366","com.facebook.Facebook":"1877F2","com.facebook.Messenger":"0A7CFF","com.burbn.instagram":"E1306C","com.google.ios.youtube":"FF0033","com.google.ios.youtubemusic":"FF0033","com.zhiliaoapp.musically":"111111","com.atebits.Tweetie2":"1C1C1E","com.toyopagroup.picaboo":"FFD500","ph.telegra.Telegraph":"2AABEE","com.hammerandchisel.discord":"5865F2","com.reddit.Reddit":"FF4500","com.google.Gmail":"EA4335","com.google.Maps":"34A853","com.google.chrome.ios":"4285F4","com.spotify.client":"1DB954","com.netflix.Netflix":"E50914","com.amazon.Amazon":"FF9900","com.openai.chat":"10A37F","com.anthropic.claude":"D97757","tv.twitch":"9146FF","com.waze.iphone":"33CCFF","com.linkedin.LinkedIn":"0A66C2","ch.protonmail.protonmail":"6D4AFF","com.github.stormbreaker.prod":"24292F","app.nicegram":"46B7FD","app.vyn":"6DE2B1","au.com.metro.DumbWaysToDie":"8CC85C","be.kyuran.kypass4":"FE3939","co.byte.video":"4C31C2","co.myki.Mykir":"0BB99E","com.1conan.tsssaver":"A555F7","com.8bit.bitwarden":"19A1F5","com.9gag.ios.mobile":"48484A","com.PD49T6ZZ98.com.rileytestut.AltStore":"23A6AA","com.Trabal.VideoResizer":"48484A","com.abnamro.nl.bankieren":"26B0A0","com.activision.callofduty.shooter":"48484A","com.adidas.app":"48484A","com.adobe.PSMobile":"1A92E4","com.agilebits.onepassword-ios":"1974FC","com.amazon.AmazonDE":"48484A","com.amazon.aiv.AIVApp":"198BD3","com.amazon.echo":"0EABF9","com.andreasilliger.tinywings":"EFE12D","com.anz.ANZGrow":"3B8BBC","com.apple.Bridge":"48484A","com.apple.DocumentsApp":"17AFF9","com.apple.Fitness":"9DDF14","com.apple.Keynote":"0E96F7","com.apple.Maps":"73DB49","com.apple.MobileAddressBook":"BE8F4E","com.apple.MobileStore":"D549DA","com.apple.Music":"FD4F4F","com.apple.News":"FE524F","com.apple.Numbers":"1DDC79","com.apple.Pages":"F88D10","com.apple.Photo-Booth":"FD3737","com.apple.TVRemote":"48484A","com.apple.TestFlight":"1DA4F5","com.apple.Translate":"65B7D7","com.apple.VoiceMemos":"FC4F4F","com.apple.appleseed.FeedbackAssistant":"B85BE1","com.apple.calculator":"F69D04","com.apple.camera":"48484A","com.apple.clips":"1D95F4","com.apple.compass":"48484A","com.apple.findmy":"24B4F6","com.apple.iBooks":"F79E04","com.apple.iMovie":"6634AA","com.apple.itunesu":"FBA344","com.apple.measure":"E5BD16","com.apple.mobilegarageband":"F9A145","com.apple.mobileme.fmf1":"FAA00D","com.apple.mobileme.fmip1":"389D49","com.apple.mobilenotes":"FFD015","com.apple.mobilesafari":"1DADF5","com.apple.news":"FA576F","com.apple.podcasts":"CB6EE5","com.apple.shortcuts":"C671FD","com.apple.stocks":"48484A","com.apple.store.Jolly":"2DB1F3","com.apple.supportapp":"246EF9","com.apple.tips":"FEB733","com.apple.tv":"76E8E6","com.apple.videos":"3EB1F8","com.apple.weather-2large":"0869FD","com.apple.weather":"67BCFD","com.arat.Vacuum":"783DCE","com.aspiro.TIDAL":"48484A","com.authy":"FD3939","com.barclaycardus.iphonesvc":"0CBAFF","com.betternet":"1B65FC","com.blinkslabs.Blinkist":"39DC87","com.blizzard.wtcg.hearthstone":"87642D","com.bunq.ios":"48484A","com.camerasideas.InstaShot":"CE0F0F","com.chairentertainment.Fortnite":"C98856","com.chase":"1975FE","com.christianselig.Apollo":"2FA5FE","com.coinmarketcap.CoinMarketCap":"0F88EE","com.cokepokes.AppStorePlus":"48484A","com.crunchyroll.iphone":"F88A38","com.culturedcode.ThingsiPhone":"4A7FDC","com.czzhao.binance":"EEC022","com.deutschebahn.navigator":"FE3B3B","com.deviantart.DeviantArt":"0BC069","com.dji.go":"48484A","com.dreamteam.sdsign":"5EC6FA","com.drrrible.ios":"FB57A3","com.duolingo.DuolingoMobile":"55F083","com.ea.pvzfree.bv":"48484A","com.ea.tetris2011.inc":"073776","com.ea.tetris2011free.bv":"073776","com.ebay.iphone":"48484A","com.eeenmachine.tinytowers":"2A8E64","com.eifrig.blitzerde":"1ADA77","com.electrateam.chimera":"1AB8BE","com.evernote.iPhone.Evernote":"4FEC7D","com.exile90.icleanerpro":"1875FE","com.fiverr.fiverr":"1BDB77","com.flipboard.flipboard-ipad":"FD1B24","com.gameloft.disneykingdom":"48484A","com.gccnum2":"1AB46D","com.getdropbox.Dropbox":"2F9CE9","com.getsetgames.megajump":"E23C1C","com.getsetgames.megajump2":"E0391B","com.google.Chromecast":"48484A","com.google.Drive":"0D87FD","com.google.GoogleDigitalEditions":"6294F2","com.google.GoogleMobile":"48484A","com.google.OPA":"319EFF","com.google.Translate":"119DFB","com.google.Wallet":"48484A","com.google.ios.youtubeunplugged":"F21720","com.google.ios.ytcreator":"FF1E1E","com.google.paisa":"48484A","com.google.photos":"FEBC35","com.google.podcasts":"48484A","com.groupme.iphone-app":"35C4F9","com.groupon.grouponapp":"9BD866","com.halfbrick.FruitNinjaLite":"689A21","com.halfbrick.jetpack":"C19168","com.hopper.flights":"FE6868","com.hulu.plus":"48484A","com.ideashower.ReadItLaterPro":"EE4F63","com.itaysoft.wifilist":"246ED8","com.jackadam.darksky":"0088D7","com.jonny.spring":"5AA0E1","com.jonny.spring-lite":"D27A3D","com.junesiphone.colorpicker":"E85787","com.kik.chat":"1FCC5C","com.kiloo.subwaysurfers":"C37F3D","com.kleientertainment.hotlava":"CB691C","com.lastpass.ilastpass":"FE3939","com.lego.games.brawls":"D9A043","com.libretro.RetroArch":"48484A","com.limasky.doodlejumpfree":"DAD22D","com.marktplaats.iphone":"F88834","com.microblink.PhotoMath":"FC3939","com.microsoft.Office.Excel":"3D9E6F","com.microsoft.Office.Outlook":"3594DE","com.microsoft.Office.Powerpoint":"DE7053","com.microsoft.Office.Word":"4783C9","com.microsoft.azureauthenticator":"1774FD","com.microsoft.msedge":"2A85C7","com.microsoft.onenote":"D684EF","com.microsoft.skydrive":"119EF7","com.microsoft.skype.teams":"821BFD","com.microsoft.smartglass":"117E10","com.microsoft.to-do":"3498F3","com.miniclip.8ballpoolmult":"48484A","com.mojang.minecraftearthtf":"2198D3","com.mojang.minecraftpe":"8E5034","com.muirey03.cr4shedgui":"48484A","com.mx.MxBrowser-iPhone":"0478FC","com.newtoyinc.NewWordsWithFriendsFree":"EAA85E","com.newtoyinc.WordsWithFriendsFree":"EAA85E","com.nianticlabs.pokemongo":"F84E6D","com.nicegram.Telegram-iOS":"46B7FD","com.ninjakiwi.bloonstd5":"9C6122","com.ninjakiwi.bloonstd6":"B26225","com.ninjakiwi.bloonstdbattles":"BD190E","com.nintendo.zaka":"CE2A2B","com.nintendo.zara":"D22121","com.nintendo.znca":"E50514","com.nordea.mobilebank.se":"262BC0","com.nordvpn.NordVPN":"5F98FE","com.odysseyteam.taurine":"5B42E4","com.officialscheduler.mterminal":"48484A","com.opera.OperaTouch":"E41B2D","com.picsart.studio":"54E3FD","com.playrix.gardenscapes-m3-ios":"48484A","com.playstation.eu.mobilemessages":"01398F","com.playstation.eu.playstationadhoc":"0456EC","com.plusblog.smpro":"DB3633","com.popcap.ios.PvZ2":"E67005","com.provenance-emu.provenance":"3EA5F8","com.quizlet.quizlet":"1E3CB7","com.quoord.Tapatalk":"F97C38","com.rapgenius.RapGenius":"F8F879","com.readdle.ReaddleDocsIPad":"48484A","com.revolut.revolut":"2468BD","com.rileytestut.Delta":"5835E1","com.rileytestut.gba4ios":"7050E7","com.roku.ios.roku":"48484A","com.rovio.baba":"D48F1F","com.samgisaninja.SuccessionRestore":"08D268","com.samvermette.Transit":"1ADA77","com.saurik.Cydia":"B56D4A","com.shazam.Shazam":"0490FB","com.shazam.encore.Shazam":"0D7AF8","com.skype.skype":"1FA0E4","com.soundcloud.TouchApp":"FD7D1A","com.spark.snowboardapplication":"299CEC","com.sprint.drive":"48484A","com.squareup.cash":"1ADA77","com.suntrust.mobilemoney":"EB7740","com.supercell.laser":"E3933B","com.supercell.magic":"D89C43","com.supercell.reef":"A06536","com.supercell.scroll":"BF8A45","com.synsion.Newsify":"19A1F5","com.tapbots.Tweetbot6":"D2830B","com.tencent.ig":"48484A","com.tencent.xin":"32D950","com.tesla.inside":"D1182A","com.teslamotors.TeslaApp":"E50A14","com.tigisoftware.ADManager":"FC8937","com.tigisoftware.Filza":"0C95F4","com.tinyspeck.chatlyio":"48484A","com.trueaxis.jetcarstuntstwo":"C78923","com.trueaxis.skate":"48484A","com.tumblr.tumblr":"011935","com.ubercab.UberClient":"48484A","com.ubisoft.raymanair":"D59232","com.viber":"8816EA","com.vimeo":"18ADFD","com.vk.vkclient":"2986DA","com.wavelink.bundleidsxi":"DB3532","com.wb.Scribblenauts":"9D3526","com.wb.scribblenauts3":"BA3126","com.wearezeta.zclient.ios":"48484A","com.webex.meeting":"2BC8DA","com.wf.mobilebanking":"BC302A","com.windscribe":"0569FB","com.xdg.ios.wll":"CF3447","com.yahoo.flickr":"2E68FF","com.yourcompany.DoodleJump":"D6CE2D","com.yourcompany.PPClient":"1266CF","com.zeptolab.ctr2.f2p":"7AB708","com.zeptolab.ctrexperimentslite":"79AA15","com.zeptolab.cuttheropelite":"739E18","com.zeptolab.timetravel.free":"C42517","com.zynga.WordsWithFriends3":"EAA85E","de.no26.Number26":"4CB29D","de.starfinanz.Finanzstatus":"FD3838","eu.unicredit.internet.buddybank":"48484A","jp.naver.line":"1CDA78","jp.shunsuke-osawa.PhotoEnhancer":"E22D2E","kjc.loader":"48484A","me.apptapp.installer":"3CA4F8","mega.ios":"FD3838","mobi.mobilejump.freevpn":"0E88EE","net.box.BoxNet":"0E8EFD","net.kortina.labs.Venmo":"19A1F5","net.nerd.iNDS":"FF6060","net.sourceloc.Picasso":"3097E2","nl.tele2.mijntele2app":"5837E0","org.coolstar.SileoNightly":"11B290","org.coolstar.SileoStore":"11B290","org.coolstar.libhooker":"853EEB","org.dolphin-emu.DolphiniOS":"2FA8F5","org.infinidev.nds4ios":"60D2FF","org.mozilla.ios.Firefox":"FAA543","org.videolan.vlc-ios":"F58E27","org.wikimedia.wikipedia":"48484A","ru.yandex.mobile.search":"FF4F55","sa.com.stc.MySTC":"8D42FC","science.xnu.undecimus":"48484A","se.ozymandias.heartfeed":"FA9F42","uk.co.barclays.bmbappstore":"0CBAFF","uk.co.bbc.news":"E50C15","us.zoom.videomeetings":"1774FE","ws.hbang.Terminal":"48484A","ws.hbang.newterm2":"48484A"};
// D'après le nom affiché, sans accents ni majuscules
const NOMS = {"airbnb":"FF385C","aliexpress":"E62E04","dealabs":"0B7A75","banxo":"E3000F","la banque":"E3000F","caisse d'epargne":"E3000F","begone":"D7001A","roborock":"D7001A","yt kids":"D7001A","youtube kids":"D7001A","granboard":"D7001A","grandarts":"D7001A","lg thinq":"D7001A","tonies":"D7001A","winamax":"D7001A","free":"D7001A","free tv":"D7001A","burger king":"D62300","mcdo+":"2E8B2E","dnsecure":"2E8B2E","localdevvpn":"2E8B2E","enki":"2E8B2E","carrefour":"1463B8","mon e.leclerc":"1463B8","leboncoin":"1463B8","parions sport":"1463B8","fdj®":"1463B8","smartlife":"1463B8","wansview cloud":"1463B8","isoft":"1463B8","maaf et moi":"1463B8","ten'up":"1463B8","ten’up":"1463B8","doctolib":"107ACA","ebay":"0064D2","ey interact payroll":"3A3A3C","flashscore":"1E9E4A","grand frais":"1E9E4A","joko":"1E9E4A","pronosoft":"1E9E4A","widgy":"1E9E4A","fuites infos":"1EA0E6","hjm":"F26522","nfc tools":"F26522","numerama":"F26522","ma mutuelle mieux-etre":"C2185B","mieux etre":"C2185B","magimix":"48484A","myra":"48484A","sonos":"48484A","spliiit":"3B3F9F","steam":"1B4B72","swile":"E0337F","vinted":"09717A","meteo&radar":"1F78B4","zeus":"C2379A","zeus installer":"C2379A","jinsb":"3E4A89","cyanide":"00A6B8","whatsapp":"25D366","facebook":"1877F2","messenger":"0A7CFF","instagram":"E1306C","youtube":"FF0033","youtube music":"FF0033","tiktok":"111111","x":"1C1C1E","snapchat":"FFD500","telegram":"2AABEE","discord":"5865F2","reddit":"FF4500","gmail":"EA4335","google":"4285F4","chrome":"4285F4","google traduction":"4285F4","google maps":"34A853","google photos":"F4A300","googlephotos":"F4A300","amazon":"FF9900","chatgpt":"10A37F","claude":"D97757","twitch":"9146FF","waze":"33CCFF","proton mail":"6D4AFF","brave":"FB542B","bitwarden":"175DDC","ps app":"0070D1","telephone":"30D158","messages":"30D158","facetime":"30D158","mail":"1E8DF5","app store":"1E8DF5","safari":"1E8DF5","fichiers":"1E8DF5","files":"1E8DF5","reglages":"8E8E93","rappels":"FF9500","maison":"FF9500","calendrier":"FF3B30","news":"FF3B30","musique":"FF3B30","sante":"FF2D55","health":"FF2D55","photos":"BF5AF2","raccourcis":"BF5AF2"};
const simple = nom => nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const PASTILLE = 730900, CHIFFRE = 730901;
let actif = true, avertis = {};
function noter(m) { if (!avertis[m]) { avertis[m] = true; log(m); } }
const connait = (o, s) => !!o && !!o.respondsToSelector_(s);
const rvb = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

const lin = x => x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
const clarte = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
function lisible(c) {
  for (let i = 0; i < 30 && clarte(c) > 0.36; i++) c = c.map(x => x * 0.96);
  return c;
}
// ======== badges ========
const ICONE = "SBIconView", BADGE = "SBIconBadgeView";
// Rend son nom à l'icône, et son badge
function enlever(vue) {
  const v = vue.viewWithTag_(PASTILLE);
  if (!v) return;
  v.removeFromSuperview();
  const b = badgeDe(vue);
  if (b && b.alpha() < 0.05) b.setAlpha_(1);
}
function vueIcone(badge) {
  let v = badge.superview();
  const classe = cls(ICONE);
  for (let i = 0; v && i < 6; i++, v = v.superview()) if (v.isKindOfClass_(classe)) return v;
  return null;
}
const nomDe = v => (String(v).match(/^<([^:;> ]+)/) || [])[1] || "?";
// Le badge d'une icône, où qu'il soit rangé dans sa vue
function badgeDe(vue) {
  let etage = vue.subviews();
  const vus = [];
  for (let i = 0; i < 3 && etage.length; i++) {
    const suivant = [];
    for (const v of etage) {
      const nom = nomDe(v);
      vus.push(nom);
      if (/Badge/i.test(nom)) return v;
      if (!/Image|Label/i.test(nom)) suivant.push(...v.subviews());
    }
    etage = suivant.slice(0, 20);
  }
  noter("aucun badge dans : " + vus.join(", "));
  return null;
}
function texteDe(icone) {
  for (const s of ["badgeNumberOrString", "badgeValue"]) if (connait(icone, s)) {
    const t = icone[s]();
    if (t !== null && t !== undefined && t !== 0 && String(t) !== "" && String(t) !== "0") return String(t);
  }
  return "";
}
function hexa(cle) { const h = String(pref(cle) || "").replace("#", "").trim(); return /^[0-9a-f]{6}$/i.test(h) ? rvb(h) : null; }
// Une seule couleur pour tous les badges, dossiers compris ; null : chaque app garde la sienne
const UNIES = { Rouge: "FF3B30", Orange: "FF9500", Jaune: "FFCC00", Vert: "34C759", Turquoise: "30B0C7", Bleu: "007AFF", Violet: "AF52DE", Rose: "FF2D78", Gris: "8E8E93", Noir: "1C1C1E", Blanc: "FFFFFF" };
// les noms anglais des réglages ; les anciens noms français restent compris
const ANGLAIS = { Red: "Rouge", Yellow: "Jaune", Green: "Vert", Teal: "Turquoise", Blue: "Bleu", Purple: "Violet", Pink: "Rose", Gray: "Gris", Black: "Noir", White: "Blanc", Custom: "Personnalisée" };
function couleurUnique() {
  const brut = String(pref("unique") || "").split(" · ")[0], choix = ANGLAIS[brut] || brut;
  return choix === "Personnalisée" ? hexa("couleurUnique") : UNIES[choix] ? rvb(UNIES[choix]) : null;
}
// null : garder le rouge
function couleurPour(vue) {
  const icone = vue.icon(), app = connait(icone, "application") ? icone.application() : null;
  if (!app) return pref("dossiers") && icone ? rvb("5E6AD2") : null;
  const id = String(app.bundleIdentifier());
  const c = CONNUES[id] || CONNUES[Object.keys(CONNUES).find(k => id.startsWith(k + "."))]
    || (connait(icone, "displayName") ? NOMS[simple(String(icone.displayName()))] : null);
  return c ? rvb(c) : null;
}
// ======== les mots ========
// [notification, notifications, message, messages, mail, mails, appel, appels] ; abrégés là où le pluriel est compliqué
const MOTS = {
  fr: "notif|notifs|message|messages|mail|mails|appel|appels", en: "alert|alerts|message|messages|mail|mails|call|calls", es: "aviso|avisos|mensaje|mensajes|correo|correos|llamada|llamadas",
  de: "Hinweis|Hinweise|Nachricht|Nachrichten|Mail|Mails|Anruf|Anrufe", it: "avviso|avvisi|messaggio|messaggi|mail|mail|chiamata|chiamate", pt: "aviso|avisos|mensagem|mensagens|e-mail|e-mails|chamada|chamadas",
  nl: "melding|meldingen|bericht|berichten|mail|mails|oproep|oproepen", pl: "powiad.|powiad.|wiad.|wiad.|mail|maile|poł.|poł.", tr: "bildirim|bildirim|mesaj|mesaj|posta|posta|arama|arama",
  ru: "увед.|увед.|сообщ.|сообщ.|письмо|писем|звонок|звон.", uk: "спов.|спов.|повід.|повід.|лист|лист.|дзвінок|дзв.", ar: "إشعار|إشعارات|رسالة|رسائل|بريد|بريد|مكالمة|مكالمات",
  vi: "thông báo|thông báo|tin nhắn|tin nhắn|thư|thư|cuộc gọi|cuộc gọi", zh: "条通知|条通知|条消息|条消息|封邮件|封邮件|个来电|个来电", "zh-Hant": "則通知|則通知|則訊息|則訊息|封郵件|封郵件|通來電|通來電",
  ja: "件の通知|件の通知|件のメッセージ|件のメッセージ|件のメール|件のメール|件の着信|件の着信", ko: "개 알림|개 알림|개 메시지|개 메시지|통 메일|통 메일|통 전화|통 전화"
};
function langue() {
  for (const l of cls("NSLocale").preferredLanguages() || []) {
    const t = String(l);
    if (/^zh/.test(t)) return /Hant|TW|HK|MO/.test(t) ? "zh-Hant" : "zh";
    if (MOTS[t.slice(0, 2)]) return t.slice(0, 2);
  }
  return "en";
}
const MESSAGES = /MobileSMS|WhatsApp|Messenger|Telegra|discord|signal|picaboo|viber|slack|jp\.naver\.line/i, MAILS = /mobilemail|Gmail|Outlook|protonmail|yahoo.*mail|sparkmail|airmail/i, APPELS = /mobilephone|facetime/i;
function phrase(icone, texte) {
  const style = String(pref("texte")).split(" · ")[0];
  if (style === "3") return texte;
  if (/^(Nom|Name) /.test(style)) return (connait(icone, "displayName") ? String(icone.displayName()) : "") + " (" + texte + ")";
  const app = connait(icone, "application") ? icone.application() : null, id = app ? String(app.bundleIdentifier()) : "";
  const l = langue(), m = MOTS[l].split("|"), g = MESSAGES.test(id) ? 2 : MAILS.test(id) ? 4 : APPELS.test(id) ? 6 : 0, n = Number(String(texte).replace(/\D/g, ""));
  return texte + (/^(zh|zh-Hant|ja|ko)$/.test(l) ? "" : " ") + m[g + (n > 1 ? 1 : 0)];
}

// ======== les noms ========
const enPoint = () => /^Dot/.test(pref("style"));
const enBarre = () => /^Bar/.test(pref("style"));
const listeDe = vue => { for (let v = vue.superview(), i = 0; v && i < 4; v = v.superview(), i++) if (connait(v, "iconLocation")) return String(v.iconLocation() || ""); return connait(vue, "iconLocation") ? String(vue.iconLocation() || "") : ""; };
const PAGES = /^SBIconLocation(Root|Folder)/, DOCK = /Dock(Suggestions)?$/;
const caches = {};                                         // les vues dont on a caché le nom, pour ne rendre que ceux-là
const adresse = v => (String(v).match(/0x[0-9a-f]+/i) || [])[0] || "";
function nom(vue, lieu, oui) {
  if (!connait(vue, "setLabelHidden:") || !connait(vue, "isLabelHidden")) { noter("noms : pas de réglage dans cette version d'iOS"); return; }
  const a = adresse(vue);
  if (oui && PAGES.test(lieu)) { if (!vue.isLabelHidden()) { vue.setLabelHidden_(true); caches[a] = true; noms++; } }
  else if (caches[a]) { delete caches[a]; vue.setLabelHidden_(false); }
}

// ======== l'étiquette, ou la barre ========
// Le nom écrit par iOS sous l'icône : [milieu x, milieu y, largeur]
function place(vue) {
  let nom = connait(vue, "labelView") ? vue.labelView() : null;
  if (!nom) nom = vue.subviews().find(v => /Label/.test(nomDe(v)) && v.tag() !== PASTILLE) || null;
  if (nom) { const r = nom.convertRect_toView_(nom.bounds(), vue); if (r[2] > 2 && r[3] > 2) return [r[0] + r[2] / 2, r[1] + r[3] / 2, r[2]]; }
  const image = connait(vue, "_iconImageView") ? vue._iconImageView() : null;
  if (!image) { noter("nom introuvable dans : " + vue.subviews().map(nomDe).join(", ")); return null; }
  const f = image.frame();
  return [f[0] + f[2] / 2, f[1] + f[3] + 12, 0];
}
// La barre, aux proportions de l'icône : [x, y, largeur, hauteur]
function placeBarre(vue) {
  const image = connait(vue, "_iconImageView") ? vue._iconImageView() : null;
  if (!image) { noter("icône introuvable dans : " + vue.subviews().map(nomDe).join(", ")); return null; }
  const f = image.convertRect_toView_(image.bounds(), vue), t = Math.min(200, Math.max(50, Number(pref("taille")) || 100)) / 100, u = f[2] / 60;
  const l = Math.min(f[2], 26 * u * t), h = Math.max(3, 6 * u * Math.sqrt(t));
  return [f[0] + (f[2] - l) / 2, f[1] + f[3] + 4.5 * u, l, h];
}
// Le point, juste devant le nom écrit par iOS : [x, y, largeur, hauteur]
let mesure = null;
function placePoint(vue, icone) {
  const ou = place(vue);
  if (!ou) return null;
  // la vue du nom peut être plus large que le texte : on mesure le texte
  mesure = mesure || cls("UILabel").alloc().init();
  mesure.setFont_(cls("UIFont").call("systemFontOfSize:weight:", 12, 0));
  mesure.setText_(connait(icone, "displayName") ? String(icone.displayName() || "") : "");
  const texte = Number(mesure.intrinsicContentSize()[0]) || 0, l = ou[2] > 2 && texte > 2 ? Math.min(ou[2], texte) : Math.max(ou[2], texte);
  const d = 8 * Math.min(200, Math.max(50, Number(pref("taille")) || 100)) / 100;
  const r = [ou[0] - l / 2 - d - 3, ou[1] - d / 2, d, d];
  noter("premier point : " + r.map(x => x.toFixed(1)).join(", ") + " - nom " + ou.map(x => x.toFixed(1)).join(", ") + " - texte " + texte.toFixed(1));
  return r;
}
function colorer(badge, connue) {
  const vue = connue || vueIcone(badge);
  if (!vue) { noter("badge sans icône : " + nomDe(badge)); return; }
  // L'étiquette va où iOS écrit un nom : pages d'accueil et dossiers. La barre va aussi dans le dock. Ailleurs, le badge reste.
  const lieu = listeDe(vue), point = enPoint(), barre = enBarre() || point, icone = vue.icon(), texte = icone ? texteDe(icone) : "";
  const dossier = !icone || !connait(icone, "application") || !icone.application();
  if (!(PAGES.test(lieu) || (barre && !point && DOCK.test(lieu) && pref("dock"))) || !texte || (dossier && !pref("dossiers"))) {
    enlever(vue);
    if (badge && texte && badge.alpha() < 0.05) badge.setAlpha_(1);      // un badge caché ailleurs, puis réutilisé ici par iOS
    return;
  }
  const ou = point ? placePoint(vue, icone) : barre ? placeBarre(vue) : place(vue);
  if (!ou) { enlever(vue); return; }
  const unie = couleurUnique(), propre = couleurPour(vue) || rvb("FF3B30");
  const c = unie || (barre ? propre : lisible(propre)), mot = barre ? "" : phrase(icone, texte);
  let p = vue.viewWithTag_(PASTILLE);
  if (!p) {
    p = cls("UIView").alloc().init();
    p.setTag_(PASTILLE);
    p.setUserInteractionEnabled_(false);
    p.setClipsToBounds_(true);
    const e = cls("UILabel").alloc().init();
    e.setTag_(CHIFFRE);
    e.setTextAlignment_(1);
    e.setAdjustsFontSizeToFitWidth_(true);
    e.setMinimumScaleFactor_(0.7);
    p.addSubview_(e);
    whenGone(p, "removeFromSuperview", 0);
    vue.addSubview_(p);
  }
  if (badge && badge.alpha() > 0.05) badge.setAlpha_(0);
  const cle = [barre ? "barre" : "nom", unie ? 1 : 0, c.map(x => Math.round(x * 255)).join(), mot, ou.map(x => x.toFixed(1)).join()].join("|");
  if (String(p.accessibilityIdentifier()) === cle) return;
  const e = p.viewWithTag_(CHIFFRE);
  e.setHidden_(barre);
  p.setBackgroundColor_(cls("UIColor").call("colorWithRed:green:blue:alpha:", c[0], c[1], c[2], 1));
  p.setAccessibilityIdentifier_(cle);
  faits++;
  if (barre) { p.setFrame_(ou); p.layer().setCornerRadius_(ou[3] / 2); return; }
  const H = 17, noir = unie && clarte(c) > 0.5;
  e.setFont_(cls("UIFont").call("systemFontOfSize:weight:", 11.5, 0.3));
  e.setText_(mot);
  // assez large pour couvrir le nom, sans toucher l'étiquette voisine
  const l = Math.min(94, Math.max(Math.ceil(e.intrinsicContentSize()[0]) + 14, ou[2] + 6, 26));
  p.setFrame_([ou[0] - l / 2, ou[1] - H / 2, l, H]);
  p.layer().setCornerRadius_(H / 2);
  e.setFrame_([6, 0, l - 12, H]);
  e.setTextColor_(noir ? cls("UIColor").blackColor() : cls("UIColor").whiteColor());
}
// Rien n'est fait pendant qu'iOS dessine : les badges sont notés, puis colorés quelques-uns à la fois.
let file = [], prevu = false, faits = 0, noms = 0;
function suite() {
  prevu = false;
  if (!actif) { file = []; return; }
  for (const [objet, estIcone] of file.splice(0, 10)) try {
    if (!objet.window()) continue;
    if (!estIcone) { colorer(objet); continue; }
    nom(objet, listeDe(objet), enBarre());
    const icone = objet.icon();
    if (!icone || !texteDe(icone)) { enlever(objet); continue; }
    colorer(badgeDe(objet), objet);
  } catch (e) { noter("badge : " + e); }
  if (file.length) prevoir(0.08);
}
function prevoir(delai) { if (!prevu) { prevu = true; after(delai, suite); } }
function plusTard(objet, estIcone) { if (file.length < 400) file.push([objet, estIcone]); prevoir(0.15); }
// Toutes les icônes affichées qui portent un badge
function tout() {
  if (!actif) return;
  const classe = cls(ICONE);
  let n = 0;
  for (const liste of views("SBIconListView")) try {
    for (const v of liste.subviews()) if (v.isKindOfClass_(classe)) { plusTard(v, true); n++; }
  } catch (e) { noter("liste : " + e); }
  return n;
}
function demarrer() {
  const a = hook(BADGE, "layoutSubviews", (badge, orig) => { orig(); if (actif) plusTard(badge, false); });
  // appelé quand le badge apparaît, change ou disparaît
  const b = hook(ICONE, "setIcon:", (vue, orig) => { orig(); if (actif) plusTard(vue, true); });
  log("LabelBadge : crochets", a, b, "- icônes", tout());
  after(6, () => log("LabelBadge : étiquettes ou barres posées", faits, "- noms cachés", noms));
  every(a ? 5 : 2, tout);                                   // iOS remet parfois un badge ou en retire un sans prévenir
}
onPrefs(tout);
onSwitch(etat => {
  actif = etat; avertis = {};
  if (etat) { tout(); return; }
  const classe = cls(ICONE);
  for (const liste of views("SBIconListView")) for (const v of liste.subviews()) try { if (v.isKindOfClass_(classe)) { enlever(v); nom(v, listeDe(v), false); } } catch (e) { noter("retour : " + e); }
});
log("LabelBadge 1.4 : départ dans 4 secondes");
after(4, demarrer);                                       // laisse l'injection se terminer

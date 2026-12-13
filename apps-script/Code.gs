const TZ = 'Europe/Paris';
const PROP_KEY = 'APP_ACCESS_KEY';
const PROP_REPORT = 'LATEST_REPORT_JSON';

function installDailyBriefing() {
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty(PROP_KEY);
  if (!key) {
    key = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty(PROP_KEY, key);
    console.log('Clé de liaison à saisir dans Assistant quotidien : ' + key);
  }
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'generateDailyBriefing')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('generateDailyBriefing')
    .timeBased().everyDays(1).atHour(6).nearMinute(30).inTimezone(TZ).create();
  generateDailyBriefing();
  console.log('Bilan quotidien configuré. L’exécution est planifiée autour de 6 h 30.');
}

function generateDailyBriefing() {
  const now = new Date();
  const start = new Date(Utilities.formatDate(now, TZ, 'yyyy/MM/dd') + ' 00:00:00');
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  const cal = CalendarApp.getDefaultCalendar();
  const events = cal.getEvents(start, end).map(e => ({
    title: e.getTitle() || 'Événement sans titre',
    start: Utilities.formatDate(e.getStartTime(), TZ, 'HH:mm'),
    end: Utilities.formatDate(e.getEndTime(), TZ, 'HH:mm'),
    allDay: e.isAllDayEvent()
  }));
  const threads = GmailApp.search('in:inbox newer_than:3d -in:spam -in:trash', 0, 20);
  const mails = threads.flatMap(t => t.getMessages().slice(-1).map(m => {
    const subject = m.getSubject() || '(sans objet)';
    const urgent = /urgent|urgence|échéance|date limite|expir|à signer|paiement|réparation/i.test(subject);
    return {
      subject, sender: m.getFrom(), date: Utilities.formatDate(m.getDate(), TZ, 'dd/MM HH:mm'),
      unread: m.isUnread(), priority: urgent ? 'urgent' : (m.isUnread() ? 'à traiter' : 'à lire plus tard')
    };
  })).slice(0, 20);
  const report = {
    generatedAt: Utilities.formatDate(now, TZ, "yyyy-MM-dd'T'HH:mm:ss"),
    date: Utilities.formatDate(now, TZ, 'EEEE d MMMM'),
    events, mails,
    renovation: [
      'Placo signalé en cours dans les deux chambres et le futur bureau ; avancement à confirmer.',
      'Réception des fenêtres des deux chambres à confirmer.',
      'Futur bureau : l’ouverture vers la salle de bain est nécessaire avant finition.',
      'Restent à traiter : salle de bain, cuisine, salon, sas et toilettes.'
    ]
  };
  PropertiesService.getScriptProperties().setProperty(PROP_REPORT, JSON.stringify(report));
  return report;
}

function doGet(e) {
  const props = PropertiesService.getScriptProperties();
  const expected = props.getProperty(PROP_KEY);
  const given = String(e && e.parameter && e.parameter.key || '');
  if (!expected || !given || !constantTimeEqual_(expected, given)) {
    return ContentService.createTextOutput('{"error":"unauthorized"}')
      .setMimeType(ContentService.MimeType.JSON);
  }
  let report = props.getProperty(PROP_REPORT);
  if (!report) report = JSON.stringify(generateDailyBriefing());
  const callback = String(e.parameter.callback || '');
  if (callback) {
    if (!/^[A-Za-z_$][\w$]{0,80}$/.test(callback)) {
      return ContentService.createTextOutput('/* invalid callback */')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
    return ContentService.createTextOutput(callback + '(' + report + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(report).setMimeType(ContentService.MimeType.JSON);
}

function constantTimeEqual_(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

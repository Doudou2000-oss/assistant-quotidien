(() => {
  const STORE_URL = 'aq_daily_endpoint';
  const STORE_KEY = 'aq_daily_key';

  function frenchDate(value) {
    const day = String(value || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return 'AUJOURD’HUI';
    return new Intl.DateTimeFormat('fr-FR', {
      weekday: 'long', day: 'numeric', month: 'long'
    }).format(new Date(day + 'T12:00:00')).toLocaleUpperCase('fr-FR');
  }

  function clockMinutes(value) {
    const match = String(value || '').match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return null;
    const h = Number(match[1]), m = Number(match[2]);
    return h < 24 && m < 60 ? h * 60 + m : null;
  }

  function mailReason(mail) {
    if (mail.reason) return mail.reason;
    if (mail.priority === 'urgent') return 'urgence ou échéance repérée dans l’objet';
    if (mail.unread) return 'message non lu';
    return 'message lu, aucune urgence évidente repérée dans l’objet';
  }

  function buildReport(data) {
    const lines = ['BILAN DU ' + frenchDate(data.generatedAt), '', 'AGENDA'];
    const events = Array.isArray(data.events) ? data.events : [];
    if (!events.length) {
      lines.push('Aucun rendez-vous : aucun créneau occupé n’est signalé dans l’agenda.');
    } else {
      events.forEach(event => lines.push(
        event.allDay ? 'Toute la journée — ' + event.title :
          event.start + '–' + event.end + ' — ' + event.title
      ));
      const timed = events.map(event => ({
        start: clockMinutes(event.start),
        end: clockMinutes(event.end),
        title: event.title
      })).filter(event => event.start !== null && event.end !== null && event.end > event.start)
        .sort((a, b) => a.start - b.start);
      const conflicts = [];
      let latest = null;
      timed.forEach(event => {
        if (latest && event.start < latest.end) {
          conflicts.push(event.start + ' · chevauchement entre « ' + latest.title + ' » et « ' + event.title + ' »');
        }
        if (!latest || event.end > latest.end) latest = event;
      });
      if (conflicts.length) lines.push('Conflits à vérifier : ' + conflicts.join('; ') + '.');
      const free = [];
      for (let i = 1; i < timed.length; i++) {
        if (timed[i].start > timed[i - 1].end) {
          const show = n => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
          free.push(show(timed[i - 1].end) + '–' + show(timed[i].start));
        }
      }
      if (free.length) lines.push('Temps libres entre rendez-vous : ' + free.join(', ') + '.');
      if (!timed.length) lines.push('Aucun horaire précis à comparer.');
    }

    lines.push('', 'GMAIL');
    const mails = Array.isArray(data.mails) ? data.mails : [];
    if (mails.length) {
      mails.forEach(mail => lines.push(
        mail.priority + ' : ' + mail.subject + ' — ' + mail.sender + ' — reçu ' + mail.date +
        ' — motif : ' + mailReason(mail)
      ));
      lines.push('Classement basé sur l’objet et le statut lu/non lu ; le contenu des messages n’est pas lu.');
    } else {
      lines.push('Aucun message récent repéré dans la boîte de réception.');
    }

    lines.push('', 'RÉNOVATION');
    (Array.isArray(data.renovation) ? data.renovation : []).forEach(item => lines.push(item));
    lines.push('', 'Mis à jour le ' + String(data.generatedAt || '').replace('T', ' à '));
    return lines.join('\n');
  }

  function addPanel() {
    const page = document.getElementById('page-connections');
    if (!page || document.getElementById('daily-bridge')) return;
    const panel = document.createElement('div');
    panel.className = 'surface';
    panel.id = 'daily-bridge';
    panel.innerHTML = '<h3>Bilan automatique du matin</h3><p class="small">Le bilan est préparé chaque matin par ton script Google privé et apparaît ici à l’ouverture de l’application.</p><label for="daily-endpoint">URL de l’application Web Apps Script</label><input id="daily-endpoint" type="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec"><label for="daily-key" style="margin-top:10px">Clé privée de liaison</label><input id="daily-key" type="password" autocomplete="off" placeholder="Clé générée lors de l’installation"><div class="connection-actions"><button class="btn" id="daily-save">Enregistrer et charger le bilan</button><button class="btn secondary" id="daily-reload">Actualiser</button></div><p id="daily-status" class="connection-status" role="status" aria-live="polite"></p>';
    page.insertBefore(panel, page.children[1] || null);
    document.getElementById('daily-endpoint').value = localStorage.getItem(STORE_URL) || '';
    document.getElementById('daily-key').value = localStorage.getItem(STORE_KEY) || '';
    document.getElementById('daily-save').addEventListener('click', () => {
      localStorage.setItem(STORE_URL, document.getElementById('daily-endpoint').value.trim());
      localStorage.setItem(STORE_KEY, document.getElementById('daily-key').value.trim());
      loadReport();
    });
    document.getElementById('daily-reload').addEventListener('click', loadReport);
  }

  function loadReport() {
    const endpoint = localStorage.getItem(STORE_URL);
    const key = localStorage.getItem(STORE_KEY);
    const status = document.getElementById('daily-status');
    if (!endpoint || !key) {
      if (status) status.textContent = 'Installe Apps Script puis renseigne son URL et sa clé ici.';
      return;
    }
    if (status) status.textContent = 'Chargement du bilan…';
    const callback = 'aqDailyCallback_' + Math.random().toString(36).slice(2);
    const script = document.createElement('script');
    const cleanup = () => { delete window[callback]; script.remove(); };
    window[callback] = data => {
      cleanup();
      if (data.error) {
        status.textContent = 'Accès refusé : vérifie la clé et l’URL.';
        return;
      }
      const output = document.getElementById('brief-output');
      if (output) output.textContent = buildReport(data);
      const dateInput = document.getElementById('brief-date');
      if (dateInput) dateInput.value = String(data.generatedAt || '').slice(0, 10);
      if (status) status.textContent = 'Bilan reçu. Génération quotidienne autour de 6 h 30 (heure de Paris).';
    };
    script.onerror = () => {
      cleanup();
      if (status) status.textContent = 'Impossible de joindre Apps Script. Vérifie le déploiement et la connexion.';
    };
    const separator = endpoint.includes('?') ? '&' : '?';
    script.src = endpoint + separator + 'key=' + encodeURIComponent(key) + '&callback=' + callback;
    document.head.appendChild(script);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addPanel, { once: true });
  } else addPanel();
  window.addEventListener('load', () => {
    if (localStorage.getItem(STORE_URL) && localStorage.getItem(STORE_KEY)) loadReport();
  }, { once: true });
})();

(() => {
  const STORE_URL = 'aq_daily_endpoint';
  const STORE_KEY = 'aq_daily_key';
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
    if (!endpoint || !key) { if (status) status.textContent = 'Installe Apps Script puis renseigne son URL et sa clé ici.'; return; }
    if (status) status.textContent = 'Chargement du bilan…';
    const callback = 'aqDailyCallback_' + Math.random().toString(36).slice(2);
    const script = document.createElement('script');
    const cleanup = () => { delete window[callback]; script.remove(); };
    window[callback] = data => {
      cleanup();
      if (data.error) { status.textContent = 'Accès refusé : vérifie la clé et l’URL.'; return; }
      const lines = ['BILAN DU ' + data.date.toLocaleUpperCase(), '', 'AGENDA',
        ...(data.events.length ? data.events.map(e => e.allDay ? 'Toute la journée — ' + e.title : e.start + '–' + e.end + ' — ' + e.title) : ['Aucun rendez-vous dans l’agenda.']),
        '', 'GMAIL', ...(data.mails.length ? data.mails.map(m => m.priority + ' : ' + m.subject + ' — ' + m.sender + ' — reçu ' + m.date) : ['Aucun message récent repéré.']),
        '', 'RÉNOVATION', ...data.renovation, '', 'Mis à jour le ' + data.generatedAt.replace('T', ' à ')].join('\n');
      const output = document.getElementById('brief-output');
      if (output) output.textContent = lines;
      const dateInput = document.getElementById('brief-date');
      if (dateInput) dateInput.value = data.generatedAt.slice(0, 10);
      if (status) status.textContent = 'Bilan reçu. Génération quotidienne autour de 6 h 30 (heure de Paris).';
    };
    script.onerror = () => { cleanup(); if (status) status.textContent = 'Impossible de joindre Apps Script. Vérifie le déploiement et la connexion.'; };
    const separator = endpoint.includes('?') ? '&' : '?';
    script.src = endpoint + separator + 'key=' + encodeURIComponent(key) + '&callback=' + callback;
    document.head.appendChild(script);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addPanel, {once:true}); else addPanel();
  window.addEventListener('load', () => { if (localStorage.getItem(STORE_URL) && localStorage.getItem(STORE_KEY)) loadReport(); }, {once:true});
})();

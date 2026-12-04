/*
  Ontmoet de Oudegracht — beheeromgeving (CMS)
  Voor medewerkers van Het Utrechts Archief: teksten, beelden, film, momenten en plekken aanpassen
  zonder technische kennis. Alles wordt pas zichtbaar in de app na "Wijzigingen opslaan".
*/
(function () {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const round6 = (n) => Math.round(n * 1e6) / 1e6;
  const mediaUrl = (u) => (/^(https?:)?\/\//.test(u) || String(u).startsWith('/') ? u : `../${u}`);

  // 64.5 -> "1:04.5"
  function fmt(sec) {
    const s = Math.round(Math.max(0, Number(sec) || 0) * 10) / 10;
    const m = Math.floor(s / 60);
    const r = Math.round((s - m * 60) * 10) / 10;
    const rs = Number.isInteger(r) ? String(r) : r.toFixed(1);
    return `${m}:${r < 10 ? '0' : ''}${rs}`;
  }
  // "1:04", "1:04.5", "64" -> seconden
  function parseTime(value) {
    const s = String(value).trim().replace(',', '.');
    if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
    const m = s.match(/^(\d+):(\d{1,2}(?:\.\d+)?)$/);
    return m && Number(m[2]) < 60 ? Number(m[1]) * 60 + Number(m[2]) : NaN;
  }

  const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
  function setPath(obj, path, value) {
    const keys = path.split('.');
    let o = obj;
    keys.slice(0, -1).forEach((k) => {
      if (o[k] == null || typeof o[k] !== 'object') o[k] = {};
      o = o[k];
    });
    o[keys[keys.length - 1]] = value;
  }

  let uidCounter = 0;
  const uid = () => `f${++uidCounter}`;

  const state = {
    content: null,
    saved: '',
    selected: 'general',
    map: null,
    marker: null,
    defaultPassword: false,
    username: '',
    filmDuration: null, // lengte van de film in seconden, zodra die bekend is
  };
  const isDirty = () => Boolean(state.content) && JSON.stringify(state.content) !== state.saved;
  const sortedStops = () => [...state.content.stops].sort((a, b) => a.time - b.time);
  const currentStop = () => state.content.stops.find((s) => s.id === state.selected);
  // Ligt het moment van deze plek na het einde van de film? (bijvoorbeeld na het uploaden van een kortere film)
  const afterFilm = (stop) => Boolean(state.filmDuration) && stop.time > state.filmDuration;

  /* ================================================================== */
  /* Server                                                             */
  /* ================================================================== */

  // Alle verzoeken gaan naar api.php, met de actie in het adres (werkt in XAMPP, op elke PHP-server en lokaal).
  const endpoint = (action, params = {}) => `../api.php?${new URLSearchParams({ action, ...params })}`;

  async function api(url, options = {}) {
    const opts = { credentials: 'same-origin', ...options };
    if (opts.body && typeof opts.body !== 'string') {
      opts.body = JSON.stringify(opts.body);
      opts.headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
    }
    const res = await fetch(url, opts);
    let data = null;
    try { data = await res.json(); } catch (err) { /* geen JSON */ }
    if (res.status === 401 && !url.includes('action=login')) {
      showLogin('Je bent uitgelogd. Log opnieuw in; je wijzigingen staan nog klaar.');
      throw Object.assign(new Error('Niet ingelogd'), { auth: true });
    }
    if (!res.ok) {
      throw Object.assign(new Error((data && data.error) || 'Er ging iets mis. Probeer het opnieuw.'), { details: data && data.details });
    }
    return data;
  }

  // Uploaden in delen van 2 MB: zo werkt ook een grote film met de standaardinstellingen van PHP.
  const CHUNK_BYTES = 2 * 1024 * 1024;

  async function upload(file, onProgress) {
    if (!file.size) throw new Error('Het bestand is leeg.');
    const type = file.type || 'application/octet-stream';
    const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
    let offset = 0;
    let data = null;
    while (offset < file.size) {
      const part = file.slice(offset, offset + CHUNK_BYTES);
      const url = endpoint('upload', { name: file.name, id, offset, total: file.size });
      data = await sendPart(url, part, type, (loaded) => { if (onProgress) onProgress((offset + loaded) / file.size); });
      offset += part.size;
    }
    return data;
  }

  function sendPart(url, blob, type, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url);
      xhr.setRequestHeader('Content-Type', type);
      xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded); };
      xhr.onload = () => {
        let data = {};
        try { data = JSON.parse(xhr.responseText); } catch (err) { /* leeg */ }
        if (xhr.status === 401) {
          showLogin('Je bent uitgelogd. Log opnieuw in en probeer het uploaden nog eens.');
          reject(Object.assign(new Error('Niet ingelogd'), { auth: true }));
        } else if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new Error(data.error || 'Uploaden is mislukt.'));
      };
      xhr.onerror = () => reject(new Error('Uploaden is mislukt. Controleer de verbinding en probeer het opnieuw.'));
      xhr.send(blob);
    });
  }

  /* ================================================================== */
  /* Inloggen                                                           */
  /* ================================================================== */

  function showLogin(message) {
    $('#cms').hidden = true;
    $('#login').hidden = false;
    if (message) $('#loginIntro').textContent = message;
    $('#password').value = '';
    ($('#username').value ? $('#password') : $('#username')).focus();
  }

  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = $('#username').value.trim();
    const password = $('#password').value;
    $('#loginError').textContent = '';
    $('#username').removeAttribute('aria-invalid');
    $('#password').removeAttribute('aria-invalid');
    if (!username || !password) {
      $('#loginError').textContent = 'Vul je gebruikersnaam en wachtwoord in.';
      (username ? $('#password') : $('#username')).setAttribute('aria-invalid', 'true');
      return;
    }
    $('#loginButton').disabled = true;
    try {
      const res = await api(endpoint('login'), { method: 'POST', body: { username, password } });
      state.defaultPassword = Boolean(res && res.defaultPassword);
      state.username = (res && res.username) || username;
      await openCms();
    } catch (err) {
      $('#loginError').textContent = err.message;
      $('#password').setAttribute('aria-invalid', 'true');
    } finally {
      $('#loginButton').disabled = false;
    }
  });

  async function openCms() {
    if (!state.content) {
      state.content = await api(endpoint('content'));
      state.saved = JSON.stringify(state.content);
    }
    $('#login').hidden = true;
    $('#cms').hidden = false;
    $('#notice').hidden = !state.defaultPassword;
    $('#cmsUser').textContent = state.username ? `Ingelogd als ${state.username}` : '';
    renderAll();
  }

  // Vanuit de melding over het standaardwachtwoord meteen naar 'Je wachtwoord wijzigen'
  $('#noticeLink').addEventListener('click', () => {
    state.selected = 'general';
    renderNav();
    renderEditor();
    $('#h-password').scrollIntoView({ block: 'start' });
    $('#pwCurrent').focus({ preventScroll: true });
  });

  $('#logoutButton').addEventListener('click', async (e) => {
    if (isDirty() && !confirmTwice(e.currentTarget, 'Niet opgeslagen! Nogmaals = toch uitloggen')) return;
    try { await api(endpoint('logout'), { method: 'POST' }); } catch (err) { /* toch uitloggen */ }
    state.content = null;
    state.saved = '';
    showLogin('Je bent uitgelogd.');
  });

  /* ================================================================== */
  /* Opslaan                                                            */
  /* ================================================================== */

  // Een veld met een ongeldige waarde telt ook als 'nog niet opgeslagen'
  const hasInvalidFields = () => document.querySelector('#editor [aria-invalid="true"]') !== null;

  function updateSaveButton() {
    const b = $('#saveButton');
    const dirty = isDirty() || hasInvalidFields();
    b.disabled = !dirty;
    b.textContent = dirty ? 'Wijzigingen opslaan' : 'Alles opgeslagen';
  }
  const changed = () => updateSaveButton();

  async function save() {
    if (!isDirty() && !hasInvalidFields()) return;
    // Eerst de velden op deze pagina die nog niet kloppen (rood omlijnd), met hun naam
    const invalid = [...document.querySelectorAll('#editor [aria-invalid="true"]')];
    if (invalid.length) {
      const names = invalid.map((f) => {
        const label = f.id && document.querySelector(`label[for="${f.id}"]`);
        return `${label ? label.textContent.replace(/\s+/g, ' ').trim() : 'Een veld'}: vul een geldige waarde in.`;
      });
      showMessages('Er staan nog velden met een ongeldige waarde (rood omlijnd).', names);
      invalid[0].focus();
      return;
    }
    const b = $('#saveButton');
    b.disabled = true;
    b.textContent = 'Bezig met opslaan…';
    clearMessages();
    try {
      const res = await api(endpoint('content'), { method: 'PUT', body: state.content });
      state.content = res.content;
      state.saved = JSON.stringify(state.content);
      if (state.selected !== 'general' && !currentStop()) state.selected = 'general';
      renderNav();
      if (state.selected === 'general') loadBackups(); // de lijst met eerdere versies bijwerken
      toast('Opgeslagen. De app laat de wijzigingen zien zodra hij terug is op het wachtscherm.');
    } catch (err) {
      if (!err.auth) showMessages(err.message, err.details);
    } finally {
      updateSaveButton();
    }
  }
  $('#saveButton').addEventListener('click', save);
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      save();
    }
  });
  window.addEventListener('beforeunload', (e) => {
    if (!isDirty() && !hasInvalidFields()) return;
    e.preventDefault();
    e.returnValue = '';
  });

  /* ================================================================== */
  /* Meldingen                                                          */
  /* ================================================================== */

  function showMessages(message, details) {
    const list = (details || []).map((d) => `<li>${esc(d)}</li>`).join('');
    $('#messages').innerHTML = `<h2>${esc(message)}</h2>${list ? `<ul>${list}</ul>` : ''}`;
    $('#main').scrollTop = 0;
  }
  function clearMessages() { $('#messages').innerHTML = ''; }

  let toastTimer = 0;
  function toast(text) {
    const t = $('#toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 6000);
  }

  function confirmTwice(button, text) {
    if (button.classList.contains('is-confirm')) return true;
    const original = button.textContent;
    button.classList.add('is-confirm');
    button.textContent = text;
    setTimeout(() => {
      button.classList.remove('is-confirm');
      button.textContent = original;
    }, 4000);
    return false;
  }

  /* ================================================================== */
  /* Opbouw van de pagina                                               */
  /* ================================================================== */

  function renderAll() {
    renderNav();
    renderEditor();
    updateSaveButton();
  }

  /* De lengte van de film opzoeken, om te waarschuwen voor een moment na het einde */
  let filmProbe = null;
  function learnFilmDuration() {
    const src = state.content && state.content.settings.video;
    if (!src || (filmProbe && filmProbe.dataset.film === src)) return;
    state.filmDuration = null;
    filmProbe = document.createElement('video');
    filmProbe.preload = 'metadata';
    filmProbe.muted = true;
    filmProbe.dataset.film = src;
    const probe = filmProbe;
    probe.addEventListener('loadedmetadata', () => {
      if (probe !== filmProbe || !Number.isFinite(probe.duration) || probe.duration <= 0) return;
      state.filmDuration = probe.duration;
      renderNav();
      updateMomentWarning();
    });
    probe.src = mediaUrl(src);
  }

  function momentWarningText() {
    return `Dit moment ligt na het einde van de film (de film duurt ${fmt(Math.floor(state.filmDuration))}). Kies een moment binnen de film.`;
  }

  function updateMomentWarning() {
    const el = $('#momentWarning');
    const stop = currentStop();
    if (!el || !stop) return;
    el.hidden = !afterFilm(stop);
    el.textContent = afterFilm(stop) ? momentWarningText() : '';
  }

  function renderNav() {
    const items = [`
      <li><button type="button" class="nav-item" data-select="general" aria-current="${state.selected === 'general'}">
        <span class="nav-code nav-code--general" aria-hidden="true">i</span>
        <span class="nav-text"><strong>Algemeen</strong><span>Introductie, film, colofon, instellingen</span></span>
      </button></li>`];
    sortedStops().forEach((s) => {
      items.push(`
      <li><button type="button" class="nav-item" data-select="${esc(s.id)}" aria-current="${state.selected === s.id}">
        <span class="nav-code ${s.kind === 'plek' ? 'nav-code--plek' : ''}" aria-hidden="true">${esc(s.code || '?')}</span>
        <span class="nav-text"><strong>${esc((s.title && s.title.nl) || 'Zonder titel')}</strong><span>${s.kind === 'brug' ? 'Brug' : 'Plek onderweg'}, ${fmt(s.time)} in de film${afterFilm(s) ? ' · <em class="nav-warn">na het einde van de film</em>' : ''}</span></span>
      </button></li>`);
    });
    $('#navList').innerHTML = items.join('');
  }

  $('#navList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-select]');
    if (!b) return;
    state.selected = b.dataset.select;
    clearMessages();
    renderNav();
    renderEditor();
    $('#main').scrollTop = 0;
    $('#main').focus({ preventScroll: true });
  });

  function renderEditor() {
    if (state.map) {
      state.map.stop(); // lopende animaties stoppen voor de kaart verdwijnt
      state.map.remove();
      state.map = null;
      state.marker = null;
    }
    if (state.selected !== 'general' && !currentStop()) state.selected = 'general';
    learnFilmDuration();
    const editor = $('#editor');
    if (state.selected === 'general') {
      editor.innerHTML = renderGeneral();
      loadBackups();
    } else {
      editor.innerHTML = renderStop(currentStop());
      initStopMap(currentStop());
    }
  }

  /* Veld-hulpjes ----------------------------------------------------- */

  function pair(obj, path, label, opts = {}) {
    const base = uid();
    const cells = ['nl', 'en'].map((lang) => {
      const id = `${base}-${lang}`;
      const value = getPath(obj, `${path}.${lang}`) || '';
      const required = opts.required && lang === 'nl';
      const invalid = required && !String(value).trim() ? ' aria-invalid="true"' : '';
      const req = required ? ' required aria-required="true"' : '';
      const control = opts.area
        ? `<textarea id="${id}" data-field="${path}.${lang}" lang="${lang}"${req}${invalid}>${esc(value)}</textarea>`
        : `<input type="text" id="${id}" data-field="${path}.${lang}" lang="${lang}" value="${esc(value)}"${req}${invalid}>`;
      const help = opts.help && lang === 'nl' ? `<small>${esc(opts.help)}</small>` : '';
      return `<div class="field"><label for="${id}">${esc(label)} <span class="lang">${lang === 'nl' ? 'NL' : 'EN'}</span>${required ? ' (verplicht)' : ''}</label>${control}${help}</div>`;
    });
    return `<div class="grid-2">${cells.join('')}</div>`;
  }

  function input(obj, path, label, opts = {}) {
    const id = uid();
    const value = getPath(obj, path);
    const type = opts.type || 'text';
    const dataType = opts.number ? ' data-type="number"' : '';
    const extra = [
      opts.min != null ? `min="${opts.min}"` : '',
      opts.max != null ? `max="${opts.max}"` : '',
      opts.step != null ? `step="${opts.step}"` : '',
      opts.maxlength ? `maxlength="${opts.maxlength}"` : '',
    ].join(' ');
    return `<div class="field"><label for="${id}">${esc(label)}</label><input type="${type}" id="${id}" data-field="${path}"${dataType} value="${esc(value == null ? '' : value)}" ${extra}>${opts.help ? `<small>${esc(opts.help)}</small>` : ''}</div>`;
  }

  /* Algemeen --------------------------------------------------------- */

  function renderGeneral() {
    const c = state.content;
    const s = c.settings;
    const m = s.map || {};
    return `
    <div class="editor" data-scope="content">
      <div class="editor-head">
        <h1>Algemeen</h1>
        <p>Instellingen voor de hele vaartocht. Kies links een plek om de tekst, beelden, het moment in de film of de plek op de kaart aan te passen.</p>
      </div>

      <section class="card" aria-labelledby="h-intro">
        <h2 id="h-intro">Introductie</h2>
        <p class="hint">Staat naast de film voordat de boot bij de eerste plek is.</p>
        ${pair(c, 'intro.title', 'Titel', { required: true })}
        ${pair(c, 'intro.text', 'Tekst', { area: true })}
      </section>

      <section class="card" aria-labelledby="h-film">
        <h2 id="h-film">De film</h2>
        <p class="hint">Upload hier de film uit 1929 (MP4). Zet daarna bij elke plek opnieuw het juiste moment, want elke film heeft zijn eigen tijden.</p>
        <video src="${esc(mediaUrl(s.video))}" controls preload="metadata" muted playsinline class="film-preview"></video>
        <p>Huidig bestand: <strong>${esc(s.video)}</strong></p>
        <div class="row">
          <button type="button" class="btn btn--secondary" data-action="pick-video">Nieuwe film uploaden</button>
          <input type="file" id="videoFile" accept="video/mp4,video/webm" hidden>
        </div>
        <div class="progress" id="videoProgress" hidden><span></span></div>
        <label class="check"><input type="checkbox" data-field="settings.videoIsPlaceholder"${s.videoIsPlaceholder ? ' checked' : ''}> Dit is nog een voorbeeldfilm (de app toont dan een melding in beeld)</label>
      </section>

      <section class="card" aria-labelledby="h-makers">
        <h2 id="h-makers">Colofon: gemaakt door</h2>
        ${pair(c, 'about.makers', 'Namen van de makers')}
      </section>

      <section class="card" aria-labelledby="h-idle">
        <h2 id="h-idle">Als niemand het scherm aanraakt</h2>
        <div class="grid-2">
          ${input(c, 'settings.idleSeconds', 'Na hoeveel seconden vraagt de app “Ben je er nog?”', { type: 'number', number: true, min: 20, max: 900 })}
          ${input(c, 'settings.idleCountdown', 'Hoeveel seconden aftellen voordat de app opnieuw begint', { type: 'number', number: true, min: 20, max: 120, help: 'Minimaal 20 seconden, zodat iedereen op tijd kan reageren.' })}
        </div>
      </section>

      <section class="card" aria-labelledby="h-map">
        <h2 id="h-map">Kaart</h2>
        <details>
          <summary>Geavanceerd: kaartlaag aanpassen</summary>
          <div class="grid-2 details-body">
            ${input(c, 'settings.map.tiles', 'Adres van de kaarttegels', { help: 'Met {z}, {x} en {y}. Standaard: OpenStreetMap.' })}
            ${input(c, 'settings.map.attribution', 'Bronvermelding van de kaart')}
            ${input(c, 'settings.map.zoom', 'Zoomniveau tijdens de vaartocht', { type: 'number', number: true, min: 15, max: 19, step: 0.25, help: 'Hoger is dichterbij. 17,5 werkt goed.' })}
          </div>
          <p class="hint details-note">${esc(m.tiles ? '' : 'Er is nu geen kaartlaag ingesteld.')}</p>
        </details>
      </section>

      <section class="card" aria-labelledby="h-backups">
        <h2 id="h-backups">Eerdere versies</h2>
        <p class="hint">Bij elke keer opslaan wordt de vorige versie bewaard. Ging er iets mis? Zet dan een eerdere versie terug.</p>
        <ul class="backups" id="backups"><li>Laden…</li></ul>
      </section>

      <section class="card" aria-labelledby="h-password">
        <h2 id="h-password">Je wachtwoord wijzigen</h2>
        <p class="hint">Kies een wachtwoord van minimaal 8 tekens. Een collega toevoegen of een vergeten wachtwoord opnieuw instellen? Zie de README.</p>
        <form id="passwordForm" class="password-form" novalidate>
          <div class="grid-3">
            <div class="field"><label for="pwCurrent">Huidig wachtwoord</label><input type="password" id="pwCurrent" autocomplete="current-password" required></div>
            <div class="field"><label for="pwNew">Nieuw wachtwoord</label><input type="password" id="pwNew" autocomplete="new-password" minlength="8" required></div>
            <div class="field"><label for="pwRepeat">Nieuw wachtwoord nog een keer</label><input type="password" id="pwRepeat" autocomplete="new-password" required></div>
          </div>
          <p class="form-error" id="pwError" role="alert"></p>
          <div><button type="submit" class="btn btn--primary" id="pwSave">Nieuw wachtwoord opslaan</button></div>
        </form>
      </section>
    </div>`;
  }

  async function loadBackups() {
    const list = $('#backups');
    if (!list) return;
    try {
      const { backups } = await api(endpoint('backups'));
      if (!backups.length) {
        list.innerHTML = '<li>Er zijn nog geen eerdere versies.</li>';
        return;
      }
      const df = new Intl.DateTimeFormat('nl-NL', { dateStyle: 'long', timeStyle: 'medium' });
      list.innerHTML = backups.map((b, i) => {
        const date = new Date(b.savedAt);
        const label = Number.isNaN(date.getTime()) ? b.name : df.format(date);
        const who = b.savedBy ? `, vervangen door ${esc(b.savedBy)}` : '';
        return `<li><span>Versie van ${esc(label)}${who}${i === 0 ? ' <strong>(vorige versie)</strong>' : ''}</span><button type="button" class="btn btn--secondary btn--small" data-action="restore" data-name="${esc(b.name)}">Zet deze versie terug</button></li>`;
      }).join('');
    } catch (err) {
      if (!err.auth) list.innerHTML = `<li>${esc(err.message)}</li>`;
    }
  }

  /* Plek ------------------------------------------------------------- */

  function renderStop(stop) {
    const settings = state.content.settings;
    const requested = (stop.requestedImages || []).length
      ? `<div class="field"><p class="label">Door Het Utrechts Archief aangewezen beelden</p>
         <small>Open een link, download het beeld in de beeldbank en voeg het hierboven toe.</small>
         <ol class="requested">${stop.requestedImages.map((u, i) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">Beeld ${i + 1} in de beeldbank</a></li>`).join('')}</ol></div>`
      : '';
    return `
    <div class="editor" data-scope="stop">
      <div class="editor-head">
        <h1>${esc(stop.code)} ${esc((stop.title && stop.title.nl) || 'Nieuwe plek')}</h1>
        <p>Dit zien bezoekers als de boot bij deze plek is. Druk bovenaan op ‘Wijzigingen opslaan’ als je klaar bent.</p>
      </div>

      <section class="card" aria-labelledby="h-basis">
        <h2 id="h-basis">Naam en soort</h2>
        <div class="grid-2">
          ${input(stop, 'code', 'Nummer', { maxlength: 6, help: 'Zoals in de lijst van het archief, bijvoorbeeld 2 of 2a.' })}
          <fieldset class="field fieldset-plain">
            <legend class="label">Soort plek</legend>
            <div class="radio-row">
              <label class="radio"><input type="radio" name="kind" value="brug" data-field="kind"${stop.kind === 'brug' ? ' checked' : ''}> Brug (vast punt)</label>
              <label class="radio"><input type="radio" name="kind" value="plek" data-field="kind"${stop.kind !== 'brug' ? ' checked' : ''}> Plek onderweg</label>
            </div>
          </fieldset>
        </div>
        ${pair(stop, 'title', 'Titel', { required: true })}
      </section>

      <section class="card" aria-labelledby="h-tekst">
        <h2 id="h-tekst">Tekst en kijkvraag</h2>
        <p class="hint">De tekst staat naast de film. Houd het kort: bezoekers lezen staand. Een lege regel begint een nieuwe alinea.</p>
        ${pair(stop, 'text', 'Tekst', { area: true })}
        ${pair(stop, 'question', 'Kijkvraag voor kinderen', { help: 'Verschijnt 12 seconden over de film, bijvoorbeeld: Zie jij de Domtoren?' })}
      </section>

      <section class="card" aria-labelledby="h-moment">
        <h2 id="h-moment">Moment in de film</h2>
        <p class="hint">Speel de film af en druk op ‘Gebruik dit moment’ zodra de boot bij deze plek is. Dat moment bepaalt wanneer de informatie verschijnt en waar de boot op de kaart staat.</p>
        <div class="moment">
          <video id="momentVideo" src="${esc(mediaUrl(settings.video))}" controls preload="metadata" muted playsinline></video>
          <div class="moment-side">
            <div class="field">
              <label for="timeField">Moment (minuten:seconden)</label>
              <input type="text" id="timeField" class="time-input" inputmode="decimal" data-field="time" data-type="time" value="${fmt(stop.time)}">
              <small>Bijvoorbeeld 1:04 of 1:04.5</small>
              <p class="moment-warning" id="momentWarning" role="status"${afterFilm(stop) ? '' : ' hidden'}>${afterFilm(stop) ? momentWarningText() : ''}</p>
            </div>
            <button type="button" class="btn btn--primary" data-action="use-moment">Gebruik dit moment</button>
            <button type="button" class="btn btn--secondary" data-action="show-moment">Bekijk dit moment</button>
          </div>
        </div>
      </section>

      <section class="card" aria-labelledby="h-kaart">
        <h2 id="h-kaart">Plek op de kaart</h2>
        <p class="hint">Sleep de gele markering naar de juiste plek op de gracht, of tik op de kaart. De andere plekken staan er ter oriëntatie bij.</p>
        <div class="cms-map" id="cmsMap" role="application" aria-label="Kaart: sleep de gele markering naar de juiste plek"></div>
        <div class="grid-2">
          ${input(stop, 'lat', 'Breedtegraad', { type: 'number', number: true, step: 0.000001 })}
          ${input(stop, 'lng', 'Lengtegraad', { type: 'number', number: true, step: 0.000001 })}
        </div>
      </section>

      <section class="card" aria-labelledby="h-beelden">
        <h2 id="h-beelden">Beelden uit het archief</h2>
        <p class="hint">De eerste vier beelden staan naast de tekst; bezoekers kunnen ze groot bekijken. Elk beeld heeft een korte beschrijving nodig voor bezoekers die slecht zien.</p>
        <div class="images" id="images">${renderImages(stop)}</div>
        <div class="dropzone" id="dropzone">
          <button type="button" class="btn btn--secondary" data-action="pick-images">Beelden toevoegen</button>
          <input type="file" id="imageFiles" accept="image/jpeg,image/png,image/webp" multiple hidden>
          <small>Of sleep JPG-, PNG- of WEBP-bestanden hierheen.</small>
          <div class="progress" id="imageProgress" hidden><span></span></div>
        </div>
        ${requested}
      </section>

      <section class="card danger-zone" aria-labelledby="h-delete">
        <h2 id="h-delete">Plek verwijderen</h2>
        <p class="hint">De plek verdwijnt uit de app nadat je opslaat. Via Algemeen kun je een eerdere versie terugzetten.</p>
        <div><button type="button" class="btn btn--danger" data-action="delete-stop">Plek verwijderen</button></div>
      </section>
    </div>`;
  }

  function renderImages(stop) {
    if (!stop.images.length) return '<p>Nog geen beelden bij deze plek.</p>';
    return stop.images.map((img, i) => `
      <div class="image-item" data-scope="image" data-index="${i}">
        <img src="${esc(mediaUrl(img.src))}" alt="">
        <div class="image-fields">
          ${pair(img, 'alt', 'Beschrijving (alt-tekst)', { required: true, help: 'Wat staat er op het beeld? Eén korte zin.' })}
          ${pair(img, 'caption', 'Bijschrift')}
          <div class="grid-2">
            ${input(img, 'credit', 'Bron', { help: 'Bijvoorbeeld: Het Utrechts Archief (publiek domein)' })}
            ${input(img, 'archiveUrl', 'Link naar het beeld in de beeldbank', { type: 'url' })}
          </div>
          <div class="image-tools">
            <button type="button" class="btn btn--secondary btn--small" data-action="img-up"${i === 0 ? ' disabled' : ''}>Naar voren</button>
            <button type="button" class="btn btn--secondary btn--small" data-action="img-down"${i === stop.images.length - 1 ? ' disabled' : ''}>Naar achteren</button>
            <button type="button" class="btn btn--danger btn--small" data-action="img-remove">Verwijderen</button>
          </div>
        </div>
      </div>`).join('');
  }

  function refreshImages() {
    const stop = currentStop();
    if (stop) $('#images').innerHTML = renderImages(stop);
  }

  /* Kaart in de beheeromgeving ---------------------------------------- */

  function initStopMap(stop) {
    const el = $('#cmsMap');
    if (!el || !window.L) return;
    const m = state.content.settings.map || {};
    const map = L.map(el, { zoomSnap: 0.25, maxZoom: 20 }).setView([stop.lat, stop.lng], 18);
    if (m.tiles) {
      L.tileLayer(m.tiles, { maxNativeZoom: m.maxNativeZoom || 19, maxZoom: 20, attribution: esc(m.attribution || '') }).addTo(map);
    }
    const all = sortedStops();
    L.polyline(all.map((s) => [s.lat, s.lng]), { color: '#636275', weight: 3, dashArray: '6 8', interactive: false }).addTo(map);
    all.filter((s) => s.id !== stop.id).forEach((s) => {
      L.marker([s.lat, s.lng], {
        icon: L.divIcon({ className: '', html: `<span class="cms-pin cms-pin--${s.kind}">${esc(s.code)}</span>`, iconSize: [34, 34], iconAnchor: [17, 17] }),
        interactive: false,
        keyboard: false,
      }).addTo(map);
    });
    const marker = L.marker([stop.lat, stop.lng], {
      draggable: true,
      autoPan: true,
      keyboard: false,
      zIndexOffset: 1000,
      icon: editPinIcon(stop),
    }).addTo(map);
    const place = (ll) => {
      stop.lat = round6(ll.lat);
      stop.lng = round6(ll.lng);
      syncCoordFields(stop);
      changed();
    };
    marker.on('dragend', () => place(marker.getLatLng()));
    map.on('click', (e) => {
      marker.setLatLng(e.latlng);
      place(e.latlng);
    });
    state.map = map;
    state.marker = marker;
    // Alleen als deze kaart er nog is (bij snel wisselen van pagina is hij misschien al weg)
    setTimeout(() => { if (state.map === map) map.invalidateSize(); }, 60);
  }

  // De plek die je bewerkt: goud, met de vorm van de soort (brug afgerond vierkant, plek rond)
  function editPinIcon(stop) {
    return L.divIcon({ className: '', html: `<span class="cms-pin cms-pin--${stop.kind === 'brug' ? 'brug' : 'plek'} cms-pin--edit">${esc(stop.code)}</span>`, iconSize: [46, 46], iconAnchor: [23, 23] });
  }

  function syncCoordFields(stop) {
    const lat = document.querySelector('[data-field="lat"]');
    const lng = document.querySelector('[data-field="lng"]');
    if (lat) lat.value = stop.lat;
    if (lng) lng.value = stop.lng;
  }

  /* ================================================================== */
  /* Bewerken                                                           */
  /* ================================================================== */

  function targetObject(el) {
    const scope = el.closest('[data-scope]');
    if (!scope) return null;
    if (scope.dataset.scope === 'content') return state.content;
    const stop = currentStop();
    if (!stop) return null;
    if (scope.dataset.scope === 'image') return stop.images[Number(scope.dataset.index)];
    return stop;
  }

  function onEdit(e) {
    const el = e.target;
    const path = el.dataset.field;
    if (!path) return;
    const target = targetObject(el);
    if (!target) return;
    let value = el.type === 'checkbox' ? el.checked : el.value;
    if (el.type === 'radio' && !el.checked) return;
    if (el.dataset.type === 'number') {
      // Leeg of geen getal: niet overnemen (anders wordt het 0) en het veld rood maken
      const raw = String(value).trim().replace(',', '.');
      value = Number(raw);
      const ok = raw !== '' && Number.isFinite(value);
      el.setAttribute('aria-invalid', String(!ok));
      if (!ok) { changed(); return; }
    }
    if (el.dataset.type === 'time') {
      const t = parseTime(value);
      el.setAttribute('aria-invalid', String(!Number.isFinite(t)));
      if (!Number.isFinite(t)) { changed(); return; }
      value = Math.round(t * 10) / 10;
    }
    if (el.required) el.setAttribute('aria-invalid', String(!String(value).trim()));
    setPath(target, path, value);
    if (path === 'time') updateMomentWarning();
    if ((path === 'lat' || path === 'lng') && state.marker) {
      const stop = currentStop();
      state.marker.setLatLng([stop.lat, stop.lng]);
      state.map.panTo([stop.lat, stop.lng]);
    }
    if (['code', 'title.nl', 'time', 'kind'].includes(path)) renderNav();
    if ((path === 'code' || path === 'kind') && state.marker) state.marker.setIcon(editPinIcon(currentStop()));
    changed();
  }
  $('#editor').addEventListener('input', onEdit);
  $('#editor').addEventListener('change', onEdit);

  $('#editor').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const action = b.dataset.action;
    const stop = currentStop();

    if (action === 'use-moment' && stop) {
      const v = $('#momentVideo');
      stop.time = Math.round(v.currentTime * 10) / 10;
      $('#timeField').value = fmt(stop.time);
      $('#timeField').setAttribute('aria-invalid', 'false');
      renderNav();
      updateMomentWarning();
      changed();
      toast(`Moment ingesteld op ${fmt(stop.time)}.`);
    }
    if (action === 'show-moment' && stop) {
      const v = $('#momentVideo');
      v.pause();
      v.currentTime = stop.time;
    }
    if (action === 'pick-images') $('#imageFiles').click();
    if (action === 'pick-video') $('#videoFile').click();

    if (action.startsWith('img-') && stop) {
      const i = Number(b.closest('[data-index]').dataset.index);
      if (action === 'img-up' && i > 0) [stop.images[i - 1], stop.images[i]] = [stop.images[i], stop.images[i - 1]];
      if (action === 'img-down' && i < stop.images.length - 1) [stop.images[i + 1], stop.images[i]] = [stop.images[i], stop.images[i + 1]];
      if (action === 'img-remove') {
        if (!confirmTwice(b, 'Nogmaals klikken om te verwijderen')) return;
        stop.images.splice(i, 1);
      }
      refreshImages();
      changed();
    }

    if (action === 'delete-stop' && stop) {
      if (!confirmTwice(b, 'Zeker weten? Klik nogmaals')) return;
      state.content.stops = state.content.stops.filter((s) => s.id !== stop.id);
      state.selected = 'general';
      renderAll();
      toast('Plek verwijderd. Sla op om dit in de app door te voeren.');
    }

    if (action === 'restore') {
      const msg = isDirty() ? 'Niet opgeslagen wijzigingen gaan verloren. Nogmaals klikken' : 'Zeker weten? Klik nogmaals';
      if (!confirmTwice(b, msg)) return;
      try {
        const res = await api(endpoint('restore', { name: b.dataset.name }), { method: 'POST' });
        state.content = res.content;
        state.saved = JSON.stringify(state.content);
        state.selected = 'general';
        renderAll();
        toast('De eerdere versie is teruggezet.');
      } catch (err) {
        if (!err.auth) showMessages(err.message, err.details);
      }
    }
  });

  /* Wachtwoord wijzigen ---------------------------------------------- */

  $('#editor').addEventListener('submit', async (e) => {
    if (e.target.id !== 'passwordForm') return;
    e.preventDefault();
    const fields = { current: $('#pwCurrent'), next: $('#pwNew'), repeat: $('#pwRepeat') };
    Object.values(fields).forEach((f) => f.removeAttribute('aria-invalid'));
    const fail = (field, message) => {
      $('#pwError').textContent = message;
      field.setAttribute('aria-invalid', 'true');
      field.focus();
    };
    $('#pwError').textContent = '';
    if (!fields.current.value) return fail(fields.current, 'Vul je huidige wachtwoord in.');
    if (fields.next.value.length < 8) return fail(fields.next, 'Kies een nieuw wachtwoord van minimaal 8 tekens.');
    if (fields.next.value !== fields.repeat.value) return fail(fields.repeat, 'De twee nieuwe wachtwoorden zijn niet hetzelfde.');
    $('#pwSave').disabled = true;
    try {
      await api(endpoint('password'), { method: 'POST', body: { current: fields.current.value, new: fields.next.value } });
      e.target.reset();
      state.defaultPassword = false;
      $('#notice').hidden = true;
      toast('Je wachtwoord is gewijzigd. Gebruik het de volgende keer om in te loggen.');
    } catch (err) {
      if (!err.auth) fail(/huidige/.test(err.message) ? fields.current : fields.next, err.message);
    } finally {
      $('#pwSave').disabled = false;
    }
  });

  /* Beelden uploaden -------------------------------------------------- */

  async function addImages(files) {
    const stop = currentStop();
    if (!stop) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    const list = Array.from(files).filter((f) => allowed.includes(f.type));
    if (!list.length) {
      showMessages('Dit soort bestand kan niet worden toegevoegd.', ['Gebruik JPG, PNG of WEBP.']);
      return;
    }
    const bar = $('#imageProgress');
    bar.hidden = false;
    clearMessages();
    let added = 0;
    for (let i = 0; i < list.length; i++) {
      try {
        const data = await upload(list[i], (p) => { $('span', bar).style.width = `${((i + p) / list.length) * 100}%`; });
        stop.images.push({ src: data.url, alt: { nl: '', en: '' }, caption: { nl: '', en: '' }, credit: 'Het Utrechts Archief', archiveUrl: '' });
        added++;
      } catch (err) {
        if (!err.auth) showMessages(`${list[i].name}: ${err.message}`);
      }
    }
    bar.hidden = true;
    $('span', bar).style.width = '0';
    refreshImages();
    changed();
    if (added) {
      toast(`${added === 1 ? 'Beeld' : `${added} beelden`} toegevoegd. Vul nog een korte beschrijving in en sla op.`);
      const fields = document.querySelectorAll('[data-field="alt.nl"]');
      if (fields.length) fields[fields.length - 1].focus();
    }
  }

  document.addEventListener('change', (e) => {
    if (e.target.id === 'imageFiles') {
      addImages(e.target.files);
      e.target.value = '';
    }
    if (e.target.id === 'videoFile') {
      uploadVideo(e.target.files[0]);
      e.target.value = '';
    }
  });
  document.addEventListener('dragover', (e) => {
    const zone = e.target.closest && e.target.closest('#dropzone');
    if (!zone) return;
    e.preventDefault();
    zone.classList.add('is-over');
  });
  document.addEventListener('dragleave', (e) => {
    const zone = e.target.closest && e.target.closest('#dropzone');
    if (zone) zone.classList.remove('is-over');
  });
  document.addEventListener('drop', (e) => {
    const zone = e.target.closest && e.target.closest('#dropzone');
    if (!zone) return;
    e.preventDefault();
    zone.classList.remove('is-over');
    addImages(e.dataTransfer.files);
  });

  async function uploadVideo(file) {
    if (!file) return;
    if (!['video/mp4', 'video/webm'].includes(file.type)) {
      showMessages('Dit soort bestand kan niet als film worden gebruikt.', ['Gebruik een MP4- of WEBM-bestand.']);
      return;
    }
    const bar = $('#videoProgress');
    bar.hidden = false;
    try {
      const data = await upload(file, (p) => { $('span', bar).style.width = `${p * 100}%`; });
      state.content.settings.video = data.url;
      state.content.settings.videoIsPlaceholder = false;
      renderEditor();
      changed();
      toast('Film geüpload. Sla op en zet daarna bij elke plek het juiste moment.');
    } catch (err) {
      if (!err.auth) showMessages(err.message);
    } finally {
      bar.hidden = true;
    }
  }

  /* Plek toevoegen ---------------------------------------------------- */

  $('#addStop').addEventListener('click', () => {
    const stops = state.content.stops;
    const all = sortedStops();
    const last = all[all.length - 1];
    const center = state.map ? state.map.getCenter() : (last ? { lat: last.lat, lng: last.lng } : { lat: 52.0907, lng: 5.1204 });
    // Volgend vrij nummer na het hoogste nummer (5 -> 6, 2a telt als 2)
    let n = Math.max(0, ...stops.map((s) => parseInt(s.code, 10) || 0)) + 1;
    while (stops.some((s) => s.code === String(n))) n++;
    const id = `plek-${Date.now().toString(36)}`;
    stops.push({
      id,
      code: String(n),
      kind: 'plek',
      time: last ? Math.round(last.time + 10) : 0,
      lat: round6(center.lat),
      lng: round6(center.lng),
      title: { nl: 'Nieuwe plek', en: '' },
      text: { nl: '', en: '' },
      question: { nl: '', en: '' },
      images: [],
      requestedImages: [],
    });
    state.selected = id;
    renderAll();
    changed();
    toast('Nieuwe plek toegevoegd. Vul de gegevens in en sla op.');
  });

  /* ================================================================== */
  /* Starten                                                            */
  /* ================================================================== */

  (async function boot() {
    try {
      const session = await api(endpoint('session'));
      state.defaultPassword = Boolean(session.defaultPassword);
      state.username = session.username || '';
      if (session.loggedIn) await openCms();
      else showLogin();
    } catch (err) {
      showLogin('De server is niet bereikbaar. Start de app (zie de README) en probeer het opnieuw.');
    }
  })();
})();

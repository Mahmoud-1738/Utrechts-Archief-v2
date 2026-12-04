/*
  Ontmoet de Oudegracht — bezoekers-app

  De film is de klok: alles (tijdlijn, kaart, boot, informatie, kijkvraag) volgt de tijd van de video.
  Tik je op een punt op de kaart of tijdlijn, dan "vaart" de boot erheen: de film spoelt in ~2 seconden
  vooruit of achteruit naar het moment dat bij die plek hoort.

  Inhoud komt uit api.php?action=content en wordt beheerd in het CMS (/cms/).
*/
(function () {
  'use strict';

  /* ================================================================== */
  /* Hulpjes                                                            */
  /* ================================================================== */

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const fmt = (sec) => {
    const s = Math.max(0, Math.floor(sec || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ================================================================== */
  /* Teksten van de interface (de inhoud zelf komt uit het CMS)         */
  /* ================================================================== */

  const UI = {
    nl: {
      appTitle: 'Ontmoet de Oudegracht',
      appSubtitle: 'Vaar mee door 1929 · 900 jaar Oudegracht',
      otherLanguage: 'English',
      otherLanguageAria: 'Switch to English',
      help: 'Uitleg',
      about: 'Over',
      soundOn: 'Geluid aan',
      soundOff: 'Geluid uit',
      placeholderNote: 'Voorbeeldbeeld · hier komt de film uit 1929',
      lookQuestion: 'Kijkvraag',
      prev: 'Vorige plek',
      next: 'Volgende plek',
      play: 'Film afspelen',
      pause: 'Film pauzeren',
      mapHint: 'Tik op een nummer om erheen te varen',
      mapAttract: 'Waar vaart de boot?',
      boatIsAt: 'De boot vaart nu bij',
      ctaTitle: 'Tik op het scherm',
      ctaText: 'en vaar zelf mee',
      welcome: 'Welkom aan boord!',
      close: 'Sluiten',
      startTitle: 'Vaar mee over de Oudegracht van 1929',
      startLead: 'Bijna honderd jaar geleden voer er een boot met een filmcamera over de Oudegracht. Vaar mee en ontdek wat er onderweg te zien is.',
      step1Title: 'Kijk de film',
      step1Text: 'Deze film is in 1929 opgenomen vanaf een varende boot.',
      step2Title: 'Volg de boot',
      step2Text: 'Op de kaart zie je precies waar de boot nu vaart.',
      step3Title: 'Tik op een nummer',
      step3Text: 'Tik op een punt op de kaart of de tijdlijn. De boot vaart erheen.',
      startGo: 'Start de vaartocht',
      prevPhoto: 'Vorige foto',
      nextPhoto: 'Volgende foto',
      aboutTitle: 'Over deze toepassing',
      aboutHuaTitle: 'Over Het Utrechts Archief',
      aboutHuaText: 'Het Utrechts Archief is hét geheugen van de stad en provincie Utrecht. Wij bewaren documenten over de geschiedenis van Utrecht en we zorgen ervoor dat deze bronnen voor iedereen beschikbaar zijn.',
      aboutAppTitle: 'Over deze toepassing',
      aboutAppText: 'Gemaakt voor de tentoonstelling ‘Ontmoet de Oudegracht’ (maart 2027), ter gelegenheid van 900 jaar Oudegracht. De film uit 1929 is opgenomen vanaf een varende boot, van de Gaardbrug tot de Stadhuisbrug. De beelden komen uit de collectie van Het Utrechts Archief.',
      madeBy: 'Gemaakt door',
      privacyTitle: 'Privacy',
      privacyText: 'Deze app verzamelt geen gegevens van bezoekers, plaatst geen cookies en houdt geen statistieken bij. De kaart komt van OpenStreetMap; die dienst ziet daarbij alleen het internetadres van dit apparaat.',
      mapCredit: 'Kaart',
      seconds: 'seconden',
      idleTitle: 'Ben je er nog?',
      idleText: (s) => `Je hebt het scherm even niet aangeraakt. Over ${s} seconden begint de vaartocht opnieuw voor de volgende bezoeker.`,
      idleStay: 'Ja, ik kijk nog',
      idleRestart: 'Opnieuw beginnen',
      endLabel: 'Je bent er!',
      endTitle: 'Aangekomen bij het stadhuis',
      endText: 'Je hebt de hele route van 1929 gevaren: van de Gaardbrug tot aan de Stadhuisbrug. Onderweg kwam je langs deze bruggen:',
      sailAgain: 'Vaar opnieuw',
      choosePlace: 'Kies zelf een plek',
      brug: 'Brug',
      plek: 'Plek onderweg',
      start: 'Start',
      stopOf: (i, n) => `plek ${i} van ${n}`,
      forward: 'Vooruit naar',
      back: 'Terug naar',
      sailTo: (code, title) => `Vaar naar ${code} ${title}`,
      nowAt: (title) => `De boot is nu bij ${title}`,
      fromArchive: 'Uit het archief',
      photoOf: (i, n) => `Foto ${i} van ${n}`,
      photoAria: (i, n, alt) => `Foto ${i} van ${n} groot bekijken. ${alt}`,
      morePhotos: (n) => `Nog ${n} foto’s bekijken`,
      noText: 'Over deze plek volgt nog meer informatie. Bekijk alvast de beelden uit het archief.',
      source: 'Bron',
      trackLabel: 'Plek in de film',
      trackValue: (t, title) => `${fmt(t)}, bij ${title}`,
    },
    en: {
      appTitle: 'Meet the Oudegracht',
      appSubtitle: 'Sail through 1929 · 900 years of the Oudegracht',
      otherLanguage: 'Nederlands',
      otherLanguageAria: 'Schakel naar Nederlands',
      help: 'How it works',
      about: 'About',
      soundOn: 'Sound on',
      soundOff: 'Sound off',
      placeholderNote: 'Sample image · the 1929 film goes here',
      lookQuestion: 'Look closely',
      prev: 'Previous place',
      next: 'Next place',
      play: 'Play film',
      pause: 'Pause film',
      mapHint: 'Tap a number to sail there',
      mapAttract: 'Where is the boat?',
      boatIsAt: 'The boat is now at',
      ctaTitle: 'Touch the screen',
      ctaText: 'and sail along',
      welcome: 'Welcome aboard!',
      close: 'Close',
      startTitle: 'Sail along the Oudegracht of 1929',
      startLead: 'Almost a hundred years ago, a boat with a film camera sailed along the Oudegracht. Sail along and discover what there is to see.',
      step1Title: 'Watch the film',
      step1Text: 'This film was shot in 1929 from a moving boat.',
      step2Title: 'Follow the boat',
      step2Text: 'The map shows exactly where the boat is now.',
      step3Title: 'Tap a number',
      step3Text: 'Tap a point on the map or the timeline. The boat sails there.',
      startGo: 'Start the boat trip',
      prevPhoto: 'Previous photo',
      nextPhoto: 'Next photo',
      aboutTitle: 'About this app',
      aboutHuaTitle: 'About Het Utrechts Archief',
      aboutHuaText: 'Het Utrechts Archief is the memory of the city and province of Utrecht. We keep documents about the history of Utrecht and make sure these sources are available to everyone.',
      aboutAppTitle: 'About this app',
      aboutAppText: 'Made for the exhibition ‘Meet the Oudegracht’ (March 2027), marking 900 years of the Oudegracht. The 1929 film was shot from a moving boat, from the Gaardbrug to the Stadhuisbrug. The images come from the collection of Het Utrechts Archief.',
      madeBy: 'Made by',
      privacyTitle: 'Privacy',
      privacyText: 'This app does not collect any visitor data, does not set cookies and does not keep statistics. The map comes from OpenStreetMap; that service only sees the internet address of this device.',
      mapCredit: 'Map',
      seconds: 'seconds',
      idleTitle: 'Are you still there?',
      idleText: (s) => `You have not touched the screen for a while. In ${s} seconds the boat trip starts again for the next visitor.`,
      idleStay: 'Yes, I’m still here',
      idleRestart: 'Start again',
      endLabel: 'You made it!',
      endTitle: 'Arrived at the city hall',
      endText: 'You sailed the whole route of 1929: from the Gaardbrug to the Stadhuisbrug. On the way you passed these bridges:',
      sailAgain: 'Sail again',
      choosePlace: 'Pick a place',
      brug: 'Bridge',
      plek: 'Along the way',
      start: 'Start',
      stopOf: (i, n) => `place ${i} of ${n}`,
      forward: 'Ahead to',
      back: 'Back to',
      sailTo: (code, title) => `Sail to ${code} ${title}`,
      nowAt: (title) => `The boat is now at ${title}`,
      fromArchive: 'From the archive',
      photoOf: (i, n) => `Photo ${i} of ${n}`,
      photoAria: (i, n, alt) => `View photo ${i} of ${n} large. ${alt}`,
      morePhotos: (n) => `See ${n} more photos`,
      noText: 'More information about this place will follow. Have a look at the images from the archive.',
      source: 'Source',
      trackLabel: 'Position in the film',
      trackValue: (t, title) => `${fmt(t)}, at ${title}`,
    },
  };

  /* ================================================================== */
  /* Toestand                                                           */
  /* ================================================================== */

  const stage = $('#stage');
  const video = $('#video');
  const state = {
    content: null,
    stops: [],
    lang: 'nl',
    mode: 'attract',          // 'attract' (wachtscherm) of 'active' (iemand gebruikt het scherm)
    t: 0,
    idx: -2,                  // index van de huidige plek (-1 = nog voor de eerste plek)
    sail: null,               // lopende vaar-animatie
    scrub: null,              // slepen over de tijdlijn
    sound: false,
    lastInteraction: performance.now(),
    idleStart: null,
    openLayer: null,
    returnFocus: null,
    resumeAfterLayer: false,
    photo: { stop: 0, index: 0 },
    followPausedUntil: 0,
    lastSecond: -1,
  };
  const L10n = () => UI[state.lang];
  const tx = (obj) => (obj && (obj[state.lang] || obj.nl)) || '';

  // Kaart-onderdelen (worden gevuld in initMap en buildMapLayers)
  let map = null;
  let tileLayer = null;
  let routeLine = null;
  let sailedLine = null;
  let boatMarker = null;
  let markers = [];

  /* ================================================================== */
  /* Schalen naar het scherm                                            */
  /* ================================================================== */

  function fit() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Smal, staand of ingezoomd (bijvoorbeeld 200% in de browser): de gewone, meeschalende opmaak (WCAG 1.4.4 en 1.4.10).
    // Breed scherm, zoals het digibord: het 1920×1080-ontwerp, passend geschaald.
    const compact = w / h < 1.25 || w < 1280;
    document.documentElement.classList.toggle('compact', compact);
    if (!compact) stage.style.setProperty('--scale', Math.min(w / 1920, h / 1080));
    if (map) setTimeout(() => map.invalidateSize(), 60);
  }
  window.addEventListener('resize', fit);
  fit();

  /* ================================================================== */
  /* Inhoud laden                                                       */
  /* ================================================================== */

  async function fetchContent() {
    const res = await fetch('api.php?action=content', { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  function applyContent(content) {
    state.content = content;
    state.stops = (content.stops || [])
      .filter((s) => Number.isFinite(s.time) && Number.isFinite(s.lat) && Number.isFinite(s.lng))
      .sort((a, b) => a.time - b.time);
    const src = content.settings && content.settings.video;
    if (src && video.getAttribute('src') !== src) video.setAttribute('src', src);
    $('#placeholderNote').hidden = !(content.settings && content.settings.videoIsPlaceholder);
    buildTrackStops();
    buildMapLayers();
    state.idx = -2;
    renderLanguage();
  }

  async function refreshContentIfChanged() {
    try {
      const fresh = await fetchContent();
      if (!state.content || fresh.updatedAt !== state.content.updatedAt) applyContent(fresh);
    } catch (err) {
      /* netwerk tijdelijk weg: gewoon doorgaan met de huidige inhoud */
    }
  }

  /* ================================================================== */
  /* Tijd en plekken                                                    */
  /* ================================================================== */

  function duration() {
    if (Number.isFinite(video.duration) && video.duration > 0) return video.duration;
    const last = state.stops[state.stops.length - 1];
    return (last ? last.time : 0) + 25;
  }

  function indexAt(t) {
    let i = -1;
    state.stops.forEach((s, k) => { if (t >= s.time - 0.3) i = k; });
    return i;
  }

  // Sleutelmomenten van de route: start, alle plekken, einde.
  function routeKeys() {
    const m = (state.content && state.content.settings && state.content.settings.map) || {};
    const keys = state.stops.map((s) => ({ t: s.time, ll: [s.lat, s.lng] }));
    if (!keys.length) return keys;
    const first = keys[0];
    const last = keys[keys.length - 1];
    const start = Array.isArray(m.routeStart) && m.routeStart.length === 2 ? m.routeStart : first.ll;
    const end = Array.isArray(m.routeEnd) && m.routeEnd.length === 2 ? m.routeEnd : last.ll;
    if (first.t > 0) keys.unshift({ t: 0, ll: start });
    keys.push({ t: Math.max(duration(), last.t + 0.1), ll: end });
    return keys;
  }

  function boatAt(t, keys) {
    if (!keys.length) return null;
    if (t <= keys[0].t) return keys[0].ll;
    for (let i = 1; i < keys.length; i++) {
      const a = keys[i - 1];
      const b = keys[i];
      if (t <= b.t) {
        const f = b.t === a.t ? 1 : (t - a.t) / (b.t - a.t);
        return [a.ll[0] + (b.ll[0] - a.ll[0]) * f, a.ll[1] + (b.ll[1] - a.ll[1]) * f];
      }
    }
    return keys[keys.length - 1].ll;
  }

  /* ================================================================== */
  /* Afspelen                                                           */
  /* ================================================================== */

  function play() {
    const p = video.play();
    if (p && p.catch) p.catch(() => {});
  }
  function pause() { video.pause(); }
  function seek(t) {
    const target = clamp(t, 0, Math.max(0, duration() - 0.05));
    try { video.currentTime = target; } catch (err) { /* nog geen metadata */ }
  }

  function renderPlayButton() {
    const playing = !video.paused && !video.ended;
    $('#playIcon').setAttribute('href', playing ? '#i-pause' : '#i-play');
    $('#playLabel').textContent = playing ? L10n().pause : L10n().play;
    Sound.water(playing && state.mode === 'active');
  }
  video.addEventListener('play', renderPlayButton);
  video.addEventListener('pause', renderPlayButton);
  video.addEventListener('loadedmetadata', () => {
    buildTrackStops();
    buildMapLayers();
    $('#timeTotal').textContent = fmt(duration());
  });
  video.addEventListener('ended', () => {
    if (state.mode === 'active') {
      renderPlayButton();
      showEnd();
    }
  });

  /* ================================================================== */
  /* Varen naar een plek (snel vooruit of achteruit spoelen)            */
  /* ================================================================== */

  function sailTo(time, label) {
    const target = clamp(time, 0, Math.max(0, duration() - 0.1));
    const from = state.t;
    const delta = target - from;
    hideKijkvraag();
    pause();
    if (Math.abs(delta) < 0.3 || reducedMotion) {
      seek(target);
      state.t = target;
      arrive();
      return;
    }
    state.sail = { from, to: target, start: performance.now(), dur: clamp(Math.abs(delta) / 30, 0.8, 2.4) * 1000, display: from };
    $('#sailArrows').textContent = delta > 0 ? '▶▶' : '◀◀';
    $('#sailText').textContent = `${delta > 0 ? L10n().forward : L10n().back} ${label}`;
    $('#sailToast').hidden = false;
    Sound.whoosh(delta > 0);
  }

  function stepSail(now) {
    const s = state.sail;
    const p = clamp((now - s.start) / s.dur, 0, 1);
    const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    s.display = s.from + (s.to - s.from) * eased;
    if (!video.seeking) {
      if (typeof video.fastSeek === 'function') video.fastSeek(s.display);
      else seek(s.display);
    }
    if (p >= 1) {
      state.sail = null;
      seek(s.to);
      $('#sailToast').hidden = true;
      state.t = s.to;
      arrive();
      return s.to;
    }
    return s.display;
  }

  function arrive() {
    state.idx = -2;
    updateStop(state.t, true);
  }

  function sailToStop(i) {
    if (i < 0) {
      sailTo(0, tx(state.content.intro.title));
      return;
    }
    const stop = state.stops[clamp(i, 0, state.stops.length - 1)];
    if (stop) sailTo(stop.time, `${stop.code} ${tx(stop.title)}`);
  }

  function goNext() {
    const i = indexAt(state.t);
    if (i < state.stops.length - 1) sailToStop(i + 1);
  }
  function goPrev() {
    const i = indexAt(state.t);
    if (i >= 0 && state.t - state.stops[i].time > 2) sailToStop(i);
    else sailToStop(i - 1);
  }

  /* ================================================================== */
  /* Tijdlijn                                                           */
  /* ================================================================== */

  const track = $('#track');

  function buildTrackStops() {
    const holder = $('#trackStops');
    holder.innerHTML = '';
    const d = duration();
    state.stops.forEach((stop, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `tstop tstop--${stop.kind}`;
      b.dataset.index = String(i);
      b.textContent = stop.code;
      b.style.left = `${clamp(stop.time / d, 0, 1) * 100}%`; // een moment na het einde van de film blijft op de tijdlijn
      holder.appendChild(b);
    });
    track.setAttribute('aria-valuemax', String(Math.round(d)));
    $('#timeTotal').textContent = fmt(d);
    labelStopButtons();
    $$('.tstop').forEach((b) => b.classList.toggle('is-active', Number(b.dataset.index) === state.idx));
  }

  function labelStopButtons() {
    $$('.tstop').forEach((b) => {
      const stop = state.stops[Number(b.dataset.index)];
      if (stop) b.setAttribute('aria-label', L10n().sailTo(stop.code, tx(stop.title)));
    });
  }

  $('#trackStops').addEventListener('click', (e) => {
    const b = e.target.closest('.tstop');
    if (b) sailToStop(Number(b.dataset.index));
  });

  const timeFromX = (clientX) => {
    const r = track.getBoundingClientRect();
    return clamp((clientX - r.left) / r.width, 0, 1) * duration();
  };

  track.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.tstop') || state.sail) return;
    state.scrub = { wasPlaying: !video.paused, t: timeFromX(e.clientX) };
    track.setPointerCapture(e.pointerId);
    hideKijkvraag();
    pause();
    seek(state.scrub.t);
  });
  track.addEventListener('pointermove', (e) => {
    if (!state.scrub) return;
    state.scrub.t = timeFromX(e.clientX);
    if (!video.seeking) seek(state.scrub.t);
  });
  const endScrub = () => {
    if (!state.scrub) return;
    seek(state.scrub.t);
    if (state.scrub.wasPlaying) play();
    state.scrub = null;
  };
  track.addEventListener('pointerup', endScrub);
  track.addEventListener('pointercancel', endScrub);
  track.addEventListener('keydown', (e) => {
    const steps = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 };
    if (steps[e.key]) { e.preventDefault(); seek(video.currentTime + steps[e.key]); }
    else if (e.key === 'Home') { e.preventDefault(); seek(0); }
    else if (e.key === 'End') { e.preventDefault(); seek(duration() - 1); }
    else if (e.key === 'PageUp') { e.preventDefault(); goNext(); }
    else if (e.key === 'PageDown') { e.preventDefault(); goPrev(); }
  });

  /* ================================================================== */
  /* Kaart (Leaflet)                                                    */
  /* ================================================================== */

  function initMap() {
    if (!window.L || map) return;
    map = L.map('map', {
      zoomControl: true,
      attributionControl: true,
      keyboard: true,
      zoomSnap: 0.25,
      minZoom: 14,
      maxZoom: 19,
      tap: true,
    });
    map.attributionControl.setPrefix(false);
    map.on('dragstart', () => { state.followPausedUntil = performance.now() + 15000; });
    map.getContainer().addEventListener('click', (e) => {
      if (e.target.closest('.leaflet-control-zoom')) state.followPausedUntil = performance.now() + 15000;
    });
  }

  function pinIcon(stop, active) {
    return L.divIcon({
      className: 'pin-wrap',
      html: `<span class="pin pin--${stop.kind}${active ? ' is-active' : ''}">${esc(stop.code)}</span>`,
      iconSize: [62, 62],
      iconAnchor: [31, 31],
    });
  }

  function labelMarker(marker, stop) {
    const el = marker.getElement();
    if (!el) return;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', L10n().sailTo(stop.code, tx(stop.title)));
  }

  function buildMapLayers() {
    if (!map || !state.content) return;
    const m = state.content.settings.map || {};
    if (tileLayer) tileLayer.remove();
    if (m.tiles) {
      tileLayer = L.tileLayer(m.tiles, {
        maxNativeZoom: m.maxNativeZoom || 19,
        maxZoom: 19,
        attribution: esc(m.attribution || ''),
      }).addTo(map);
    }
    [routeLine, sailedLine, boatMarker, ...markers].forEach((layer) => layer && layer.remove());
    markers = [];

    const keys = routeKeys();
    if (!keys.length) return;
    routeLine = L.polyline(keys.map((k) => k.ll), { color: '#636275', weight: 4, dashArray: '8 10', interactive: false }).addTo(map);
    sailedLine = L.polyline([], { color: '#B2910A', weight: 7, interactive: false }).addTo(map);

    state.stops.forEach((stop, i) => {
      const marker = L.marker([stop.lat, stop.lng], { icon: pinIcon(stop, false), keyboard: true, riseOnHover: true })
        .addTo(map)
        .on('click', () => {
          state.followPausedUntil = 0;
          sailToStop(i);
        });
      labelMarker(marker, stop);
      markers.push(marker);
    });

    boatMarker = L.marker(keys[0].ll, {
      icon: L.divIcon({ className: 'boat-icon', html: '<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#i-boat"/></svg>', iconSize: [52, 52], iconAnchor: [26, 26] }),
      interactive: false,
      keyboard: false,
      zIndexOffset: 1000,
    }).addTo(map);

    setActiveMarker(state.idx);
    placeMapForMode();
  }

  function placeMapForMode() {
    if (!map || !routeLine) return;
    map.invalidateSize();
    if (state.mode === 'attract') {
      map.fitBounds(routeLine.getBounds(), { padding: [24, 24], animate: false });
    } else {
      const m = state.content.settings.map || {};
      const keys = routeKeys();
      const pos = boatAt(state.t, keys);
      map.setView(pos ? lookAhead(state.t, keys, pos) : routeLine.getBounds().getCenter(), m.zoom || 17, { animate: false });
    }
  }

  function setActiveMarker(index) {
    markers.forEach((marker, i) => {
      const active = i === index;
      if (marker._isActive === active) return;
      marker._isActive = active;
      marker.setIcon(pinIcon(state.stops[i], active));
      marker.setZIndexOffset(active ? 500 : 0);
      labelMarker(marker, state.stops[i]);
    });
  }

  let lastFollow = 0;
  function renderMap(t, now) {
    if (!map || !boatMarker) return;
    const keys = routeKeys();
    const pos = boatAt(t, keys);
    if (!pos) return;
    boatMarker.setLatLng(pos);
    const sailed = keys.filter((k) => k.t <= t).map((k) => k.ll);
    sailed.push(pos);
    sailedLine.setLatLngs(sailed);
    // De kaart loopt mee: houd de boot in beeld en laat zien wat er aankomt
    // (niet als iemand net zelf de kaart verschuift).
    if (state.mode === 'active' && now - lastFollow > 250 && now > state.followPausedUntil) {
      lastFollow = now;
      const inner = map.getBounds().pad(-0.3);
      if (!inner.contains(pos)) map.panTo(lookAhead(t, keys, pos), { animate: !reducedMotion, duration: 0.8 });
    }
  }

  // Punt tussen de boot en waar de boot over ~15 seconden is: zo staat de route vóór de boot in beeld.
  function lookAhead(t, keys, pos) {
    const ahead = boatAt(Math.min(duration(), t + 15), keys) || pos;
    return [(pos[0] + ahead[0]) / 2, (pos[1] + ahead[1]) / 2];
  }

  /* ================================================================== */
  /* Informatie over de huidige plek                                    */
  /* ================================================================== */

  function updateStop(t, force) {
    const i = indexAt(t);
    if (i === state.idx && !force) return;
    const changed = i !== state.idx;
    state.idx = i;
    renderInfo(i);
    $$('.tstop').forEach((b) => b.classList.toggle('is-active', Number(b.dataset.index) === i));
    setActiveMarker(i);
    renderAttractChip(i);
    if (changed && i >= 0 && state.mode === 'active' && !state.scrub && !state.sail) {
      const stop = state.stops[i];
      $('#live').textContent = L10n().nowAt(tx(stop.title));
      showKijkvraag(stop);
      Sound.bell();
    }
  }

  function renderInfo(i) {
    const ui = L10n();
    const badge = $('#infoBadge');
    const title = $('#infoTitle');
    const text = $('#infoText');
    const thumbs = $('#infoThumbs');
    thumbs.innerHTML = '';
    if (i < 0 || !state.stops[i]) {
      badge.innerHTML = '<svg class="icon" viewBox="0 0 64 64"><use href="#i-boat"/></svg>';
      badge.classList.remove('is-small');
      badge.classList.add('is-round');
      $('#infoLabel').textContent = ui.start;
      title.textContent = tx(state.content.intro.title);
      text.innerHTML = paragraphs(tx(state.content.intro.text));
    } else {
      const stop = state.stops[i];
      badge.textContent = stop.code;
      badge.classList.toggle('is-small', stop.code.length > 1);
      badge.classList.toggle('is-round', stop.kind === 'plek'); // plekken rond, bruggen afgerond vierkant
      $('#infoLabel').textContent = `${stop.kind === 'brug' ? ui.brug : ui.plek} · ${ui.stopOf(i + 1, state.stops.length)}`;
      title.textContent = tx(stop.title);
      const body = tx(stop.text);
      text.innerHTML = body ? paragraphs(body) : `<p class="muted">${esc(ui.noText)}</p>`;
      const images = stop.images || [];
      images.slice(0, 4).forEach((img, k) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'thumb';
        b.setAttribute('aria-label', ui.photoAria(k + 1, images.length, tx(img.alt)));
        b.innerHTML = `<img src="${esc(img.src)}" alt="" loading="lazy">`;
        b.addEventListener('click', () => openPhoto(i, k));
        thumbs.appendChild(b);
      });
      if (images.length > 4) {
        const more = document.createElement('button');
        more.type = 'button';
        more.className = 'thumb thumb--more';
        more.textContent = `+${images.length - 4}`;
        more.setAttribute('aria-label', ui.morePhotos(images.length - 4));
        more.addEventListener('click', () => openPhoto(i, 4));
        thumbs.appendChild(more);
      }
    }
    title.classList.toggle('is-long', title.textContent.length > 22);
    text.scrollTop = 0;
    requestAnimationFrame(() => text.classList.toggle('has-more', text.scrollHeight > text.clientHeight + 4));
  }

  function paragraphs(s) {
    return String(s).split(/\n\s*\n/).map((p) => `<p>${esc(p.trim())}</p>`).join('');
  }

  function renderAttractChip(i) {
    const stop = state.stops[Math.max(0, i)];
    if (!stop) return;
    $('#attractNum').textContent = stop.code;
    $('#attractNum').classList.toggle('is-round', stop.kind === 'plek');
    $('#attractNowTitle').textContent = tx(stop.title);
  }

  /* Kijkvraag: een korte opdracht voor kinderen, 12 seconden in beeld */
  let kijkTimer = 0;
  function showKijkvraag(stop) {
    const q = tx(stop.question);
    if (!q || state.mode !== 'active') return;
    clearTimeout(kijkTimer);
    $('#kijkvraagText').textContent = q;
    const box = $('#kijkvraag');
    box.classList.remove('is-hidden');
    box.setAttribute('aria-hidden', 'false');
    kijkTimer = setTimeout(hideKijkvraag, 12000);
  }
  function hideKijkvraag() {
    clearTimeout(kijkTimer);
    const box = $('#kijkvraag');
    box.classList.add('is-hidden');
    box.setAttribute('aria-hidden', 'true');
  }

  /* ================================================================== */
  /* Hoofdlus: alles volgt de tijd van de film                          */
  /* ================================================================== */

  function frame(now) {
    let t;
    if (state.sail) t = stepSail(now);
    else if (state.scrub) t = state.scrub.t;
    else t = video.currentTime || 0;
    state.t = t;

    const d = duration();
    const pct = clamp(t / d, 0, 1) * 100;
    $('#trackFill').style.width = `${pct}%`;
    $('#trackHead').style.left = `${pct}%`;
    const sec = Math.floor(t);
    if (sec !== state.lastSecond) {
      state.lastSecond = sec;
      $('#timeNow').textContent = fmt(t);
      const i = indexAt(t);
      const here = i >= 0 ? tx(state.stops[i].title) : tx(state.content.intro.title);
      track.setAttribute('aria-valuenow', String(sec));
      track.setAttribute('aria-valuetext', L10n().trackValue(t, here));
    }
    if (!state.sail) updateStop(t, false);
    renderMap(t, now);
    checkIdle(now);
    requestAnimationFrame(frame);
  }

  /* ================================================================== */
  /* Pop-ups                                                            */
  /* ================================================================== */

  const PAUSE_LAYERS = ['dlgPhoto', 'dlgAbout'];

  function openLayer(id, focusSelector) {
    if (state.openLayer) closeLayer(true);
    const layer = $(`#${id}`);
    state.returnFocus = document.activeElement;
    if (PAUSE_LAYERS.includes(id)) {
      state.resumeAfterLayer = !video.paused;
      pause();
    } else {
      state.resumeAfterLayer = false;
    }
    layer.hidden = false;
    state.openLayer = id;
    applyInert();
    const target = (focusSelector && $(focusSelector)) || layer.querySelector('button');
    if (target) target.focus({ preventScroll: true });
  }

  function closeLayer(silent) {
    const id = state.openLayer;
    if (!id) return;
    $(`#${id}`).hidden = true;
    state.openLayer = null;
    if (id === 'dlgIdle') state.idleStart = null;
    if (state.resumeAfterLayer) play();
    state.resumeAfterLayer = false;
    applyInert();
    if (!silent && state.returnFocus && document.contains(state.returnFocus) && !state.returnFocus.closest('[inert]')) {
      state.returnFocus.focus({ preventScroll: true });
    }
  }

  function applyInert() {
    const regions = { topbar: $('.topbar'), layout: $('.layout'), controls: $('.controls'), side: $('.side') };
    Object.values(regions).forEach((el) => { el.inert = false; });
    if (state.openLayer) {
      regions.topbar.inert = true;
      regions.layout.inert = true;
    } else if (state.mode === 'attract') {
      regions.topbar.inert = true;
      regions.controls.inert = true;
      regions.side.inert = true;
    }
  }

  // Focus binnen een open pop-up houden
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.openLayer) {
      if (state.openLayer === 'dlgIdle') stayActive();
      else closeLayer();
      return;
    }
    if (e.key !== 'Tab' || !state.openLayer) return;
    const items = $$('button:not([hidden]), [href], input, [tabindex]:not([tabindex="-1"])', $(`#${state.openLayer}`))
      .filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  $$('[data-close]').forEach((b) => b.addEventListener('click', () => closeLayer()));
  ['dlgStart', 'dlgAbout', 'dlgPhoto', 'dlgEnd'].forEach((id) => {
    $(`#${id}`).addEventListener('click', (e) => { if (e.target.id === id) closeLayer(); });
  });

  /* Start-uitleg */
  $('#btnHelp').addEventListener('click', () => openLayer('dlgStart', '#startGo'));
  $('#startGo').addEventListener('click', () => {
    closeLayer();
    seek(0);
    state.idx = -2;
    play();
  });
  $$('.segment').forEach((b) => b.addEventListener('click', () => setLanguage(b.dataset.lang)));

  /* Over */
  $('#btnAbout').addEventListener('click', () => openLayer('dlgAbout'));

  /* Afbeelding vergroot */
  function openPhoto(stopIndex, imageIndex) {
    state.photo = { stop: stopIndex, index: imageIndex };
    renderPhoto();
    openLayer('dlgPhoto');
  }
  function renderPhoto() {
    const ui = L10n();
    const stop = state.stops[state.photo.stop];
    if (!stop) return;
    const images = stop.images || [];
    const k = clamp(state.photo.index, 0, images.length - 1);
    const img = images[k];
    if (!img) return;
    $('#photoKicker').textContent = `${ui.fromArchive} · ${stop.code} ${tx(stop.title)}`;
    $('#photoCounter').textContent = ui.photoOf(k + 1, images.length);
    const el = $('#photoImg');
    el.src = img.src;
    el.alt = tx(img.alt);
    $('#photoCaption').textContent = tx(img.caption);
    $('#photoCredit').textContent = img.credit ? `${ui.source}: ${img.credit}` : '';
    $('#photoDots').innerHTML = images.map((_, j) => `<i class="${j === k ? 'is-active' : ''}"></i>`).join('');
    $('#photoPrev').hidden = images.length < 2;
    $('#photoNext').hidden = images.length < 2;
  }
  function stepPhoto(dir) {
    const stop = state.stops[state.photo.stop];
    const n = (stop && stop.images.length) || 1;
    state.photo.index = (state.photo.index + dir + n) % n;
    renderPhoto();
  }
  $('#photoPrev').addEventListener('click', () => stepPhoto(-1));
  $('#photoNext').addEventListener('click', () => stepPhoto(1));
  let swipeX = null;
  $('#photoStage').addEventListener('pointerdown', (e) => { swipeX = e.clientX; });
  $('#photoStage').addEventListener('pointerup', (e) => {
    if (swipeX === null) return;
    const dx = e.clientX - swipeX;
    swipeX = null;
    if (Math.abs(dx) > 60 && !e.target.closest('button')) stepPhoto(dx < 0 ? 1 : -1);
  });
  document.addEventListener('keydown', (e) => {
    if (state.openLayer !== 'dlgPhoto') return;
    if (e.key === 'ArrowRight') stepPhoto(1);
    if (e.key === 'ArrowLeft') stepPhoto(-1);
  });

  /* Einde van de vaartocht */
  function renderEndBridges() {
    const bridges = state.stops.filter((s) => s.kind === 'brug');
    $('#endBridges').innerHTML = bridges.map((s, i) =>
      `<li><span class="end-chip"><b>${esc(s.code)}</b><span>${esc(tx(s.title))}</span></span>${i < bridges.length - 1 ? '<svg class="icon" aria-hidden="true"><use href="#i-arrow"/></svg>' : ''}</li>`).join('');
  }
  function showEnd() {
    renderEndBridges();
    openLayer('dlgEnd', '#endAgain');
  }
  $('#endAgain').addEventListener('click', () => {
    closeLayer();
    seek(0);
    state.idx = -2;
    play();
  });
  $('#endChoose').addEventListener('click', () => {
    closeLayer(true);
    const first = $('.tstop');
    if (first) first.focus();
  });

  /* ================================================================== */
  /* Ben je er nog? (na een tijd zonder aanraking)                      */
  /* ================================================================== */

  function settings() { return (state.content && state.content.settings) || {}; }

  function checkIdle(now) {
    if (state.mode !== 'active') return;
    const idleAfter = (settings().idleSeconds || 90) * 1000;
    const countdown = settings().idleCountdown || 20;
    if (!state.idleStart && state.openLayer !== 'dlgIdle' && now - state.lastInteraction > idleAfter) {
      state.idleStart = now;
      $('#idleText').textContent = L10n().idleText(countdown);
      openLayer('dlgIdle', '#idleStay');
    }
    if (state.idleStart) {
      const left = Math.max(0, countdown - (now - state.idleStart) / 1000);
      $('#idleRing').style.strokeDashoffset = String(552.92 * (1 - left / countdown));
      const secs = Math.ceil(left);
      if ($('#idleCount').textContent !== String(secs)) {
        $('#idleCount').textContent = String(secs);
        $('#idleText').textContent = L10n().idleText(secs);
      }
      if (left <= 0) toAttract();
    }
  }

  function stayActive() {
    state.lastInteraction = performance.now();
    if (state.openLayer === 'dlgIdle') closeLayer();
    state.idleStart = null;
  }
  $('#idleStay').addEventListener('click', stayActive);
  $('#idleRestart').addEventListener('click', () => toAttract());

  ['pointerdown', 'keydown', 'wheel'].forEach((type) => {
    document.addEventListener(type, (e) => {
      state.lastInteraction = performance.now();
      if (state.openLayer === 'dlgIdle' && !e.target.closest('#dlgIdle')) stayActive();
    }, { capture: true, passive: true });
  });

  /* ================================================================== */
  /* Wachtscherm en actieve modus                                       */
  /* ================================================================== */

  function setMode(mode) {
    state.mode = mode;
    stage.classList.toggle('mode-attract', mode === 'attract');
    stage.classList.toggle('mode-active', mode === 'active');
    applyInert();
    requestAnimationFrame(placeMapForMode);
  }

  function toAttract() {
    closeLayer(true);
    state.idleStart = null;
    hideKijkvraag();
    $('#sailToast').hidden = true;
    state.sail = null;
    state.scrub = null;
    if (state.lang !== 'nl') setLanguage('nl');
    if (state.sound) toggleSound(false);
    setMode('attract');
    video.loop = true;
    seek(0);
    state.idx = -2;
    play();
    refreshContentIfChanged();
  }

  function wake() {
    if (state.mode === 'active') return;
    state.lastInteraction = performance.now();
    setMode('active');
    video.loop = false;
    openLayer('dlgStart', '#startGo');
  }
  $('#attract').addEventListener('click', wake);

  /* ================================================================== */
  /* Taal en geluid                                                     */
  /* ================================================================== */

  function setLanguage(lang) {
    state.lang = lang === 'en' ? 'en' : 'nl';
    renderLanguage();
  }

  function renderLanguage() {
    const ui = L10n();
    document.documentElement.lang = state.lang;
    $$('[data-i18n]').forEach((el) => {
      const value = ui[el.dataset.i18n];
      if (typeof value === 'string') el.textContent = value;
    });
    $('#btnLang').setAttribute('aria-label', ui.otherLanguageAria);
    $$('.segment').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang)));
    $('#mapPanel').dataset.attractLabel = ui.mapAttract;
    track.setAttribute('aria-label', ui.trackLabel);
    renderSoundButton();
    renderPlayButton();
    labelStopButtons();
    markers.forEach((m, i) => labelMarker(m, state.stops[i]));
    if (state.content) {
      $('#aboutMakers').textContent = tx(state.content.about && state.content.about.makers);
      const credit = (state.content.settings.map || {}).attribution || '';
      $('#aboutMap').textContent = credit ? `${ui.mapCredit}: ${credit}` : '';
      renderInfo(state.idx === -2 ? indexAt(state.t) : state.idx);
      renderAttractChip(indexAt(state.t));
    }
    if (state.openLayer === 'dlgPhoto') renderPhoto();
    if (state.openLayer === 'dlgEnd') renderEndBridges();
    if (!$('#kijkvraag').classList.contains('is-hidden') && state.stops[state.idx]) {
      $('#kijkvraagText').textContent = tx(state.stops[state.idx].question);
    }
    state.lastSecond = -1;
  }

  $('#btnLang').addEventListener('click', () => setLanguage(state.lang === 'nl' ? 'en' : 'nl'));

  function toggleSound(force) {
    state.sound = typeof force === 'boolean' ? force : !state.sound;
    Sound.setEnabled(state.sound, !video.paused && state.mode === 'active');
    renderSoundButton();
  }
  function renderSoundButton() {
    const b = $('#btnSound');
    b.setAttribute('aria-pressed', String(state.sound));
    $('use', b).setAttribute('href', state.sound ? '#i-sound' : '#i-mute');
    $('span', b).textContent = state.sound ? L10n().soundOn : L10n().soundOff;
  }
  $('#btnSound').addEventListener('click', () => toggleSound());

  /* ================================================================== */
  /* Knoppen onder de film                                              */
  /* ================================================================== */

  $('#btnPlay').addEventListener('click', () => {
    if (state.sail) return;
    if (video.ended || video.currentTime >= duration() - 0.2) {
      seek(0);
      state.idx = -2;
    }
    if (video.paused) play();
    else pause();
  });
  $('#btnNext').addEventListener('click', goNext);
  $('#btnPrev').addEventListener('click', goPrev);

  /* ================================================================== */
  /* Starten                                                            */
  /* ================================================================== */

  async function start() {
    initMap();
    try {
      applyContent(await fetchContent());
    } catch (err) {
      $('#loadError').hidden = false;
      return;
    }
    setMode('attract');
    video.loop = true;
    play();
    requestAnimationFrame(frame);
  }

  // Alleen voor testen en demonstreren (bijvoorbeeld tijdens de presentatie):
  window.oudegracht = {
    wake,
    toAttract,
    showIdleNow() { state.lastInteraction = -1e9; },
    sailToStop,
    get state() { return state; },
  };

  start();
})();

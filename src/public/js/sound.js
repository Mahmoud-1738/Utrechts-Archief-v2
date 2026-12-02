/*
  Geluiden voor de vaartocht (geen muziek, alleen geluiden), gemaakt met de Web Audio API.
  - water: zacht kabbelend water zolang de film speelt
  - bell:  een scheepsbel als de boot bij een nieuwe plek is
  - whoosh: het geluid van snel vooruit- of terugvaren
  Browsers laten geluid pas toe na een aanraking; daarom start init() pas bij de knop "Geluid aan".
*/
(function () {
  'use strict';

  let ctx = null;
  let master = null;
  let waterGain = null;
  let enabled = false;

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);

    // Bruine ruis door een laagdoorlaatfilter klinkt als water; een langzame golf maakt het kabbelend.
    const seconds = 3;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 520;
    waterGain = ctx.createGain();
    waterGain.gain.value = 0;
    const wave = ctx.createOscillator();
    wave.frequency.value = 0.18;
    const waveDepth = ctx.createGain();
    waveDepth.gain.value = 0.05;
    wave.connect(waveDepth).connect(waterGain.gain);
    source.connect(lowpass).connect(waterGain).connect(master);
    source.start();
    wave.start();
  }

  function water(on) {
    if (!ctx || !waterGain) return;
    waterGain.gain.setTargetAtTime(enabled && on ? 0.16 : 0, ctx.currentTime, 0.4);
  }

  function bell() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    [[784, 0.22], [1568, 0.08], [2350, 0.04]].forEach(([freq, volume]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
      osc.connect(gain).connect(master);
      osc.start(now);
      osc.stop(now + 2.3);
    });
  }

  function whoosh(forward) {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const length = ctx.sampleRate * 0.9;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.2;
    band.frequency.setValueAtTime(forward ? 300 : 1800, now);
    band.frequency.exponentialRampToValueAtTime(forward ? 1800 : 300, now + 0.8);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.25, now + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    source.connect(band).connect(gain).connect(master);
    source.start(now);
  }

  window.Sound = {
    get enabled() { return enabled; },
    setEnabled(on, playing) {
      enabled = Boolean(on);
      if (enabled) {
        init();
        if (ctx && ctx.state === 'suspended') ctx.resume();
      }
      water(Boolean(playing));
    },
    water,
    bell,
    whoosh,
  };
})();

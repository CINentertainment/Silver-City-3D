'use strict';

const FieldAudio = (() => {
  const key = 'silver-city-audio-v1';
  const settings = { effects: 60, ambience: 30 };
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    for (const channel of Object.keys(settings)) {
      if ([0, 30, 60, 100].includes(saved?.[channel])) settings[channel] = saved[channel];
    }
  } catch {
    // Browser storage is optional.
  }

  let context, effects, ambience, noise, drone, resuming;
  let inBattle = false;

  function sync() {
    if (!context) return;
    effects.gain.setTargetAtTime(settings.effects / 100, context.currentTime, 0.025);
    ambience.gain.setTargetAtTime(inBattle ? settings.ambience / 100 * 0.055 : 0, context.currentTime, 0.12);
  }

  function unlock() {
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!context) {
        context = new Audio();
        effects = context.createGain();
        ambience = context.createGain();
        effects.gain.value = settings.effects / 100;
        ambience.gain.value = 0;
        effects.connect(context.destination);
        ambience.connect(context.destination);
        noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.24), context.sampleRate);
        const samples = noise.getChannelData(0);
        let seed = 2166136261;
        for (let i = 0; i < samples.length; i++) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          samples[i] = seed / 2147483648 - 1;
        }
      }
      if (context.state !== 'running' && !resuming) {
        resuming = context.resume().catch(() => {}).finally(() => { resuming = null; });
      }
      sync();
    } catch {
      // Audio availability does not affect gameplay.
    }
  }

  function setBattle(active) {
    if (!context) return;
    if (active && !drone) {
      drone = context.createOscillator();
      drone.type = 'sine';
      drone.frequency.value = 53;
      drone.connect(ambience);
      drone.onended = event => event.target.disconnect();
      drone.start();
    } else if (!active && drone) {
      drone.stop(context.currentTime + 0.2);
      drone = null;
    }
    inBattle = active;
    sync();
  }

  function setVolume(channel, level) {
    if (!Object.hasOwn(settings, channel) || ![0, 30, 60, 100].includes(level)) return;
    settings[channel] = level;
    sync();
    try { localStorage.setItem(key, JSON.stringify(settings)); } catch {}
  }

  function envelope(source, tail, at, length, volume) {
    const gain = context.createGain();
    tail.connect(gain);
    gain.connect(effects);
    gain.gain.setValueAtTime(0.001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    source.onended = () => { source.disconnect(); tail.disconnect(); gain.disconnect(); };
    source.start(at);
    source.stop(at + length);
  }

  function tone(at, length, start, end, volume, type = 'triangle') {
    const source = context.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(start, at);
    source.frequency.exponentialRampToValueAtTime(end, at + length);
    envelope(source, source, at, length, volume);
  }

  function burst(at, length, frequency, volume) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    source.connect(filter);
    envelope(source, filter, at, length, volume);
  }

  function strike(cue) {
    if (context?.state === 'running') playStrike(cue);
    else if (resuming) resuming.then(() => playStrike(cue));
  }

  function playStrike({ branch, element, damage, retaliation, blocked }) {
    if (context?.state !== 'running' || !effects) return;
    const at = context.currentTime + (retaliation ? 0.18 : 0.015);
    if (retaliation) tone(at - 0.035, 0.045, 660, 880, 0.08);
    if (['Gun', 'Railgun', 'Carbine'].includes(branch)) {
      burst(at, 0.11, 1300, 0.38);
      tone(at, 0.10, 145, 58, 0.22);
    } else if (branch === 'Crossbow') {
      tone(at, .09, 550, 190, .14);
      burst(at + .035, .075, 1900, .20);
    } else if (branch === 'Staff') {
      tone(at, .14, 330, 580, .13, 'sine');
    } else if (branch === 'Daggers') {
      burst(at, 0.055, 3100, 0.26);
      burst(at + 0.055, 0.06, 3700, 0.24);
    } else {
      burst(at, 0.12, 1950, 0.20);
      tone(at + 0.03, 0.13, 540, 270, 0.10);
    }
    if (damage && element === 'Fire') {
      burst(at + 0.055, 0.20, 780, 0.23);
      tone(at + 0.08, 0.14, 110, 220, 0.13);
    } else if (damage && element === 'Ice') {
      for (const [offset, pitch] of [[0.05, 1680], [0.075, 2380], [0.10, 3150]]) {
        tone(at + offset, 0.11, pitch, pitch * 0.72, 0.085, 'sine');
      }
    }
    if (blocked) {
      tone(at + 0.06, 0.14, 820, 290, 0.23);
      burst(at + 0.06, 0.08, 470, 0.25);
    }
  }

  return { settings, unlock, setBattle, setVolume, strike };
})();

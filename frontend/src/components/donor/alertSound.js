/**
 * @file alertSound.js
 * Synthétiseur sonore basé sur l'API Web Audio (AudioContext) sans fichier externe :
 * génère une sirène d'ambulance deux tons pour les urgences et gère le déblocage autoplay.
 */
let sharedAudioContext = null;
let stopCurrentSound = null;

const HIGH_TONE_HZ = 880; // La5 (ton haut type sirène SAMU/ambulance)
const LOW_TONE_HZ = 659.25; // Mi5 (ton bas — quarte juste européenne)
const GLIDE_SECONDS = 0.025;

function getOrCreateAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new AudioCtx();
  }
  return sharedAudioContext;
}

export function getAudioContextState() {
  if (typeof window === 'undefined') return 'unsupported';
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return 'unsupported';
  return sharedAudioContext ? sharedAudioContext.state : 'suspended';
}

/**
 * Débloque l'AudioContext suite à une interaction utilisateur (contourne le blocage autoplay).
 * Retourne l'état courant : 'running', 'suspended' ou 'unsupported'.
 */
export async function unlockAlertAudio() {
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) return 'unsupported';
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    return ctx.state;
  } catch {
    return getAudioContextState();
  }
}

function stopActiveSound(ctx) {
  if (!stopCurrentSound) return;
  try {
    stopCurrentSound(ctx);
  } catch {
    // Ignorer si déjà arrêté
  } finally {
    stopCurrentSound = null;
  }
}

/**
 * Sirène d'ambulance réaliste deux tons (« pin-pon ») via deux oscillateurs
 * (sawtooth + triangle légèrement désaccordé) filtrés par un passe-bas.
 */
function scheduleAmbulanceSiren(ctx, startTime, { cycles, halfCycleSec, peakGain }) {
  const oscMain = ctx.createOscillator();
  const oscBody = ctx.createOscillator();
  const lowpass = ctx.createBiquadFilter();
  const masterGain = ctx.createGain();

  oscMain.type = 'sawtooth';
  oscBody.type = 'triangle';
  oscBody.detune.setValueAtTime(6, startTime);

  // Filtrage passe-bas pour adoucir les harmoniques aiguës et obtenir un timbre de pavillon réaliste
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(1650, startTime);
  lowpass.Q.setValueAtTime(1.8, startTime);

  const cycleSec = halfCycleSec * 2;
  const totalDuration = cycles * cycleSec;
  const endTime = startTime + totalDuration;

  for (let i = 0; i < cycles; i += 1) {
    const tHigh = startTime + i * cycleSec;
    const tLow = tHigh + halfCycleSec;

    if (i === 0) {
      oscMain.frequency.setValueAtTime(HIGH_TONE_HZ, tHigh);
      oscBody.frequency.setValueAtTime(HIGH_TONE_HZ, tHigh);
    } else {
      oscMain.frequency.setValueAtTime(LOW_TONE_HZ, tHigh);
      oscMain.frequency.exponentialRampToValueAtTime(HIGH_TONE_HZ, tHigh + GLIDE_SECONDS);
      oscBody.frequency.setValueAtTime(LOW_TONE_HZ, tHigh);
      oscBody.frequency.exponentialRampToValueAtTime(HIGH_TONE_HZ, tHigh + GLIDE_SECONDS);
    }

    oscMain.frequency.setValueAtTime(HIGH_TONE_HZ, tLow);
    oscMain.frequency.exponentialRampToValueAtTime(LOW_TONE_HZ, tLow + GLIDE_SECONDS);
    oscBody.frequency.setValueAtTime(HIGH_TONE_HZ, tLow);
    oscBody.frequency.exponentialRampToValueAtTime(LOW_TONE_HZ, tLow + GLIDE_SECONDS);
  }

  // Enveloppe nette sans clic audio
  masterGain.gain.setValueAtTime(0.0001, startTime);
  masterGain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.045);
  masterGain.gain.setValueAtTime(peakGain, Math.max(startTime + 0.05, endTime - 0.1));
  masterGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

  oscMain.connect(lowpass);
  oscBody.connect(lowpass);
  lowpass.connect(masterGain);
  masterGain.connect(ctx.destination);

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    try {
      oscMain.disconnect();
      oscBody.disconnect();
      lowpass.disconnect();
      masterGain.disconnect();
    } catch {
      // Ignorer si déjà déconnecté
    }
  };

  stopCurrentSound = (activeCtx) => {
    try {
      const t = activeCtx.currentTime;
      masterGain.gain.cancelScheduledValues(t);
      masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), t);
      masterGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      oscMain.stop(t + 0.04);
      oscBody.stop(t + 0.04);
    } catch {
      cleanup();
    }
  };

  oscMain.onended = () => {
    if (stopCurrentSound) {
      stopCurrentSound = null;
    }
    cleanup();
  };

  oscMain.start(startTime);
  oscBody.start(startTime);
  oscMain.stop(endTime + 0.03);
  oscBody.stop(endTime + 0.03);
}

/**
 * Signal doux à deux notes pour les alertes de niveau NORMAL.
 */
function scheduleGentleTwoNoteAlert(ctx, startTime) {
  const notes = [
    { time: startTime, freq: 587.33, duration: 0.18, gain: 0.12 },
    { time: startTime + 0.19, freq: 880, duration: 0.28, gain: 0.13 },
  ];

  const nodesToCleanup = [];
  const lastStopTime = startTime + 0.52;

  for (const note of notes) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(note.freq, note.time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, note.time);

    gain.gain.setValueAtTime(0.0001, note.time);
    gain.gain.exponentialRampToValueAtTime(note.gain, note.time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, note.time + note.duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(note.time);
    osc.stop(note.time + note.duration + 0.02);

    nodesToCleanup.push({ osc, filter, gain });
  }

  const cleanupAll = () => {
    for (const { osc, filter, gain } of nodesToCleanup) {
      try {
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // Ignorer
      }
    }
  };

  stopCurrentSound = (activeCtx) => {
    const t = activeCtx.currentTime;
    for (const { osc, gain } of nodesToCleanup) {
      try {
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
        osc.stop(t + 0.04);
      } catch {
        // Ignorer
      }
    }
    cleanupAll();
  };

  nodesToCleanup[nodesToCleanup.length - 1].osc.onended = () => {
    stopCurrentSound = null;
    cleanupAll();
  };

  return lastStopTime;
}

/**
 * Joue le son d'alerte adapté à l'urgence via l'API Web Audio sans fichier externe.
 * - CRITICAL : sirène d'ambulance deux tons (~2,7 s, 4 cycles pin-pon)
 * - URGENT   : sirène d'ambulance courte (~1,52 s, 2 cycles pin-pon)
 * - NORMAL   : signal doux à deux notes
 * Retourne { played: boolean, state: string }.
 */
export async function playAlertSound(urgency = 'URGENT') {
  try {
    const ctx = getOrCreateAudioContext();
    if (!ctx) {
      return { played: false, state: 'unsupported' };
    }

    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (ctx.state !== 'running') {
      return { played: false, state: ctx.state };
    }

    stopActiveSound(ctx);

    const now = ctx.currentTime + 0.03;

    if (urgency === 'CRITICAL') {
      scheduleAmbulanceSiren(ctx, now, {
        cycles: 4,
        halfCycleSec: 0.34,
        peakGain: 0.19,
      });
    } else if (urgency === 'NORMAL') {
      scheduleGentleTwoNoteAlert(ctx, now);
    } else {
      scheduleAmbulanceSiren(ctx, now, {
        cycles: 2,
        halfCycleSec: 0.38,
        peakGain: 0.16,
      });
    }

    return { played: true, state: ctx.state };
  } catch {
    return { played: false, state: getAudioContextState() };
  }
}

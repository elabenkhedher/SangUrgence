let sharedAudioContext = null;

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

function scheduleTone(ctx, startTime, frequency, duration, peakGain = 0.16) {
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(frequency, startTime);

  gainNode.gain.setValueAtTime(0.0001, startTime);
  gainNode.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.02);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);

  oscillator.start(startTime);
  oscillator.stop(startTime + duration + 0.02);
  oscillator.onended = () => {
    try {
      oscillator.disconnect();
      gainNode.disconnect();
    } catch {
      // Ignorer si déjà déconnecté
    }
  };
}

/**
 * Joue un signal sonore court et net via l'API Web Audio sans fichier externe.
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

    const now = ctx.currentTime + 0.02;

    if (urgency === 'CRITICAL') {
      // Double bip d'urgence net et modulé
      scheduleTone(ctx, now, 880, 0.14, 0.18);
      scheduleTone(ctx, now + 0.16, 1174.66, 0.16, 0.18);
      scheduleTone(ctx, now + 0.38, 880, 0.14, 0.16);
      scheduleTone(ctx, now + 0.54, 1174.66, 0.2, 0.16);
    } else {
      // Double note courte et claire
      scheduleTone(ctx, now, 783.99, 0.14, 0.15);
      scheduleTone(ctx, now + 0.16, 1046.5, 0.22, 0.15);
    }

    return { played: true, state: ctx.state };
  } catch {
    return { played: false, state: getAudioContextState() };
  }
}

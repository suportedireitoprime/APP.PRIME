/**
 * Ambiente sonoro natalino (Jingle Bells Calm MP3 em /sounds/natal-bg.mp3).
 * Toca apenas enquanto a tela estiver montada e encerra completamente ao sair.
 */
export function createChristmasAmbience() {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return { stop: () => {}, setMuted: (_m: boolean) => {} };
  }

  const audio = new Audio('/sounds/natal-bg.mp3');
  audio.loop = true;
  audio.volume = 0.22;
  audio.preload = 'auto';

  let stopped = false;
  let muted = false;

  const tryPlay = async () => {
    if (stopped || muted) return;
    try {
      await audio.play();
    } catch {
      // Autoplay bloqueado antes do primeiro gesto — destrava no primeiro toque/clique.
    }
  };

  const onFirstGesture = () => {
    void tryPlay();
  };

  void tryPlay();
  window.addEventListener('pointerdown', onFirstGesture, { once: true, passive: true });
  window.addEventListener('keydown', onFirstGesture, { once: true, passive: true });

  return {
    setMuted: (m: boolean) => {
      muted = m;
      audio.muted = m;
      if (m) {
        audio.pause();
      } else {
        void tryPlay();
      }
    },
    stop: () => {
      stopped = true;
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
      audio.pause();
      audio.currentTime = 0;
      audio.src = '';
    },
  };
}

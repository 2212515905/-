export function useAudio() {
  const audioContextRef = React.useRef<AudioContext | null>(null);

  React.useEffect(() => {
    return () => {
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);

  const playTone = React.useCallback((
    frequency: number,
    duration: number = 200,
    type: OscillatorType = 'sine'
  ) => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }

    const audioContext = audioContextRef.current;
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(
      0.01,
      audioContext.currentTime + duration / 1000
    );

    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration / 1000);
  }, []);

  return {
    playTakeoff: () => playTone(600, 300, 'triangle'),
    playLanding: () => playTone(400, 200, 'sine'),
    playApply: () => playTone(440, 200, 'sine'),
    playError: () => playTone(150, 100, 'square'),
    playGlide: () => playTone(300, 150, 'sine'),
  };
}

import React from 'react';

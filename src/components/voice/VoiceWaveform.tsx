import React from 'react';

interface VoiceWaveformProps {
  isListening: boolean;
  color?: string;
}

export const VoiceWaveform: React.FC<VoiceWaveformProps> = ({ isListening }) => {
  const bars = [8, 16, 24, 32, 20, 28, 14, 22, 10];

  return (
    <div className="flex items-center justify-center gap-1.5 h-12 px-4 py-2 bg-mint-light/80 rounded-full border border-mint">
      {bars.map((defaultHeight, idx) => {
        const animDelay = `${(idx * 0.12).toFixed(2)}s`;
        const animDuration = `${(0.6 + (idx % 3) * 0.2).toFixed(2)}s`;

        return (
          <div
            key={idx}
            className={`w-1.5 rounded-full transition-all ${
              isListening ? 'bg-forest animate-bar' : 'bg-forest/40'
            }`}
            style={{
              height: isListening ? undefined : `${defaultHeight * 0.5}px`,
              animationDelay: animDelay,
              animationDuration: animDuration,
            }}
          />
        );
      })}
    </div>
  );
};

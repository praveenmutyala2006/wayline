import React, { useEffect, useState } from 'react';

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789→·';

export const ScrambleDecode: React.FC<{
  text: string;
  className?: string;
  triggerKey?: string | number;
}> = ({ text, className = '', triggerKey }) => {
  const [display, setDisplay] = useState(text);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(text);
      return;
    }

    let frame = 0;
    const totalFrames = Math.max(12, text.length * 2);
    const id = window.setInterval(() => {
      frame += 1;
      const locked = Math.floor((frame / totalFrames) * text.length);
      const next = text
        .split('')
        .map((ch, idx) => {
          if (ch === ' ') return ' ';
          if (idx < locked) return ch;
          return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        })
        .join('');
      setDisplay(next);
      if (frame >= totalFrames) {
        window.clearInterval(id);
        setDisplay(text);
      }
    }, 26);

    return () => window.clearInterval(id);
  }, [text, triggerKey]);

  return <span className={className}>{display}</span>;
};

export const RotatingWord: React.FC<{
  words: string[];
  intervalMs?: number;
  className?: string;
}> = ({ words, intervalMs = 2400, className = '' }) => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % words.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [words.length, intervalMs]);

  return (
    <span className={`inline-block transition-all duration-300 ${className}`}>
      {words[index]}
    </span>
  );
};

export const MarkerHighlight: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <span
    className={`relative inline-block px-1.5 py-0.5 text-white font-semibold ${className}`}
  >
    <span
      aria-hidden="true"
      className="absolute inset-0 -skew-x-3 rounded bg-[#0D6E52]"
    />
    <span className="relative z-10">{children}</span>
  </span>
);

export const NumberCountUp: React.FC<{
  target: number;
  suffix?: string;
  className?: string;
}> = ({ target, suffix = '', className = '' }) => {
  const [value, setValue] = useState(target);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target);
      return;
    }
    let current = 0;
    const steps = 18;
    const stepVal = target / steps;
    const id = window.setInterval(() => {
      current += stepVal;
      if (current >= target) {
        setValue(target);
        window.clearInterval(id);
      } else {
        setValue(Math.round(current));
      }
    }, 24);
    return () => window.clearInterval(id);
  }, [target]);

  return (
    <span className={className}>
      {value}
      {suffix}
    </span>
  );
};

export const SplitHalves: React.FC<{
  topText: string;
  revealText: string;
  className?: string;
}> = ({ topText, revealText, className = '' }) => {
  const [split, setSplit] = useState(false);

  return (
    <div
      onMouseEnter={() => setSplit(true)}
      onMouseLeave={() => setSplit(false)}
      onFocus={() => setSplit(true)}
      onBlur={() => setSplit(false)}
      tabIndex={0}
      className={`group relative inline-flex cursor-pointer select-none flex-col items-center justify-center py-3 focus:outline-none ${className}`}
      aria-label={`${topText}: ${revealText}`}
    >
      <div className="relative h-9 w-40 overflow-hidden sm:h-10">
        <span
          className={`absolute inset-x-0 top-0 text-center font-display text-3xl font-semibold leading-9 tracking-tight text-[#162032] transition-transform duration-300 sm:text-4xl sm:leading-10 ${
            split ? '-translate-y-2.5 text-[#0D6E52]' : ''
          }`}
          style={{ clipPath: 'inset(0 0 50% 0)' }}
        >
          {topText}
        </span>
        <span
          className={`absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-mono text-[10px] font-semibold tracking-[0.16em] text-[#D97706] transition-opacity duration-200 ${
            split ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {revealText}
        </span>
        <span
          aria-hidden="true"
          className={`absolute inset-x-0 top-0 text-center font-display text-3xl font-semibold leading-9 tracking-tight text-[#162032] transition-transform duration-300 sm:text-4xl sm:leading-10 ${
            split ? 'translate-y-2.5 text-[#162032]' : ''
          }`}
          style={{ clipPath: 'inset(50% 0 0 0)' }}
        >
          {topText}
        </span>
      </div>
    </div>
  );
};

import React, { useRef, useState } from 'react';

interface SplitTextProps {
  text: string;
  className?: string;
}

export const SplitText: React.FC<SplitTextProps> = ({ text, className = '' }) => {
  const words = text.split(' ');
  return (
    <span className={className} aria-label={text}>
      {words.map((word, idx) => (
        <span
          key={`${word}-${idx}`}
          className="inline-block overflow-hidden align-bottom mr-[0.24em]"
        >
          <span
            className="inline-block transition-transform duration-500 ease-out"
            style={{ transitionDelay: `${idx * 32}ms` }}
          >
            {word}
          </span>
        </span>
      ))}
    </span>
  );
};

interface SurfaceCardProps {
  children: React.ReactNode;
  className?: string;
}

export const SpotlightCard: React.FC<SurfaceCardProps> = ({
  children,
  className = '',
}) => {
  return (
    <div
      className={`rounded-xl border border-[#DDE3EC] bg-white shadow-[0_1px_2px_rgba(22,32,50,0.04)] transition-colors duration-150 hover:border-[#BFC9D9] ${className}`}
    >
      {children}
    </div>
  );
};

interface MagnetButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  strength?: number;
}

export const MagnetButton: React.FC<MagnetButtonProps> = ({
  children,
  className = '',
  strength = 0.16,
  type = 'button',
  ...rest
}) => {
  const ref = useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!ref.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = ref.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    setOffset({
      x: (e.clientX - cx) * strength,
      y: (e.clientY - cy) * strength,
    });
  };

  return (
    <button
      ref={ref}
      type={type}
      onMouseMove={handleMove}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
      }}
      className={className}
      {...rest}
    >
      {children}
    </button>
  );
};

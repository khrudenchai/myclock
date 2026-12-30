import { useMemo } from 'react';

interface ConfettiBurstProps {
  triggerKey: number;
}

const COLORS = ['#059669', '#0284C7', '#F59E0B', '#DC2626', '#10B981', '#38BDF8'];

export function ConfettiBurst({ triggerKey }: ConfettiBurstProps) {
  const pieces = useMemo(() => {
    if (triggerKey <= 0) return [];
    return Array.from({ length: 24 }, (_, idx) => {
      const left = 12 + ((idx * 37) % 76);
      const delay = (idx % 6) * 0.04;
      const driftX = ((idx % 2 === 0 ? 1 : -1) * (18 + ((idx * 17) % 52)));
      const spin = (idx % 2 === 0 ? 1 : -1) * (320 + ((idx * 43) % 360));
      const color = COLORS[idx % COLORS.length];
      const isCircle = idx % 3 === 0;
      const size = 7 + (idx % 4) * 2;
      return { idx, left, delay, driftX, spin, color, isCircle, size };
    });
  }, [triggerKey]);

  if (triggerKey <= 0) return null;

  return (
    <div
      key={triggerKey}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-20"
    >
      {pieces.map((p) => (
        <span
          key={p.idx}
          className="animate-confetti absolute top-2 block"
          style={{
            left: `${p.left}%`,
            width: `${p.size}px`,
            height: p.isCircle ? `${p.size}px` : `${p.size * 0.55}px`,
            borderRadius: p.isCircle ? '9999px' : '2px',
            backgroundColor: p.color,
            animationDelay: `${p.delay}s`,
            ['--drift-x' as string]: `${p.driftX}px`,
            ['--spin-deg' as string]: `${p.spin}deg`,
          }}
        />
      ))}
    </div>
  );
}

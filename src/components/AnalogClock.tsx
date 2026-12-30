import React, { useCallback, useRef, useState } from 'react';
import { getHour12, isDaytime, type ThaiTime } from '../utils/thaiTime';

export interface AnalogClockProps {
  time: ThaiTime;
  onChange?: (next: ThaiTime, source: 'minute' | 'hour') => void;
  interactive?: boolean;
  snapStep?: 1 | 5;
  showMinuteRing?: boolean;
  show24HourRing?: boolean;
  showSectorHighlight?: boolean;
  highlightHand?: 'hour' | 'minute' | null;
  ghostTime?: ThaiTime | null;
  sizeClassName?: string;
  ariaLabel?: string;
}

const CX = 200;
const CY = 200;
const CLOCK_RADIUS = 152;

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeSectorPath(cx: number, cy: number, radius: number, endAngleDeg: number): string {
  if (endAngleDeg <= 0) return '';
  if (endAngleDeg >= 360) {
    return [
      `M ${cx} ${cy - radius}`,
      `A ${radius} ${radius} 0 1 1 ${cx} ${cy + radius}`,
      `A ${radius} ${radius} 0 1 1 ${cx} ${cy - radius}`,
      'Z',
    ].join(' ');
  }
  const start = polarToCartesian(cx, cy, radius, 0);
  const end = polarToCartesian(cx, cy, radius, endAngleDeg);
  const largeArc = endAngleDeg > 180 ? 1 : 0;
  return [
    `M ${cx} ${cy}`,
    `L ${start.x} ${start.y}`,
    `A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`,
    'Z',
  ].join(' ');
}

function normalizeAngle(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function angularDistance(a: number, b: number): number {
  const diff = Math.abs(normalizeAngle(a) - normalizeAngle(b));
  return Math.min(diff, 360 - diff);
}

export function AnalogClock({
  time,
  onChange,
  interactive = true,
  snapStep = 1,
  showMinuteRing = false,
  show24HourRing = false,
  showSectorHighlight = false,
  highlightHand = null,
  ghostTime = null,
  sizeClassName = 'w-full max-w-[400px]',
  ariaLabel = 'นาฬิกาแบบเข็มจำลอง',
}: AnalogClockProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingHand, setDraggingHand] = useState<'hour' | 'minute' | null>(null);
  const prevMinuteRef = useRef<number>(time.minute);
  const timeRef = useRef<ThaiTime>(time);
  timeRef.current = time;

  const h12 = getHour12(time.hour24);
  const minuteAngle = time.minute * 6;
  const hourAngle = (h12 % 12) * 30 + time.minute * 0.5;
  const daytime = isDaytime(time.hour24);

  const getPointerAngle = useCallback((clientX: number, clientY: number): number | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 400;
    const y = ((clientY - rect.top) / rect.height) * 400;
    const dx = x - CX;
    const dy = y - CY;
    if (Math.hypot(dx, dy) < 8) return null;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    return normalizeAngle(angle);
  }, []);

  const updateTimeFromPointer = useCallback(
    (hand: 'hour' | 'minute', clientX: number, clientY: number) => {
      if (!onChange) return;
      const angle = getPointerAngle(clientX, clientY);
      if (angle === null) return;
      const current = timeRef.current;

      if (hand === 'minute') {
        const rawMin = angle / 6;
        const stepped = Math.round(rawMin / snapStep) * snapStep;
        const nextMinute = ((stepped % 60) + 60) % 60;
        const prevMinute = prevMinuteRef.current;

        let nextHour24 = current.hour24;
        // Detect crossing 12 o'clock clockwise or counter-clockwise
        if (prevMinute > 42 && nextMinute < 18) {
          nextHour24 = (current.hour24 + 1) % 24;
        } else if (prevMinute < 18 && nextMinute > 42) {
          nextHour24 = (current.hour24 + 23) % 24;
        }

        if (nextMinute !== current.minute || nextHour24 !== current.hour24) {
          prevMinuteRef.current = nextMinute;
          onChange({ hour24: nextHour24, minute: nextMinute }, 'minute');
        }
      } else {
        // Hour hand dragging: preserve current daytime/nighttime window naturally
        const rawHour12 = Math.round(angle / 30) % 12; // 0..11 (0 represents 12)
        const currentIsDay = isDaytime(current.hour24);
        let nextHour24: number;
        if (currentIsDay) {
          nextHour24 = rawHour12 >= 6 ? rawHour12 : rawHour12 + 12;
        } else {
          nextHour24 = rawHour12 >= 6 ? rawHour12 + 12 : rawHour12;
        }
        if (nextHour24 !== current.hour24) {
          onChange({ hour24: nextHour24, minute: current.minute }, 'hour');
        }
      }
    },
    [getPointerAngle, onChange, snapStep]
  );

  const handlePointerDown = (
    e: React.PointerEvent<SVGSVGElement>,
    explicitHand?: 'hour' | 'minute'
  ) => {
    if (!interactive || !onChange) return;
    e.preventDefault();
    const svg = svgRef.current;
    if (!svg) return;

    let hand = explicitHand;
    if (!hand) {
      const angle = getPointerAngle(e.clientX, e.clientY);
      if (angle === null) return;
      const rect = svg.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 400;
      const y = ((e.clientY - rect.top) / rect.height) * 400;
      const dist = Math.hypot(x - CX, y - CY);

      const dMin = angularDistance(angle, minuteAngle);
      const dHour = angularDistance(angle, hourAngle);

      if (dHour < 20 && dHour < dMin && dist < 110) {
        hand = 'hour';
      } else if (dMin < 20) {
        hand = 'minute';
      } else if (dist < 82) {
        hand = 'hour';
      } else {
        hand = 'minute';
      }
    }

    prevMinuteRef.current = timeRef.current.minute;
    setDraggingHand(hand);
    svg.setPointerCapture(e.pointerId);
    updateTimeFromPointer(hand, e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingHand || !interactive) return;
    updateTimeFromPointer(draggingHand, e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingHand) return;
    const svg = svgRef.current;
    if (svg && svg.hasPointerCapture(e.pointerId)) {
      svg.releasePointerCapture(e.pointerId);
    }
    setDraggingHand(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (!interactive || !onChange) return;
    const step = e.shiftKey ? 15 : snapStep;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      const total = (time.hour24 * 60 + time.minute + step) % 1440;
      onChange({ hour24: Math.floor(total / 60), minute: total % 60 }, 'minute');
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      const total = (time.hour24 * 60 + time.minute - step + 1440) % 1440;
      onChange({ hour24: Math.floor(total / 60), minute: total % 60 }, 'minute');
    }
  };

  const hourTip = polarToCartesian(CX, CY, 82, hourAngle);
  const minuteTip = polarToCartesian(CX, CY, 122, minuteAngle);

  const ghostHourAngle = ghostTime
    ? (getHour12(ghostTime.hour24) % 12) * 30 + ghostTime.minute * 0.5
    : 0;
  const ghostMinuteAngle = ghostTime ? ghostTime.minute * 6 : 0;
  const ghostHourTip = polarToCartesian(CX, CY, 82, ghostHourAngle);
  const ghostMinuteTip = polarToCartesian(CX, CY, 122, ghostMinuteAngle);

  const ticks = Array.from({ length: 60 }, (_, i) => i);
  const numbers = Array.from({ length: 12 }, (_, i) => i + 1);

  return (
    <div className={`relative mx-auto select-none ${sizeClassName}`}>
      <svg
        ref={svgRef}
        viewBox="0 0 400 400"
        className={`block h-auto w-full touch-none focus:outline-none focus-visible:ring-4 focus-visible:ring-sky-400/60 focus-visible:rounded-full ${
          interactive ? (draggingHand ? 'cursor-grabbing' : 'cursor-pointer') : 'cursor-default'
        }`}
        role={interactive ? 'slider' : 'img'}
        tabIndex={interactive ? 0 : -1}
        aria-label={ariaLabel}
        aria-valuemin={interactive ? 0 : undefined}
        aria-valuemax={interactive ? 1439 : undefined}
        aria-valuenow={interactive ? time.hour24 * 60 + time.minute : undefined}
        onPointerDown={(e) => handlePointerDown(e)}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
      >
        <defs>
          <filter id="clockShadow" x="-12%" y="-12%" width="124%" height="128%">
            <feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="#0f172a" floodOpacity="0.16" />
          </filter>
          <radialGradient id="faceGrad" cx="40%" cy="30%" r="75%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#F8FAFC" />
          </radialGradient>
        </defs>

        {/* Outer minute helper ring (05, 10, 15 ... 55, 00) */}
        {showMinuteRing && (
          <g>
            <circle
              cx={CX}
              cy={CY}
              r={186}
              fill="rgba(255,255,255,0.92)"
              stroke="#BAE6FD"
              strokeWidth="2"
            />
            {numbers.map((num) => {
              const angle = num * 30;
              const minVal = (num * 5) % 60;
              const label = minVal === 0 ? '00' : String(minVal).padStart(2, '0');
              const pos = polarToCartesian(CX, CY, 173, angle);
              const isCurrent = Math.round(time.minute / 5) % 12 === num % 12 && time.minute % 5 === 0;
              return (
                <text
                  key={`min-${num}`}
                  x={pos.x}
                  y={pos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={isCurrent ? '#0369A1' : '#0284C7'}
                  fontSize={isCurrent ? '16' : '14'}
                  fontWeight={isCurrent ? '700' : '600'}
                  className="tabular-nums font-sans"
                >
                  {label}
                </text>
              );
            })}
          </g>
        )}

        {/* Outer bezel */}
        <circle
          cx={CX}
          cy={CY}
          r={CLOCK_RADIUS + 8}
          fill={daytime ? '#0EA5E9' : '#334155'}
          filter="url(#clockShadow)"
        />
        <circle
          cx={CX}
          cy={CY}
          r={CLOCK_RADIUS + 3}
          fill={daytime ? '#E0F2FE' : '#475569'}
        />

        {/* Main crisp clock dial */}
        <circle cx={CX} cy={CY} r={CLOCK_RADIUS} fill="url(#faceGrad)" />

        {/* Minute pie sector highlight (helps Grade 2 visualize elapsed minutes) */}
        {showSectorHighlight && time.minute > 0 && (
          <path
            d={describeSectorPath(CX, CY, CLOCK_RADIUS - 14, minuteAngle)}
            fill="#0284C7"
            fillOpacity={0.12}
          />
        )}

        {/* 60 tick marks */}
        {ticks.map((i) => {
          const isHour = i % 5 === 0;
          const outer = polarToCartesian(CX, CY, CLOCK_RADIUS - 6, i * 6);
          const inner = polarToCartesian(
            CX,
            CY,
            isHour ? CLOCK_RADIUS - 19 : CLOCK_RADIUS - 13,
            i * 6
          );
          return (
            <line
              key={`tick-${i}`}
              x1={inner.x}
              y1={inner.y}
              x2={outer.x}
              y2={outer.y}
              stroke={isHour ? '#334155' : '#94A3B8'}
              strokeWidth={isHour ? 3.5 : 1.6}
              strokeLinecap="round"
            />
          );
        })}

        {/* Primary 1..12 numerals */}
        {numbers.map((num) => {
          const pos = polarToCartesian(CX, CY, CLOCK_RADIUS - 38, num * 30);
          const isActiveHour = h12 === num;
          return (
            <text
              key={`hr-${num}`}
              x={pos.x}
              y={pos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill={isActiveHour && highlightHand === 'hour' ? '#DC2626' : '#0F172A'}
              fontSize={isActiveHour && highlightHand === 'hour' ? '29' : '25'}
              fontWeight="700"
              className="tabular-nums font-display"
            >
              {num}
            </text>
          );
        })}

        {/* Optional inner 13..24 hour helper ring (afternoon/night in Thai 24h reading) */}
        {show24HourRing && (
          <g>
            <circle
              cx={CX}
              cy={CY}
              r={82}
              fill="none"
              stroke="#FECDD3"
              strokeWidth="1.2"
              strokeDasharray="3 4"
            />
            {numbers.map((num) => {
              const hr24Val = num === 12 ? 24 : num + 12;
              const pos = polarToCartesian(CX, CY, 74, num * 30);
              const matches =
                time.hour24 === hr24Val || (num === 12 && time.hour24 === 0);
              return (
                <text
                  key={`hr24-${num}`}
                  x={pos.x}
                  y={pos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={matches ? '#B91C1C' : '#E11D48'}
                  opacity={matches ? 1 : 0.72}
                  fontSize={matches ? '14' : '12'}
                  fontWeight={matches ? '700' : '600'}
                  className="tabular-nums font-sans"
                >
                  {hr24Val === 24 ? '24/0' : hr24Val}
                </text>
              );
            })}
          </g>
        )}

        {/* Ghost target hands (shown after wrong answer in drag quiz) */}
        {ghostTime && (
          <g opacity="0.85">
            <line
              x1={CX}
              y1={CY}
              x2={ghostHourTip.x}
              y2={ghostHourTip.y}
              stroke="#059669"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray="8 6"
            />
            <line
              x1={CX}
              y1={CY}
              x2={ghostMinuteTip.x}
              y2={ghostMinuteTip.y}
              stroke="#059669"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray="8 6"
            />
            <circle cx={ghostMinuteTip.x} cy={ghostMinuteTip.y} r="7" fill="#059669" />
            <circle cx={ghostHourTip.x} cy={ghostHourTip.y} r="7" fill="#059669" />
          </g>
        )}

        {/* Hour Hand (เข็มสั้น - Coral Red) */}
        <g
          className={interactive ? 'cursor-grab active:cursor-grabbing' : ''}
          opacity={highlightHand === 'minute' ? 0.32 : 1}
          onPointerDown={(e) => {
            if (!interactive) return;
            e.stopPropagation();
            handlePointerDown(
              e as unknown as React.PointerEvent<SVGSVGElement>,
              'hour'
            );
          }}
        >
          {/* Halo when highlighted or dragging */}
          {(highlightHand === 'hour' || draggingHand === 'hour') && (
            <line
              x1={CX}
              y1={CY}
              x2={hourTip.x}
              y2={hourTip.y}
              stroke="#DC2626"
              strokeOpacity="0.22"
              strokeWidth="22"
              strokeLinecap="round"
            />
          )}
          <line
            x1={CX}
            y1={CY}
            x2={hourTip.x}
            y2={hourTip.y}
            stroke="#DC2626"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {/* Subtle inner accent stripe */}
          <line
            x1={CX}
            y1={CY}
            x2={polarToCartesian(CX, CY, 62, hourAngle).x}
            y2={polarToCartesian(CX, CY, 62, hourAngle).y}
            stroke="#FCA5A5"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* Large invisible grab handle at tip for small fingers */}
          {interactive && (
            <circle
              cx={hourTip.x}
              cy={hourTip.y}
              r="22"
              fill={draggingHand === 'hour' ? 'rgba(220,38,38,0.18)' : 'transparent'}
            />
          )}
        </g>

        {/* Minute Hand (เข็มยาว - Cerulean Blue) */}
        <g
          className={interactive ? 'cursor-grab active:cursor-grabbing' : ''}
          opacity={highlightHand === 'hour' ? 0.32 : 1}
          onPointerDown={(e) => {
            if (!interactive) return;
            e.stopPropagation();
            handlePointerDown(
              e as unknown as React.PointerEvent<SVGSVGElement>,
              'minute'
            );
          }}
        >
          {(highlightHand === 'minute' || draggingHand === 'minute') && (
            <line
              x1={CX}
              y1={CY}
              x2={minuteTip.x}
              y2={minuteTip.y}
              stroke="#0284C7"
              strokeOpacity="0.22"
              strokeWidth="18"
              strokeLinecap="round"
            />
          )}
          <line
            x1={CX}
            y1={CY}
            x2={minuteTip.x}
            y2={minuteTip.y}
            stroke="#0284C7"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <line
            x1={CX}
            y1={CY}
            x2={polarToCartesian(CX, CY, 102, minuteAngle).x}
            y2={polarToCartesian(CX, CY, 102, minuteAngle).y}
            stroke="#BAE6FD"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {interactive && (
            <>
              <circle
                cx={minuteTip.x}
                cy={minuteTip.y}
                r="7"
                fill="#FFFFFF"
                stroke="#0284C7"
                strokeWidth="3"
              />
              <circle
                cx={minuteTip.x}
                cy={minuteTip.y}
                r="24"
                fill={draggingHand === 'minute' ? 'rgba(2,132,199,0.18)' : 'transparent'}
              />
            </>
          )}
        </g>

        {/* Center cap */}
        <circle cx={CX} cy={CY} r="11" fill="#0F172A" />
        <circle cx={CX} cy={CY} r="4.5" fill="#F8FAFC" />
      </svg>
    </div>
  );
}

import type { PlayerColor } from '../types/game';

interface DiceProps {
  value: number | null;
  rolling: boolean;
  canRoll: boolean;
  accentColor: PlayerColor;
  onRoll: () => void;
}

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

const ACCENT_RING: Record<PlayerColor, string> = {
  red: 'ring-red-500/80 shadow-red-500/25',
  green: 'ring-emerald-500/80 shadow-emerald-500/25',
  yellow: 'ring-amber-400/80 shadow-amber-400/25',
  blue: 'ring-blue-500/80 shadow-blue-500/25',
};

export function Dice({ value, rolling, canRoll, accentColor, onRoll }: DiceProps) {
  const displayValue = value ?? 1;
  const pips = PIP_POSITIONS[displayValue] ?? PIP_POSITIONS[1];

  return (
    <button
      type="button"
      onClick={onRoll}
      disabled={!canRoll || rolling}
      aria-label={canRoll ? 'Roll dice' : `Dice showing ${value ?? 'ready'}`}
      className={`group relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-white to-slate-100 p-2 shadow-xl transition-all duration-150 ${
        rolling ? 'animate-dice-roll' : ''
      } ${
        canRoll
          ? `cursor-pointer ring-4 ${ACCENT_RING[accentColor]} hover:scale-105 active:scale-95`
          : 'cursor-not-allowed opacity-75 ring-2 ring-slate-700'
      }`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full">
        <rect
          x="4"
          y="4"
          width="92"
          height="92"
          rx="18"
          fill="#ffffff"
          stroke="#cbd5e1"
          strokeWidth="4"
        />
        {value === null ? (
          <text
            x="50"
            y="62"
            textAnchor="middle"
            fontSize="36"
            fontWeight="800"
            fill="#475569"
          >
            ?
          </text>
        ) : (
          pips.map(([cx, cy], idx) => (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r="9.2"
              fill={displayValue === 6 ? '#dc2626' : '#0f172a'}
            />
          ))
        )}
      </svg>
    </button>
  );
}

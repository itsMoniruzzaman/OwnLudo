import { useMemo } from 'react';
import {
  HOME_STRETCH_COORDS,
  MAIN_TRACK_COORDS,
  STAR_TRACK_INDICES,
  START_TRACK_INDICES,
  YARD_SLOT_COORDS,
  getTokenBoardCoord,
} from '../engine/ludoEngine';
import type { PlayerColor, RoomPlayer } from '../types/game';

interface LudoBoardProps {
  players: RoomPlayer[];
  myUserId: string;
  currentTurnSeat: number | null;
  validTokenIndices: number[];
  canSelectToken: boolean;
  onSelectToken: (tokenIndex: number) => void;
}

const CELL = 40;
const BOARD_SIZE = CELL * 15; // 600x600 SVG coordinate space

const PALETTE: Record<
  PlayerColor,
  { fill: string; soft: string; stroke: string; token: string; tokenDark: string }
> = {
  red: {
    fill: '#ef4444',
    soft: '#fee2e2',
    stroke: '#b91c1c',
    token: '#dc2626',
    tokenDark: '#7f1d1d',
  },
  green: {
    fill: '#22c55e',
    soft: '#dcfce7',
    stroke: '#15803d',
    token: '#16a34a',
    tokenDark: '#14532d',
  },
  yellow: {
    fill: '#eab308',
    soft: '#fef9c3',
    stroke: '#a16207',
    token: '#ca8a04',
    tokenDark: '#713f12',
  },
  blue: {
    fill: '#3b82f6',
    soft: '#dbeafe',
    stroke: '#1d4ed8',
    token: '#2563eb',
    tokenDark: '#1e3a8a',
  },
};

const STACK_OFFSETS: ReadonlyArray<[number, number]> = [
  [-6, -6],
  [6, -6],
  [-6, 6],
  [6, 6],
  [0, 0],
];

function StarIcon({ cx, cy }: { cx: number; cy: number }) {
  const points = useMemo(() => {
    const pts: string[] = [];
    const outer = 11;
    const inner = 4.8;
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? outer : inner;
      const angle = (Math.PI / 5) * i - Math.PI / 2;
      pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [cx, cy]);

  return (
    <polygon
      points={points}
      fill="#94a3b8"
      fillOpacity="0.45"
      stroke="#64748b"
      strokeWidth="1"
    />
  );
}

interface PositionedToken {
  key: string;
  player: RoomPlayer;
  tokenIndex: number;
  progress: number;
  cx: number;
  cy: number;
  isSelectable: boolean;
}

export function LudoBoard({
  players,
  myUserId,
  currentTurnSeat,
  validTokenIndices,
  canSelectToken,
  onSelectToken,
}: LudoBoardProps) {
  const playerByColor = useMemo(() => {
    const map = new Map<PlayerColor, RoomPlayer>();
    for (const p of players) map.set(p.color, p);
    return map;
  }, [players]);

  const positionedTokens = useMemo<PositionedToken[]>(() => {
    const raw: Array<{
      player: RoomPlayer;
      tokenIndex: number;
      progress: number;
      baseX: number;
      baseY: number;
      bucketKey: string;
      isSelectable: boolean;
    }> = [];

    for (const player of players) {
      const isMine = player.user_id === myUserId;
      for (let tIdx = 0; tIdx < 4; tIdx += 1) {
        const progress = player.tokens[tIdx];
        const coord = getTokenBoardCoord(player.color, tIdx, progress);
        const baseX = (coord.col + 0.5) * CELL;
        const baseY = (coord.row + 0.5) * CELL;
        const bucketKey = `${Math.round(baseX)}_${Math.round(baseY)}`;
        const isSelectable =
          canSelectToken && isMine && validTokenIndices.includes(tIdx);

        raw.push({
          player,
          tokenIndex: tIdx,
          progress,
          baseX,
          baseY,
          bucketKey,
          isSelectable,
        });
      }
    }

    const buckets = new Map<string, typeof raw>();
    for (const item of raw) {
      const list = buckets.get(item.bucketKey) ?? [];
      list.push(item);
      buckets.set(item.bucketKey, list);
    }

    const result: PositionedToken[] = [];
    for (const group of buckets.values()) {
      group.forEach((item, idx) => {
        const [dx, dy] =
          group.length === 1
            ? [0, 0]
            : STACK_OFFSETS[idx % STACK_OFFSETS.length];
        result.push({
          key: `${item.player.color}-${item.tokenIndex}`,
          player: item.player,
          tokenIndex: item.tokenIndex,
          progress: item.progress,
          cx: item.baseX + dx,
          cy: item.baseY + dy,
          isSelectable: item.isSelectable,
        });
      });
    }

    // Render selectable tokens last so they sit on top for effortless tapping
    result.sort((a, b) => Number(a.isSelectable) - Number(b.isSelectable));
    return result;
  }, [canSelectToken, myUserId, players, validTokenIndices]);

  const yards: Array<{ color: PlayerColor; x: number; y: number }> = [
    { color: 'red', x: 0, y: 0 },
    { color: 'green', x: 9 * CELL, y: 0 },
    { color: 'yellow', x: 9 * CELL, y: 9 * CELL },
    { color: 'blue', x: 0, y: 9 * CELL },
  ];

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[560px] select-none overflow-hidden rounded-2xl border-4 border-slate-800 bg-white shadow-2xl">
      <svg
        viewBox={`0 0 ${BOARD_SIZE} ${BOARD_SIZE}`}
        className="h-full w-full"
        role="img"
        aria-label="Interactive Classic Ludo Board"
      >
        {/* Board background */}
        <rect x="0" y="0" width={BOARD_SIZE} height={BOARD_SIZE} fill="#f8fafc" />

        {/* 52-square main outer track */}
        {MAIN_TRACK_COORDS.map((coord, idx) => {
          const x = coord.col * CELL;
          const y = coord.row * CELL;
          let fill = '#ffffff';
          if (idx === START_TRACK_INDICES.red) fill = PALETTE.red.fill;
          else if (idx === START_TRACK_INDICES.green) fill = PALETTE.green.fill;
          else if (idx === START_TRACK_INDICES.yellow) fill = PALETTE.yellow.fill;
          else if (idx === START_TRACK_INDICES.blue) fill = PALETTE.blue.fill;

          const isStart = Object.values(START_TRACK_INDICES).includes(idx);
          const isStar = STAR_TRACK_INDICES.has(idx);

          return (
            <g key={`track-${idx}`}>
              <rect
                x={x}
                y={y}
                width={CELL}
                height={CELL}
                fill={fill}
                stroke="#cbd5e1"
                strokeWidth="1.2"
              />
              {isStar && <StarIcon cx={x + CELL / 2} cy={y + CELL / 2} />}
              {isStart && (
                <circle
                  cx={x + CELL / 2}
                  cy={y + CELL / 2}
                  r="6"
                  fill="#ffffff"
                  fillOpacity="0.45"
                />
              )}
            </g>
          );
        })}

        {/* Colored private home stretches */}
        {(Object.keys(HOME_STRETCH_COORDS) as PlayerColor[]).map((color) =>
          HOME_STRETCH_COORDS[color].map((coord, stepIdx) => (
            <rect
              key={`home-${color}-${stepIdx}`}
              x={coord.col * CELL}
              y={coord.row * CELL}
              width={CELL}
              height={CELL}
              fill={PALETTE[color].fill}
              fillOpacity="0.88"
              stroke="#ffffff"
              strokeWidth="1.2"
            />
          ))
        )}

        {/* Center 3x3 Home Triangles */}
        <g>
          {/* Red left triangle */}
          <polygon
            points={`${6 * CELL},${6 * CELL} ${6 * CELL},${9 * CELL} ${7.5 * CELL},${7.5 * CELL}`}
            fill={PALETTE.red.fill}
            stroke="#ffffff"
            strokeWidth="2"
          />
          {/* Green top triangle */}
          <polygon
            points={`${6 * CELL},${6 * CELL} ${9 * CELL},${6 * CELL} ${7.5 * CELL},${7.5 * CELL}`}
            fill={PALETTE.green.fill}
            stroke="#ffffff"
            strokeWidth="2"
          />
          {/* Yellow right triangle */}
          <polygon
            points={`${9 * CELL},${6 * CELL} ${9 * CELL},${9 * CELL} ${7.5 * CELL},${7.5 * CELL}`}
            fill={PALETTE.yellow.fill}
            stroke="#ffffff"
            strokeWidth="2"
          />
          {/* Blue bottom triangle */}
          <polygon
            points={`${6 * CELL},${9 * CELL} ${9 * CELL},${9 * CELL} ${7.5 * CELL},${7.5 * CELL}`}
            fill={PALETTE.blue.fill}
            stroke="#ffffff"
            strokeWidth="2"
          />
          <circle
            cx={7.5 * CELL}
            cy={7.5 * CELL}
            r="14"
            fill="#ffffff"
            fillOpacity="0.92"
            stroke="#cbd5e1"
            strokeWidth="1.5"
          />
          <text
            x={7.5 * CELL}
            y={7.5 * CELL + 4}
            textAnchor="middle"
            fontSize="9"
            fontWeight="800"
            fill="#0f172a"
          >
            HOME
          </text>
        </g>

        {/* Four 6x6 Corner Yards */}
        {yards.map(({ color, x, y }) => {
          const occupant = playerByColor.get(color);
          const isTurn = occupant !== undefined && occupant.seat_index === currentTurnSeat;
          const colors = PALETTE[color];

          return (
            <g key={`yard-${color}`}>
              <rect
                x={x}
                y={y}
                width={6 * CELL}
                height={6 * CELL}
                fill={colors.fill}
                stroke={isTurn ? '#0f172a' : colors.stroke}
                strokeWidth={isTurn ? 4 : 1.5}
              />
              {/* Inner white yard frame */}
              <rect
                x={x + CELL * 0.85}
                y={y + CELL * 0.85}
                width={4.3 * CELL}
                height={4.3 * CELL}
                rx="16"
                fill="#ffffff"
                stroke={colors.stroke}
                strokeOpacity="0.35"
                strokeWidth="2"
              />
              {/* 4 token home circles */}
              {YARD_SLOT_COORDS[color].map((slot, sIdx) => (
                <circle
                  key={`slot-${color}-${sIdx}`}
                  cx={(slot.col + 0.5) * CELL}
                  cy={(slot.row + 0.5) * CELL}
                  r="15"
                  fill={colors.soft}
                  stroke={colors.fill}
                  strokeWidth="2.2"
                />
              ))}
              {/* Player label badge on yard */}
              {occupant && (
                <g>
                  <rect
                    x={x + 12}
                    y={y + 6}
                    width={6 * CELL - 24}
                    height={22}
                    rx="11"
                    fill="#0f172a"
                    fillOpacity={isTurn ? '0.92' : '0.68'}
                  />
                  <text
                    x={x + 3 * CELL}
                    y={y + 20.5}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="#ffffff"
                  >
                    {occupant.display_name}
                    {occupant.user_id === myUserId ? ' (You)' : ''}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Interactive Tokens */}
        {positionedTokens.map((t) => {
          const colors = PALETTE[t.player.color];
          return (
            <g
              key={t.key}
              className="ludo-token-transition"
              style={{
                transform: `translate(${t.cx}px, ${t.cy}px)`,
                cursor: t.isSelectable ? 'pointer' : 'default',
              }}
              onClick={() => {
                if (t.isSelectable) {
                  onSelectToken(t.tokenIndex);
                }
              }}
              role={t.isSelectable ? 'button' : undefined}
              tabIndex={t.isSelectable ? 0 : undefined}
              aria-label={`${t.player.color} token ${t.tokenIndex + 1}`}
              onKeyDown={(e) => {
                if (t.isSelectable && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onSelectToken(t.tokenIndex);
                }
              }}
            >
              {/* Pulsing selection halo for legally movable tokens */}
              {t.isSelectable && (
                <circle
                  cx="0"
                  cy="0"
                  r="19"
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth="3.2"
                  strokeDasharray="5 3"
                  className="animate-token-pulse"
                />
              )}
              {/* Drop shadow */}
              <circle cx="0" cy="2.5" r="12.5" fill="#0f172a" fillOpacity="0.28" />
              {/* Outer token body */}
              <circle
                cx="0"
                cy="0"
                r="12.5"
                fill={colors.token}
                stroke="#ffffff"
                strokeWidth="2.6"
              />
              {/* Inner highlight ring */}
              <circle
                cx="0"
                cy="0"
                r="6.2"
                fill={colors.soft}
                stroke={colors.tokenDark}
                strokeWidth="1.2"
              />
              <text
                x="0"
                y="3.3"
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="800"
                fill={colors.tokenDark}
              >
                {t.tokenIndex + 1}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

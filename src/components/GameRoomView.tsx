import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  LogOut,
  Play,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { HOME_PROGRESS } from '../engine/ludoEngine';
import { useGameRoom } from '../hooks/useGameRoom';
import type { AuthorizedProfile, PlayerColor } from '../types/game';
import { Dice } from './Dice';
import { LudoBoard } from './LudoBoard';

interface GameRoomViewProps {
  roomId: string;
  profile: AuthorizedProfile;
  onExitToDashboard: () => void;
}

const COLOR_BADGE: Record<PlayerColor, string> = {
  red: 'bg-red-500/20 text-red-300 border-red-500/40',
  green: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  yellow: 'bg-amber-400/20 text-amber-200 border-amber-400/40',
  blue: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
};

const COLOR_DOT: Record<PlayerColor, string> = {
  red: 'bg-red-500',
  green: 'bg-emerald-500',
  yellow: 'bg-amber-400',
  blue: 'bg-blue-500',
};

export function GameRoomView({ roomId, profile, onExitToDashboard }: GameRoomViewProps) {
  const {
    room,
    players,
    onlineUserIds,
    myPlayer,
    isMyTurn,
    isStaleSession,
    validTokenIndices,
    loading,
    actionBusy,
    rolling,
    error,
    clearError,
    claimSession,
    toggleReady,
    startGame,
    rollDice,
    moveToken,
    leaveRoom,
    abandonGame,
  } = useGameRoom(roomId, profile);

  const [copied, setCopied] = useState(false);

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.room_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in non-HTTPS contexts
    }
  };

  const handleLeave = async () => {
    await leaveRoom();
    onExitToDashboard();
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <div className="flex items-center gap-3 text-sm font-medium">
          <RefreshCw className="h-5 w-5 animate-spin text-amber-400" />
          Loading game room...
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 text-center">
        <p className="mb-4 text-base text-slate-300">This game room is no longer available.</p>
        <button
          type="button"
          onClick={onExitToDashboard}
          className="rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  const isHost = room.host_user_id === profile.user_id;
  const allJoined = players.length === room.max_players;
  const allReady = players.every((p) => p.is_ready);
  const activeTurnPlayer = players.find((p) => p.seat_index === room.current_turn_seat) ?? null;
  const winnerPlayer = players.find((p) => p.user_id === room.winner_user_id) ?? null;

  const canRoll =
    room.status === 'playing' &&
    isMyTurn &&
    room.turn_phase === 'awaiting_roll' &&
    !isStaleSession &&
    !actionBusy;

  const canSelectToken =
    room.status === 'playing' &&
    isMyTurn &&
    room.turn_phase === 'awaiting_move' &&
    !isStaleSession &&
    !actionBusy;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 px-3 py-4 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-4">
        {/* Room Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-3 shadow-lg">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/90 px-3 py-1.5 font-mono text-sm font-bold tracking-widest text-amber-300 transition hover:border-amber-400/60"
              title="Copy Room ID"
            >
              {room.room_code}
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-slate-400" />
              )}
            </button>
            <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-200">
              {room.mode === '2p' ? '2-Player' : '4-Player'}
            </span>
            <span className="hidden rounded-full bg-slate-800/80 px-2.5 py-1 text-xs capitalize text-slate-300 sm:inline-block">
              {room.status}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isHost && room.status === 'playing' && (
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void abandonGame()}
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300 transition hover:bg-red-500/20"
              >
                End Match
              </button>
            )}
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => void handleLeave()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Leave Game
            </button>
          </div>
        </header>

        {/* Duplicate-session protection banner */}
        {isStaleSession && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
              <span>
                Your account is currently active in another tab or device. Take over here to roll or
                move tokens.
              </span>
            </div>
            <button
              type="button"
              disabled={actionBusy}
              onClick={() => void claimSession()}
              className="rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
            >
              Take Over Session
            </button>
          </div>
        )}

        {/* Error banner */}
        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={clearError}
              className="text-xs font-semibold text-red-300 underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* WAITING LOBBY VIEW */}
        {room.status === 'waiting' ? (
          <div className="mx-auto max-w-xl rounded-3xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl">
            <div className="mb-6 text-center">
              <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                Share this Room ID with your friends
              </p>
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="mt-2 inline-flex items-center gap-3 rounded-2xl border border-amber-400/40 bg-slate-950 px-6 py-3 font-mono text-3xl font-extrabold tracking-[0.3em] text-amber-300 transition hover:bg-slate-900"
              >
                {room.room_code}
                {copied ? (
                  <Check className="h-5 w-5 text-emerald-400" />
                ) : (
                  <Copy className="h-5 w-5 text-slate-400" />
                )}
              </button>
              <p className="mt-2 text-xs text-slate-400">
                Waiting for {players.length} of {room.max_players} players to join &amp; ready up
              </p>
            </div>

            <div className="space-y-2.5">
              {players.map((p) => {
                const online = onlineUserIds.has(p.user_id);
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950/70 px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className={`h-3.5 w-3.5 rounded-full ${COLOR_DOT[p.color]}`} />
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {p.display_name}
                          {p.user_id === room.host_user_id ? ' · Host' : ''}
                          {p.user_id === profile.user_id ? ' (You)' : ''}
                        </p>
                        <p className="text-xs capitalize text-slate-400">{p.color} seat</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      {online ? (
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                          <Wifi className="h-3.5 w-3.5" /> Online
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <WifiOff className="h-3.5 w-3.5" /> Offline
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          p.is_ready
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {p.is_ready ? 'Ready' : 'Not Ready'}
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* Empty seat placeholders */}
              {Array.from({ length: Math.max(0, room.max_players - players.length) }).map(
                (_, idx) => (
                  <div
                    key={`empty-${idx}`}
                    className="flex items-center justify-between rounded-2xl border border-dashed border-slate-800 bg-slate-950/30 px-4 py-3 text-xs text-slate-500"
                  >
                    <span>Waiting for authorized player...</span>
                    <span>Open seat</span>
                  </div>
                )
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              {myPlayer && (
                <button
                  type="button"
                  disabled={actionBusy || isStaleSession}
                  onClick={() => void toggleReady()}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-700 disabled:opacity-50"
                >
                  {myPlayer.is_ready ? 'Mark Not Ready' : 'Mark Ready'}
                </button>
              )}

              {isHost && (
                <button
                  type="button"
                  disabled={!allJoined || !allReady || actionBusy || isStaleSession}
                  onClick={() => void startGame()}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-400/20 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Play className="h-4 w-4" />
                  Start Match
                </button>
              )}
            </div>
          </div>
        ) : (
          /* ACTIVE / FINISHED GAME VIEW */
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            {/* Left: Classic Interactive SVG Ludo Board */}
            <div className="space-y-3">
              <LudoBoard
                players={players}
                myUserId={profile.user_id}
                currentTurnSeat={room.current_turn_seat}
                validTokenIndices={validTokenIndices}
                canSelectToken={canSelectToken}
                onSelectToken={(idx) => void moveToken(idx)}
              />
            </div>

            {/* Right: Controls, Turn Indicator & Player Cards */}
            <aside className="space-y-4">
              {/* Turn & Dice Control Card */}
              <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-5 shadow-xl">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Current Turn
                    </p>
                    {room.status === 'finished' ? (
                      <p className="mt-0.5 truncate text-lg font-extrabold text-amber-300">
                        Match Complete
                      </p>
                    ) : room.status === 'abandoned' ? (
                      <p className="mt-0.5 truncate text-lg font-extrabold text-slate-400">
                        Match Ended
                      </p>
                    ) : activeTurnPlayer ? (
                      <div className="mt-1 flex items-center gap-2">
                        <span
                          className={`h-3 w-3 shrink-0 rounded-full ${COLOR_DOT[activeTurnPlayer.color]}`}
                        />
                        <span className="truncate text-base font-bold text-white">
                          {activeTurnPlayer.display_name}
                          {activeTurnPlayer.user_id === profile.user_id ? ' (You)' : ''}
                        </span>
                      </div>
                    ) : null}

                    <p className="mt-1.5 text-xs text-slate-300">
                      {room.status === 'playing' && isMyTurn && room.turn_phase === 'awaiting_roll'
                        ? 'Tap the dice to roll!'
                        : room.status === 'playing' && isMyTurn && room.turn_phase === 'awaiting_move'
                          ? `Rolled ${room.last_dice_value} — tap a highlighted token.`
                          : room.last_action_summary}
                    </p>
                  </div>

                  <Dice
                    value={room.last_dice_value}
                    rolling={rolling}
                    canRoll={canRoll}
                    accentColor={activeTurnPlayer?.color ?? 'red'}
                    onRoll={() => void rollDice()}
                  />
                </div>

                {/* Quick mobile-friendly Roll CTA button */}
                {canRoll && (
                  <button
                    type="button"
                    onClick={() => void rollDice()}
                    className="mt-4 w-full rounded-xl bg-amber-400 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-400/20 transition hover:bg-amber-300 active:scale-[0.99]"
                  >
                    Roll Dice
                  </button>
                )}

                {/* Quick token buttons when multiple valid tokens exist (helpful on small screens) */}
                {canSelectToken && validTokenIndices.length > 0 && (
                  <div className="mt-4">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Valid Moves (Dice: {room.last_dice_value})
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {validTokenIndices.map((tIdx) => (
                        <button
                          key={tIdx}
                          type="button"
                          onClick={() => void moveToken(tIdx)}
                          className="rounded-xl border border-amber-400/50 bg-amber-400/10 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-400/20"
                        >
                          Move Token #{tIdx + 1}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Players Roster */}
              <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-4 shadow-xl">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Players
                </h3>
                <div className="space-y-2.5">
                  {players.map((p) => {
                    const homeCount = p.tokens.filter((t) => t === HOME_PROGRESS).length;
                    const isTurn =
                      room.status === 'playing' && room.current_turn_seat === p.seat_index;
                    const online = onlineUserIds.has(p.user_id);

                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between rounded-2xl border px-3.5 py-2.5 transition ${
                          isTurn
                            ? 'border-amber-400/60 bg-amber-400/10'
                            : 'border-slate-800 bg-slate-950/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${COLOR_BADGE[p.color]}`}
                            >
                              {p.color}
                            </span>
                            <span className="truncate text-sm font-semibold text-white">
                              {p.display_name}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {homeCount}/4 tokens home
                          </p>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                            online ? 'text-emerald-400' : 'text-slate-500'
                          }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${
                              online ? 'bg-emerald-400' : 'bg-slate-600'
                            }`}
                          />
                          {online ? 'Online' : 'Offline'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Live Match Status */}
              <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 px-4 py-3 text-xs text-slate-400">
                <span className="font-semibold text-slate-300">Status: </span>
                {room.last_action_summary}
              </div>
            </aside>
          </div>
        )}

        {/* Winner Announcement Modal */}
        {room.status === 'finished' && winnerPlayer && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 px-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-3xl border border-amber-400/40 bg-slate-900 p-7 text-center shadow-2xl">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300">
                <Crown className="h-9 w-9" />
              </div>
              <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
                Winner Announced
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-white">
                {winnerPlayer.display_name} Wins!
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                All four <span className="font-semibold capitalize">{winnerPlayer.color}</span>{' '}
                tokens reached home safely.
              </p>
              <button
                type="button"
                onClick={onExitToDashboard}
                className="mt-6 w-full rounded-xl bg-amber-400 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
              >
                Return to Dashboard
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

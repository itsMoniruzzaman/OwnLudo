import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Dice5,
  LogOut,
  Plus,
  RefreshCw,
  Users,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatServerError } from '../lib/errorMessages';
import { getTabSessionId } from '../lib/session';
import { supabase } from '../lib/supabase';
import type { GameMode, GameRoom } from '../types/game';

interface DashboardProps {
  onOpenRoom: (roomId: string) => void;
}

interface RoomSummary extends GameRoom {
  player_count: number;
  is_member: boolean;
}

export function Dashboard({ onOpenRoom }: DashboardProps) {
  const { profile, signOut } = useAuth();
  const sessionId = useMemo(() => getTabSessionId(), []);
  const [selectedMode, setSelectedMode] = useState<GameMode>('2p');
  const [joinCode, setJoinCode] = useState('');
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadRooms = useCallback(async () => {
    if (!profile) return;
    setLoadingRooms(true);
    try {
      const { data: roomRows, error: roomErr } = await supabase
        .from('game_rooms')
        .select('*')
        .in('status', ['waiting', 'playing'])
        .order('updated_at', { ascending: false })
        .limit(12);

      if (roomErr) throw roomErr;
      const list = (roomRows as GameRoom[] | null) ?? [];
      if (list.length === 0) {
        setRooms([]);
        return;
      }

      const roomIds = list.map((r) => r.id);
      const { data: playerRows } = await supabase
        .from('room_players')
        .select('room_id, user_id')
        .in('room_id', roomIds);

      const countMap = new Map<string, number>();
      const memberSet = new Set<string>();
      for (const row of playerRows ?? []) {
        const rid = row.room_id as string;
        countMap.set(rid, (countMap.get(rid) ?? 0) + 1);
        if (row.user_id === profile.user_id) {
          memberSet.add(rid);
        }
      }

      const summaries: RoomSummary[] = list.map((r) => ({
        ...r,
        player_count: countMap.get(r.id) ?? 0,
        is_member: memberSet.has(r.id),
      }));

      setRooms(summaries);
    } catch (err) {
      setError(formatServerError(err));
    } finally {
      setLoadingRooms(false);
    }
  }, [profile]);

  useEffect(() => {
    void loadRooms();

    const channel = supabase
      .channel('dashboard-rooms-feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_rooms' }, () => {
        void loadRooms();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_players' }, () => {
        void loadRooms();
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadRooms]);

  const handleCreateRoom = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const { data, error: rpcErr } = await supabase.rpc('create_game_room', {
        p_mode: selectedMode,
        p_session_id: sessionId,
      });
      if (rpcErr) throw rpcErr;
      const created = data as GameRoom;
      onOpenRoom(created.id);
    } catch (err) {
      setError(formatServerError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (codeToJoin: string) => {
    const cleaned = codeToJoin.trim().toUpperCase();
    if (!cleaned || busy) return;
    setBusy(true);
    setError(null);
    try {
      const { data, error: rpcErr } = await supabase.rpc('join_game_room', {
        p_room_code: cleaned,
        p_session_id: sessionId,
      });
      if (rpcErr) throw rpcErr;
      const joined = data as GameRoom;
      onOpenRoom(joined.id);
    } catch (err) {
      setError(formatServerError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleJoinRoom(joinCode);
  };

  const myActiveRooms = rooms.filter((r) => r.is_member);
  const openLobbies = rooms.filter((r) => !r.is_member && r.status === 'waiting');

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Top Bar */}
        <header className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/80 px-5 py-4 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 grid-cols-2 gap-1 rounded-xl bg-slate-800 p-1.5 ring-1 ring-slate-700">
              <span className="rounded-sm bg-red-500" />
              <span className="rounded-sm bg-emerald-500" />
              <span className="rounded-sm bg-blue-500" />
              <span className="rounded-sm bg-amber-400" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400">Welcome back</p>
              <h1 className="text-lg font-bold text-white">
                {profile?.display_name}{' '}
                <span className="text-xs font-normal text-slate-400">(@{profile?.username})</span>
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200"
          >
            {error}
          </div>
        )}

        {/* Active Game Status / Reconnect */}
        <section className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-300">
              <Dice5 className="h-4 w-4 text-amber-400" />
              Active Game Status
            </h2>
            <button
              type="button"
              onClick={() => void loadRooms()}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {myActiveRooms.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-800 bg-slate-950/50 px-4 py-5 text-center text-sm text-slate-400">
              You have no active matches right now. Create a room or join a friend&apos;s Room ID below.
            </p>
          ) : (
            <div className="space-y-3">
              {myActiveRooms.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/5 px-4 py-3.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-base font-bold tracking-widest text-amber-300">
                        {r.room_code}
                      </span>
                      <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-slate-200">
                        {r.mode === '2p' ? '2 Players' : '4 Players'}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          r.status === 'playing'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-sky-500/20 text-sky-300'
                        }`}
                      >
                        {r.status === 'playing' ? 'In Progress' : `Waiting (${r.player_count}/${r.max_players})`}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{r.last_action_summary}</p>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleJoinRoom(r.room_code)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
                  >
                    {r.status === 'playing' ? 'Reconnect' : 'Enter Lobby'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Create Room & Join Room Grid */}
        <div className="grid gap-5 md:grid-cols-2">
          {/* Create Room */}
          <section className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
            <h2 className="mb-3 text-base font-bold text-white">Create a Room</h2>
            <p className="mb-4 text-xs text-slate-400">
              Choose classic 2-player head-to-head or full 4-player table.
            </p>

            <div className="mb-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setSelectedMode('2p')}
                className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition ${
                  selectedMode === '2p'
                    ? 'border-amber-400 bg-amber-400/10 text-white'
                    : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                }`}
              >
                <UserCheck className="mb-2 h-5 w-5 text-amber-400" />
                <span className="text-sm font-bold">Two Players</span>
                <span className="text-[11px] text-slate-400">Red vs. Yellow</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedMode('4p')}
                className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition ${
                  selectedMode === '4p'
                    ? 'border-amber-400 bg-amber-400/10 text-white'
                    : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                }`}
              >
                <Users className="mb-2 h-5 w-5 text-emerald-400" />
                <span className="text-sm font-bold">Four Players</span>
                <span className="text-[11px] text-slate-400">All 4 colors</span>
              </button>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCreateRoom()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-400/15 transition hover:bg-amber-300 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Create {selectedMode === '2p' ? '2-Player' : '4-Player'} Room
            </button>
          </section>

          {/* Join Room */}
          <section className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
            <h2 className="mb-3 text-base font-bold text-white">Join a Room</h2>
            <p className="mb-4 text-xs text-slate-400">
              Enter the 6-character Room ID shared by your friend.
            </p>

            <form onSubmit={handleJoinSubmit} className="space-y-3">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                placeholder="ROOM ID (e.g. K7P4M2)"
                maxLength={6}
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-center font-mono text-lg font-bold uppercase tracking-[0.25em] text-white placeholder-slate-600 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
              />
              <button
                type="submit"
                disabled={busy || joinCode.trim().length < 6}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Join Room
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </section>
        </div>

        {/* Open Lobbies created by the other authorized players */}
        {openLobbies.length > 0 && (
          <section className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-300">
              Open Private Lobbies
            </h2>
            <div className="space-y-2.5">
              {openLobbies.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950/60 px-4 py-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold tracking-widest text-white">
                        {r.room_code}
                      </span>
                      <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                        {r.mode === '2p' ? '2P' : '4P'} · {r.player_count}/{r.max_players} seated
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">{r.last_action_summary}</p>
                  </div>
                  <button
                    type="button"
                    disabled={busy || r.player_count >= r.max_players}
                    onClick={() => void handleJoinRoom(r.room_code)}
                    className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-40"
                  >
                    {r.player_count >= r.max_players ? 'Full' : 'Join'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

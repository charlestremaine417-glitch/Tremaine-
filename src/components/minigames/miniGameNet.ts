import { useEffect, useRef, useState } from 'react';

export interface MiniGamePeerState {
  id: string;
  name: string;
  x: number;
  y?: number;
  z: number;
  vx?: number;
  vz?: number;
  facing?: number;
  styleId?: string;
  score?: number;
  rpm?: number;
  burst?: number;
  action?: string;
  hasBall?: boolean;
  bx?: number;
  by?: number;
  bz?: number;
  shooting?: boolean;
  dunking?: boolean;
  stunned?: boolean;
  flowActive?: boolean;
  ballState?: string;
  ts: number;
}

export interface MiniGameRoomEvent {
  type: 'event';
  from: string;
  event: string;
  payload?: Record<string, unknown>;
}

export interface MiniGameRoomStatus {
  connected: boolean;
  roomCode: string | null;
  playerId: string | null;
  peerCount: number;
  peerName: string | null;
  isHost: boolean;
  error: string;
}

function getWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws-minigame`;
}

export function generateMiniRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

export function buildMiniGameInviteUrl(gameId: string, roomCode: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set('minigame', gameId);
  url.searchParams.set('room', roomCode.toUpperCase());
  return url.toString();
}

export function useMiniGameRoom(
  gameId: string,
  playerName: string,
  initialRoomCode?: string | null,
  onPeerState?: (peer: MiniGamePeerState) => void,
  onRoomEvent?: (ev: MiniGameRoomEvent) => void
) {
  const wsRef = useRef<WebSocket | null>(null);
  const lastSendRef = useRef(0);
  const onPeerStateRef = useRef(onPeerState);
  const onRoomEventRef = useRef(onRoomEvent);
  onPeerStateRef.current = onPeerState;
  onRoomEventRef.current = onRoomEvent;

  const [status, setStatus] = useState<MiniGameRoomStatus>({
    connected: false,
    roomCode: null,
    playerId: null,
    peerCount: 0,
    peerName: null,
    isHost: true,
    error: '',
  });

  const leaveRoom = () => {
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore close error
      }
      wsRef.current = null;
    }
    setStatus({
      connected: false,
      roomCode: null,
      playerId: null,
      peerCount: 0,
      peerName: null,
      isHost: true,
      error: '',
    });
  };

  const joinRoom = (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (!clean) {
      setStatus((s) => ({ ...s, error: 'Enter a valid room code.' }));
      return;
    }
    leaveRoom();
    try {
      const ws = new WebSocket(getWsUrl());
      wsRef.current = ws;
      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'mg_join',
            gameId,
            roomCode: clean,
            name: (playerName || 'Player').slice(0, 18),
          })
        );
      };
      ws.onmessage = (msg) => {
        try {
          const data = JSON.parse(String(msg.data));
          if (data.type === 'mg_joined') {
            setStatus({
              connected: true,
              roomCode: data.roomCode,
              playerId: data.playerId,
              peerCount: Array.isArray(data.peers) ? data.peers.length : 0,
              peerName: Array.isArray(data.peers) && data.peers[0] ? String(data.peers[0].name || 'Rival') : null,
              isHost: Boolean(data.isHost),
              error: '',
            });
          } else if (data.type === 'mg_presence') {
            const peers = Array.isArray(data.peers) ? data.peers : [];
            setStatus((prev) => ({
              ...prev,
              peerCount: peers.length,
              peerName: peers[0] ? String(peers[0].name || 'Rival') : null,
              isHost: Boolean(data.isHost ?? prev.isHost),
            }));
          } else if (data.type === 'mg_state' && data.state) {
            onPeerStateRef.current?.(data.state as MiniGamePeerState);
          } else if (data.type === 'mg_event') {
            onRoomEventRef.current?.({
              type: 'event',
              from: String(data.from || ''),
              event: String(data.event || ''),
              payload: data.payload as Record<string, unknown> | undefined,
            });
          }
        } catch {
          // ignore malformed packet
        }
      };
      ws.onerror = () => {
        setStatus((s) => ({ ...s, connected: false, error: 'Could not reach room server.' }));
      };
      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
          setStatus((s) => ({ ...s, connected: false }));
        }
      };
    } catch {
      setStatus((s) => ({ ...s, error: 'Live rooms unavailable right now.' }));
    }
  };

  const sendState = (partial: Omit<MiniGamePeerState, 'id' | 'name' | 'ts'>) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (now - lastSendRef.current < 55) return; // ~18Hz smooth relay
    lastSendRef.current = now;
    try {
      ws.send(JSON.stringify({ type: 'mg_state', state: partial }));
    } catch {
      // ignore send errors
    }
  };

  const sendEvent = (event: string, payload?: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify({ type: 'mg_event', event, payload }));
    } catch {
      // ignore send errors
    }
  };

  useEffect(() => {
    if (initialRoomCode && initialRoomCode.trim().length >= 3) {
      joinRoom(initialRoomCode);
    }
    return () => {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // ignore
        }
        wsRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRoomCode, gameId]);

  return { status, joinRoom, leaveRoom, sendState, sendEvent };
}

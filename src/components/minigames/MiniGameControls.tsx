import { useRef, useState } from 'react';
import { Check, Copy, Link2, Users, X } from 'lucide-react';
import { buildMiniGameInviteUrl, generateMiniRoomCode, MiniGameRoomStatus } from './miniGameNet';

interface TouchJoystickPadProps {
  onChange: (dx: number, dz: number) => void;
  accentColor?: string;
}

export function TouchJoystickPad({ onChange, accentColor = '#facc15' }: TouchJoystickPadProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const maxR = 38;

  const updateFromEvent = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onChange(dx / maxR, dy / maxR);
  };

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="Movement Joystick"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        pointerIdRef.current = e.pointerId;
        (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        updateFromEvent(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        updateFromEvent(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        pointerIdRef.current = null;
        setKnob({ x: 0, y: 0 });
        onChange(0, 0);
      }}
      onPointerCancel={() => {
        pointerIdRef.current = null;
        setKnob({ x: 0, y: 0 });
        onChange(0, 0);
      }}
      className="relative flex h-28 w-28 touch-none select-none items-center justify-center rounded-full border-2 border-white/25 bg-[#070b14]/70"
    >
      <div className="h-14 w-14 rounded-full border border-white/15 bg-white/5" />
      <div
        className="pointer-events-none absolute h-11 w-11 rounded-full border-2 border-white/90 shadow-lg"
        style={{
          backgroundColor: `${accentColor}cc`,
          transform: `translate(${knob.x}px, ${knob.y}px)`,
        }}
      />
    </div>
  );
}

interface InviteModalProps {
  gameId: string;
  gameTitle: string;
  status: MiniGameRoomStatus;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export function MiniGameInviteModal({
  gameId,
  gameTitle,
  status,
  onJoinRoom,
  onLeaveRoom,
  onClose,
}: InviteModalProps) {
  const [joinInput, setJoinInput] = useState(status.roomCode || '');
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  const handleCreate = () => {
    const code = generateMiniRoomCode();
    setJoinInput(code);
    onJoinRoom(code);
  };

  const copyText = async (text: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1800);
  };

  const inviteUrl = status.roomCode ? buildMiniGameInviteUrl(gameId, status.roomCode) : '';

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060911]/90 p-4">
      <div className="flex w-full max-w-md flex-col gap-4 rounded-2xl border border-slate-700 bg-[#0d1322] p-5 text-slate-100">
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-sky-400" />
            <div>
              <div className="text-base font-black text-white">Invite Anyone</div>
              <div className="text-[11px] text-slate-400">{gameTitle} · Live Match Room</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Invite"
            className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!status.roomCode ? (
          <>
            <button
              type="button"
              onClick={handleCreate}
              className="w-full rounded-xl bg-amber-400 px-4 py-3 text-sm font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              Create Match Room
            </button>

            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <div className="h-px flex-1 bg-slate-800" />
              <span>OR JOIN WITH CODE</span>
              <div className="h-px flex-1 bg-slate-800" />
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
                placeholder="ROOM CODE"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-center font-mono text-sm font-black tracking-widest text-white placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onJoinRoom(joinInput)}
                className="rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-sky-400 cursor-pointer"
              >
                Join
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="rounded-xl border border-sky-500/40 bg-slate-950 p-4 text-center">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Room Code</div>
              <div className="mt-1 font-mono text-3xl font-black tracking-[0.2em] text-amber-300">
                {status.roomCode}
              </div>
              <div className="mt-2 text-xs font-semibold text-slate-300">
                {status.peerCount > 0
                  ? `Connected: ${status.peerName || 'Friend'} joined!`
                  : 'Waiting for your friend to join...'}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => copyText(status.roomCode!, 'code')}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs font-bold text-white hover:border-slate-500 cursor-pointer"
              >
                {copied === 'code' ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                <span>{copied === 'code' ? 'Copied Code' : 'Copy Code'}</span>
              </button>
              <button
                type="button"
                onClick={() => copyText(inviteUrl, 'link')}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2.5 text-xs font-black text-slate-950 hover:bg-sky-400 cursor-pointer"
              >
                {copied === 'link' ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
                <span>{copied === 'link' ? 'Copied Link!' : 'Copy Invite Link'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onLeaveRoom}
              className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-2 text-xs font-bold text-rose-300 hover:bg-rose-950/50 cursor-pointer"
            >
              Leave Room
            </button>
          </div>
        )}

        {status.error && <div className="text-center text-xs font-bold text-rose-400">{status.error}</div>}
      </div>
    </div>
  );
}

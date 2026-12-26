import { useEffect, useState } from 'react';

export interface AnimeCutInData {
  id: number;
  title: string;
  subtitle: string;
  color: string;
  impact?: boolean;
}

/**
 * Shared JJS / Blue Lock Rivals / Basketball Zero / Bey Rivals visual juice overlay:
 * - Stark high-contrast anime Impact Frame flash (brief 110ms)
 * - Sleek diagonal cinematic Cut-In banner on Awakenings, Flow, Zone, Ultimates & Counters
 */
export function AnimeCutInOverlay({ cutIn }: { cutIn: AnimeCutInData | null }) {
  const [visible, setVisible] = useState(false);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    if (!cutIn) return;
    setVisible(true);
    if (cutIn.impact) {
      setFlash(true);
      const tf = window.setTimeout(() => setFlash(false), 110);
      const tv = window.setTimeout(() => setVisible(false), 1250);
      return () => {
        window.clearTimeout(tf);
        window.clearTimeout(tv);
      };
    }
    const tv = window.setTimeout(() => setVisible(false), 1150);
    return () => window.clearTimeout(tv);
  }, [cutIn]);

  if (!cutIn || !visible) return null;

  return (
    <>
      {/* Stark Anime Impact Flash Frame */}
      {flash && (
        <div
          className="pointer-events-none absolute inset-0 z-50 bg-white mix-blend-difference"
          aria-hidden="true"
        />
      )}

      {/* Sleek Diagonal Cut-In Banner */}
      <div
        className="pointer-events-none absolute inset-x-0 top-[22%] z-40 flex items-center justify-center overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="flex w-full max-w-2xl -skew-x-6 flex-col items-center justify-center border-y-2 bg-[#060911]/95 px-8 py-3 shadow-2xl"
          style={{
            borderColor: cutIn.color,
            boxShadow: `0 0 36px ${cutIn.color}66`,
          }}
        >
          <div
            className="text-[10px] font-black uppercase tracking-[0.28em]"
            style={{ color: cutIn.color }}
          >
            {cutIn.subtitle}
          </div>
          <div className="font-display text-2xl sm:text-4xl font-black uppercase tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
            {cutIn.title}
          </div>
        </div>
      </div>
    </>
  );
}

export interface JjsAbilitySlot {
  keyLabel: string;
  name: string;
  cooldown: number;
  maxCooldown: number;
  accent?: string;
  active?: boolean;
  onPress: () => void;
  onHoldEnd?: () => void;
}

/**
 * Minimalist bold bottom-center ability dock inspired by Jujutsu Shenanigans (JJS).
 * Works cleanly with both mouse clicks and mobile touch taps (>=48px targets).
 */
export function JjsCooldownDock({
  slots,
  meterLabel,
  meterValue,
  meterColor = '#38bdf8',
  meterActive = false,
  onActivateMeter,
}: {
  slots: JjsAbilitySlot[];
  meterLabel?: string;
  meterValue?: number;
  meterColor?: string;
  meterActive?: boolean;
  onActivateMeter?: () => void;
}) {
  const ready = (meterValue ?? 0) >= 100 && !meterActive;
  return (
    <div className="pointer-events-none flex flex-col items-center gap-1.5">
      <div className="pointer-events-auto flex items-center gap-1.5">
        {slots.map((slot) => {
          const onCd = slot.cooldown > 0.05;
          const pct = onCd ? Math.min(100, (slot.cooldown / Math.max(0.1, slot.maxCooldown)) * 100) : 0;
          const accent = slot.accent || '#f8fafc';
          return (
            <button
              key={slot.keyLabel + slot.name}
              type="button"
              onPointerDown={(e) => {
                if (slot.onHoldEnd) {
                  e.preventDefault();
                  slot.onPress();
                }
              }}
              onPointerUp={() => slot.onHoldEnd?.()}
              onPointerCancel={() => slot.onHoldEnd?.()}
              onClick={() => {
                if (!slot.onHoldEnd) slot.onPress();
              }}
              className="relative flex min-h-[52px] min-w-[62px] sm:min-w-[74px] touch-none flex-col items-center justify-between overflow-hidden rounded-lg border bg-[#070b14]/92 px-2 py-1.5 text-center transition-transform active:scale-95 cursor-pointer"
              style={{
                borderColor: slot.active ? accent : onCd ? '#1e293b' : `${accent}99`,
              }}
            >
              {/* Vertical Cooldown Sweep */}
              {onCd && (
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 bg-slate-950/80"
                  style={{ height: `${pct}%` }}
                />
              )}
              <span
                className="relative z-10 text-[9px] font-black uppercase tracking-wider"
                style={{ color: onCd ? '#64748b' : accent }}
              >
                [{slot.keyLabel}]
              </span>
              <span className="relative z-10 truncate max-w-[66px] text-[10px] font-black uppercase text-white">
                {onCd ? `${slot.cooldown.toFixed(1)}s` : slot.name}
              </span>
            </button>
          );
        })}
      </div>

      {/* Crisp JJS-Style Awakening / Flow / Zone Meter Bar */}
      {meterLabel && typeof meterValue === 'number' && (
        <button
          type="button"
          onClick={() => {
            if (ready && onActivateMeter) onActivateMeter();
          }}
          className="pointer-events-auto relative h-5 w-full max-w-[300px] overflow-hidden rounded border border-slate-700 bg-[#060911]/95 cursor-pointer"
          style={{
            borderColor: ready || meterActive ? meterColor : '#334155',
            boxShadow: ready || meterActive ? `0 0 14px ${meterColor}66` : undefined,
          }}
        >
          <div
            className="h-full transition-all duration-100"
            style={{
              width: `${Math.max(0, Math.min(100, meterValue))}%`,
              backgroundColor: meterColor,
              opacity: meterActive ? 0.95 : 0.78,
            }}
          />
          <div className="absolute inset-0 flex items-center justify-center text-[10px] font-black uppercase tracking-[0.16em] text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
            {meterActive
              ? `${meterLabel} ACTIVE`
              : ready
              ? `[G] ${meterLabel} READY!`
              : `${meterLabel} · ${Math.round(meterValue)}%`}
          </div>
        </button>
      )}
    </div>
  );
}

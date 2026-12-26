import { useEffect, useRef, useState } from 'react';
import { Shield, ChevronLeft, ChevronRight, ArrowUp, Sparkles, Users, Flame } from 'lucide-react';
import { MAHORAGA_MOVES } from '../game/characters';
import { getCharacterForms, getFormLabelTitle } from '../game/characterForms';
import { SUPER_ULTIMATES, SuperUltConfig, getSuperAwakenedMoves } from '../game/superUltimates';
import { CharacterConfig, HudSnapshot } from '../game/types';
import { AnimeCutInData, AnimeCutInOverlay } from './minigames/AnimeJuiceOverlay';

interface HotbarHUDProps {
  character: CharacterConfig;
  superUltOverride?: SuperUltConfig;
  hud: HudSnapshot;
  showTouchControls: boolean;
  onMoveDown: (index: 0 | 1 | 2 | 3) => void;
  onMoveUp: (index: 0 | 1 | 2 | 3) => void;
  onTriggerSpecial: () => void;
  onTriggerAwaken: () => void;
  onTriggerM1: () => void;
  onTriggerDash: () => void;
  onTriggerEmote: () => void;
  onBlockHoldChange: (held: boolean) => void;
  onTouchLeftChange: (held: boolean) => void;
  onTouchRightChange: (held: boolean) => void;
  onTouchJump: () => void;
  onPushClash: () => void;
  onBlackHoleHoldChange?: (held: boolean) => void;
  isCustom?: boolean;
  useJoystick?: boolean;
  onSelectForm?: (formId: string) => void;
  onSpawnClones?: () => void;
}

export function HotbarHUD({
  character,
  superUltOverride,
  hud,
  showTouchControls,
  onMoveDown,
  onMoveUp,
  onTriggerSpecial,
  onTriggerAwaken,
  onTriggerM1,
  onTriggerDash,
  onTriggerEmote,
  onBlockHoldChange,
  onTouchLeftChange,
  onTouchRightChange,
  onTouchJump,
  onPushClash,
  onBlackHoleHoldChange,
  isCustom = false,
  useJoystick = false,
  onSelectForm,
  onSpawnClones,
}: HotbarHUDProps) {
  const [formsOpen, setFormsOpen] = useState(false);
  const ultFiredAtRef = useRef(0);
  const triggerUltSafe = () => {
    const now = performance.now();
    if (now - ultFiredAtRef.current < 220) return;
    ultFiredAtRef.current = now;
    onTriggerAwaken();
  };
  const { p1 } = hud;
  const su = superUltOverride ?? SUPER_ULTIMATES[character.id];
  const charForms = isCustom ? null : getCharacterForms(character.id);
  const activeForm = charForms
    ? charForms.find((fm) => fm.id === p1.activeFormId) ?? charForms[0]
    : null;
  const nonDefaultForm = Boolean(charForms && activeForm && activeForm.id !== charForms[0].id);
  const moves = p1.mahoragaActive
    ? MAHORAGA_MOVES
    : nonDefaultForm && activeForm
    ? activeForm.moves
    : p1.superAwakened
    ? getSuperAwakenedMoves(character)
    : p1.awakened
    ? character.awakenedMoves
    : character.baseMoves;
  const DOMAIN_ON_MOVE4 = new Set(['gojo', 'sukuna', 'yuji', 'mahito', 'yuta', 'naoya']);
  const isStage2Ready =
    p1.awakened && !p1.superAwakened && (p1.superUlt || 0) >= 100;
  const ultReady = (p1.ult >= 100 && !p1.awakened) || isStage2Ready;
  const ultPercent = isStage2Ready
    ? 100
    : p1.awakened
    ? Math.max(0, (p1.awakenedTimer / Math.max(1, p1.awakenedMaxTimer)) * 100)
    : Math.min(100, p1.ult);

  const [cutIn, setCutIn] = useState<AnimeCutInData | null>(null);
  const cutInSeqRef = useRef(0);
  const prevAwakenedRef = useRef(p1.awakened);
  const prevSuperRef = useRef(p1.superAwakened);
  const prevClashRef = useRef(Boolean(hud.domainClash));

  useEffect(() => {
    const fire = (title: string, subtitle: string, color: string) => {
      cutInSeqRef.current += 1;
      setCutIn({ id: cutInSeqRef.current, title, subtitle, color, impact: true });
    };
    if (p1.superAwakened && !prevSuperRef.current) {
      fire(su.title.toUpperCase(), `${character.name.toUpperCase()} · SUPER AWAKENING`, su.color);
    } else if (p1.awakened && !prevAwakenedRef.current) {
      fire(character.awakeningName.toUpperCase(), `${character.name.toUpperCase()} · AWAKENED`, character.awakeningColor);
    } else if (hud.domainClash && !prevClashRef.current) {
      fire('DOMAIN CLASH!', `${hud.domainClash.p1Title.toUpperCase()} VS ${hud.domainClash.p2Title.toUpperCase()}`, '#facc15');
    }
    prevAwakenedRef.current = p1.awakened;
    prevSuperRef.current = p1.superAwakened;
    prevClashRef.current = Boolean(hud.domainClash);
  }, [p1.awakened, p1.superAwakened, hud.domainClash, su.title, su.color, character.name, character.awakeningName, character.awakeningColor]);

  return (
    <>
      <AnimeCutInOverlay cutIn={cutIn} />
      {/* Domain Clash Tug-of-War Overlay */}
      {hud.domainClash && (
        <div className="pointer-events-auto absolute inset-x-0 top-24 z-30 flex flex-col items-center gap-2 px-4 select-none">
          <div className="w-full max-w-[520px] rounded-xl border border-amber-400/70 bg-slate-950/90 p-3 shadow-[0_0_32px_rgba(251,191,36,0.45)]">
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
              <span style={{ color: hud.domainClash.p1Color }}>{hud.domainClash.p1Title.toUpperCase()}</span>
              <span className="font-mono-tabular text-amber-300">
                DOMAIN CLASH · {hud.domainClash.timer.toFixed(1)}s
              </span>
              <span style={{ color: hud.domainClash.p2Color }}>{hud.domainClash.p2Title.toUpperCase()}</span>
            </div>

            <div className="relative h-4 w-full overflow-hidden rounded-full bg-slate-900 ring-1 ring-white/25">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${hud.domainClash.ratio * 100}%`,
                  backgroundColor: hud.domainClash.p1Color,
                }}
              />
              <div
                className="absolute inset-y-0 right-0 transition-all duration-75"
                style={{
                  width: `${(1 - hud.domainClash.ratio) * 100}%`,
                  backgroundColor: hud.domainClash.p2Color,
                }}
              />
              <div
                className="absolute inset-y-0 w-1.5 -translate-x-1/2 bg-white shadow-[0_0_10px_#fff]"
                style={{ left: `${hud.domainClash.ratio * 100}%` }}
              />
            </div>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onPushClash();
              }}
              className="mt-2.5 w-full rounded-lg bg-amber-400 py-2 font-display text-xl font-extrabold tracking-wider text-slate-950 transition-transform active:scale-95 cursor-pointer"
            >
              TAP / MASH M1 OR G TO OVERPOWER!
            </button>
          </div>
        </div>
      )}

      {/* Touch / On-Screen Movement + Jump Pad (Bottom-Left, hidden when auto-hiding joystick is active) */}
      {showTouchControls && !useJoystick && (
        <div className="pointer-events-auto absolute bottom-4 left-3 z-20 flex items-center gap-1.5 select-none">
          <button
            type="button"
            aria-label="Move Left"
            onPointerDown={(e) => {
              e.preventDefault();
              onTouchLeftChange(true);
            }}
            onPointerUp={() => onTouchLeftChange(false)}
            onPointerLeave={() => onTouchLeftChange(false)}
            onPointerCancel={() => onTouchLeftChange(false)}
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/25 bg-black/55 text-white active:bg-white/25 touch-none"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button
            type="button"
            aria-label="Jump"
            onPointerDown={(e) => {
              e.preventDefault();
              onTouchJump();
            }}
            className="flex h-12 w-12 flex-col items-center justify-center rounded-xl border border-white/25 bg-black/55 text-white active:bg-white/25 touch-none"
          >
            <ArrowUp className="h-5 w-5" />
            <span className="text-[9px] font-bold">JUMP</span>
          </button>
          <button
            type="button"
            aria-label="Move Right"
            onPointerDown={(e) => {
              e.preventDefault();
              onTouchRightChange(true);
            }}
            onPointerUp={() => onTouchRightChange(false)}
            onPointerLeave={() => onTouchRightChange(false)}
            onPointerCancel={() => onTouchRightChange(false)}
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/25 bg-black/55 text-white active:bg-white/25 touch-none"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </div>
      )}

      {/* Compact Floating Jump + ULT Ready Buttons on touch devices when using auto-hiding joystick */}
      {showTouchControls && useJoystick && (
        <div className="pointer-events-auto absolute bottom-32 right-3 z-30 flex flex-col items-center gap-2 select-none">
          {ultReady && (
            <button
              type="button"
              aria-label="Activate Awakening or Ultimate"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                triggerUltSafe();
              }}
              onClick={triggerUltSafe}
              className="flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 border-white text-slate-950 shadow-[0_0_24px_rgba(255,255,255,0.75)] active:scale-95 animate-pulse touch-none cursor-pointer"
              style={{
                backgroundColor: isStage2Ready ? su.color : character.primaryColor,
              }}
            >
              <Flame className="h-5 w-5" />
              <span className="text-[9px] font-black leading-none tracking-wide">
                {isStage2Ready ? 'SUPER' : character.hasDomain && !DOMAIN_ON_MOVE4.has(character.id) ? 'DOMAIN' : 'ULT G'}
              </span>
            </button>
          )}
          <button
            type="button"
            aria-label="Jump"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onTouchJump();
            }}
            className="flex h-13 w-13 flex-col items-center justify-center rounded-full border-2 border-white/35 bg-black/55 text-white shadow-lg active:scale-95 active:bg-sky-500/40 select-none touch-none"
          >
            <ArrowUp className="h-5 w-5" />
            <span className="text-[9px] font-black tracking-wide">JUMP</span>
          </button>
        </div>
      )}

      {/* Main Bottom-Center JJS Hotbar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-2.5 z-30 flex flex-col items-center gap-1.5 px-2 select-none">
        {character.id === 'yuki' && p1.superAwakened && !p1.blackHoleUsed && p1.hp > 0 && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onBlackHoleHoldChange?.(true);
            }}
            onPointerUp={() => onBlackHoleHoldChange?.(false)}
            onPointerLeave={() => onBlackHoleHoldChange?.(false)}
            onPointerCancel={() => onBlackHoleHoldChange?.(false)}
            className={`pointer-events-auto relative flex h-16 sm:h-20 w-full max-w-[440px] flex-col items-center justify-center overflow-hidden rounded-md border-2 bg-black/90 px-4 text-center transition-transform cursor-pointer touch-none ${
              (p1.blackHoleCharge || 0) > 0
                ? 'scale-[0.985] border-amber-300 shadow-[0_0_42px_rgba(236,72,153,0.95)]'
                : 'border-pink-500 shadow-[0_0_28px_rgba(236,72,153,0.75)] hover:scale-[1.015]'
            }`}
            title="Hold to form Maximum: Black Hole (consumes all your HP!)"
          >
            <div
              className="pointer-events-none absolute inset-y-0 left-0 transition-all duration-75"
              style={{
                width: `${Math.max(0, Math.min(100, p1.blackHoleCharge || 0))}%`,
                background: 'linear-gradient(90deg, rgba(88,28,135,0.95) 0%, rgba(236,72,153,0.95) 60%, rgba(245,158,11,0.95) 100%)',
              }}
            />
            <span className="relative z-10 font-display text-2xl sm:text-3xl font-extrabold tracking-widest text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.98)]">
              {(p1.blackHoleCharge || 0) > 0
                ? `BLACK HOLE · ${Math.floor(p1.blackHoleCharge || 0)}%`
                : 'BLACK HOLE'}
            </span>
            <span className="relative z-10 font-display text-[11px] sm:text-xs font-extrabold tracking-wider text-amber-300 drop-shadow-[0_1px_3px_rgba(0,0,0,0.98)]">
              {(p1.blackHoleCharge || 0) > 0
                ? 'KEEP HOLDING — SINGULARITY COLLAPSING!'
                : 'HOLD BUTTON (OR HOLD H) · USES ALL HP'}
            </span>
          </button>
        )}

        {/* Heian Era Sukuna Chant Sequence Tracker (1 → 3 → 2 → 1 → R = 200 DMG) */}
        {!isCustom && character.id === 'heian_sukuna' && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-amber-400/60 bg-[#140507]/92 px-3 py-1.5 shadow-[0_0_24px_rgba(220,38,38,0.45)]">
            <span className="mr-1 text-[10px] font-black uppercase tracking-wider text-amber-300">
              WCS CHANT:
            </span>
            {(['1', '3', '2', '1'] as const).map((k, idx) => {
              const step = p1.heianChantStep ?? 0;
              const done = idx < step;
              const next = idx === step && step < 4;
              return (
                <span key={`${k}-${idx}`} className="flex items-center gap-1">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-md border text-[11px] font-black transition-all ${
                      done
                        ? 'border-amber-300 bg-gradient-to-br from-red-600 to-amber-500 text-slate-950 shadow-md'
                        : next
                        ? 'scale-110 animate-pulse border-amber-300 bg-amber-950 text-amber-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {k}
                  </span>
                  <span className="text-[10px] text-slate-500">→</span>
                </span>
              );
            })}
            <button
              type="button"
              onClick={() => {
                if (p1.heianChantReady) onTriggerSpecial();
              }}
              disabled={!p1.heianChantReady}
              className={`rounded-md border px-2.5 py-1 text-[10px] font-black uppercase tracking-wider transition-all ${
                p1.heianChantReady
                  ? 'animate-pulse border-yellow-200 bg-gradient-to-r from-red-600 to-amber-400 text-slate-950 shadow-[0_0_18px_rgba(250,204,21,0.8)] cursor-pointer hover:brightness-110'
                  : 'border-slate-700 bg-slate-900 text-slate-400 cursor-default'
              }`}
            >
              R · WCS {p1.superAwakened ? '360 DMG · APEX' : p1.awakened ? '280 DMG · TRUE' : '200 DMG'}
            </button>
          </div>
        )}

        {/* Naruto Shadow Clone Button */}
        {!isCustom && character.id === 'naruto' && onSpawnClones && (
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onSpawnClones}
              disabled={(p1.cloneCooldown ?? 0) > 0.05}
              className={`flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-extrabold tracking-wide shadow-lg transition-transform active:scale-95 cursor-pointer ${
                (p1.cloneCooldown ?? 0) > 0.05
                  ? 'border-slate-700 bg-slate-900/80 text-slate-400 cursor-not-allowed'
                  : 'border-amber-300 bg-amber-500 text-slate-950 hover:bg-amber-400'
              }`}
              title="Spawn Shadow Clones to fight beside you (Click or press C)"
            >
              <Users className="h-3.5 w-3.5" />
              {(p1.cloneCooldown ?? 0) > 0.05
                ? `CLONE (${(p1.cloneCooldown ?? 0).toFixed(1)}s)`
                : `SPAWN CLONES [C]${(p1.activeClones ?? 0) > 0 ? ` · ${p1.activeClones} ACTIVE` : ''}`}
            </button>
          </div>
        )}

        {/* Sonic 7 Chaos Emeralds Bar */}
        {!isCustom && character.id === 'sonic' && charForms && onSelectForm && (
          <div className="pointer-events-auto flex flex-col items-center gap-1">
            <div className="flex flex-wrap items-center justify-center gap-1 rounded-xl border border-slate-700/80 bg-[#080d18]/90 px-2 py-1 shadow-xl">
              <span className="mr-1 text-[10px] font-extrabold tracking-wider text-sky-300">
                EMERALDS [V]
              </span>
              {charForms.map((em) => {
                const active = activeForm?.id === em.id;
                return (
                  <button
                    key={em.id}
                    type="button"
                    onClick={() => onSelectForm(em.id)}
                    title={`${em.label}: ${em.powerNote}`}
                    className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-extrabold transition-all cursor-pointer ${
                      active
                        ? 'scale-105 border-white text-slate-950 shadow-md'
                        : 'border-white/15 bg-black/50 text-slate-200 hover:border-white/50'
                    }`}
                    style={
                      active
                        ? { backgroundColor: em.color }
                        : undefined
                    }
                  >
                    <span
                      className="inline-block h-2.5 w-2.5 rotate-45 rounded-[1px] border border-white/60"
                      style={{ backgroundColor: em.color }}
                    />
                    <span className="hidden sm:inline">{em.shortLabel}</span>
                  </button>
                );
              })}
            </div>
            {activeForm && (
              <span className="text-[10px] font-bold drop-shadow" style={{ color: activeForm.color }}>
                {activeForm.label.toUpperCase()} · {activeForm.powerNote}
              </span>
            )}
          </div>
        )}

        {/* Goku, Tanjiro & Luffy Forms / Gears Switcher Button + Expandable Bar */}
        {!isCustom && (character.id === 'goku' || character.id === 'tanjiro' || character.id === 'luffy') && charForms && onSelectForm && (
          <div className="pointer-events-auto flex flex-col items-center gap-1">
            {formsOpen && (
              <div className="flex flex-wrap items-center justify-center gap-1 rounded-xl border border-slate-700/80 bg-[#080d18]/95 px-2 py-1.5 shadow-xl">
                {charForms.map((fm) => {
                  const active = activeForm?.id === fm.id;
                  return (
                    <button
                      key={fm.id}
                      type="button"
                      onClick={() => {
                        onSelectForm(fm.id);
                        setFormsOpen(false);
                      }}
                      title={`${fm.label}: ${fm.powerNote}`}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-extrabold transition-all cursor-pointer ${
                        active
                          ? 'border-white text-slate-950 shadow-md'
                          : 'border-white/15 bg-black/50 text-slate-200 hover:border-white/50'
                      }`}
                      style={active ? { backgroundColor: fm.color } : undefined}
                    >
                      {fm.label}
                    </button>
                  );
                })}
              </div>
            )}
            <button
              type="button"
              onClick={() => setFormsOpen((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg border px-3.5 py-1 text-xs font-extrabold tracking-wide text-slate-950 shadow-lg transition-transform active:scale-95 cursor-pointer"
              style={{
                backgroundColor: activeForm?.color ?? character.primaryColor,
                borderColor: '#ffffff',
              }}
              title="Open Forms menu or press V to cycle forms"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {getFormLabelTitle(character.id)}: {(activeForm?.label ?? 'Base').toUpperCase()} [V]
            </button>
          </div>
        )}

        {/* JJS Awakening Title + Gauge + Twin JJS Sub-Bars (Dash & Passive/Projection) */}
        <div className="pointer-events-auto flex w-full max-w-[460px] flex-col items-center gap-1">
          <div className="flex items-center gap-2 font-display text-lg sm:text-xl font-extrabold tracking-wide text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
            {character.id === 'haruta' && (
              <span className="flex items-center gap-0.5 text-sm" aria-hidden="true">
                {[0, 1, 2].map((idx) => (
                  <span
                    key={`l-${idx}`}
                    className={
                      idx < Math.round((p1.specialMeter / 100) * 6) ? 'text-purple-300' : 'text-slate-600'
                    }
                  >
                    ▲
                  </span>
                ))}
              </span>
            )}
            <span>
              {p1.mahoragaActive
                ? 'Divine General Mahoraga'
                : p1.superAwakened
                ? su.title
                : p1.awakened
                ? character.awakeningName
                : character.barLabel}
            </span>
            {character.id === 'haruta' && (
              <span className="flex items-center gap-0.5 text-sm" aria-hidden="true">
                {[3, 4, 5].map((idx) => (
                  <span
                    key={`r-${idx}`}
                    className={
                      idx < Math.round((p1.specialMeter / 100) * 6) ? 'text-purple-300' : 'text-slate-600'
                    }
                  >
                    ▲
                  </span>
                ))}
              </span>
            )}
            {p1.buffActive && <span className="text-xs text-amber-300">· BOOST</span>}
            {p1.airComboHits > 0 && <span className="text-xs text-sky-300">· AIR x{p1.airComboHits}</span>}
          </div>

          <button
            type="button"
            onPointerDown={
              ultReady
                ? (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    triggerUltSafe();
                  }
                : undefined
            }
            onClick={ultReady ? triggerUltSafe : undefined}
            disabled={!ultReady}
            aria-label="Awakening gauge"
            className={`relative flex h-9 sm:h-7 w-full items-center justify-center overflow-hidden rounded-[3px] border bg-black/65 touch-none select-none ${
              ultReady
                ? 'cursor-pointer border-white shadow-[0_0_24px_rgba(56,189,248,0.85)] active:scale-[0.985] animate-pulse'
                : 'cursor-default border-white/40'
            }`}
          >
            <div
              className="pointer-events-none absolute inset-y-0 left-0 transition-all duration-150"
              style={{
                width: `${ultPercent}%`,
                backgroundColor: p1.superAwakened || isStage2Ready
                  ? su.color
                  : p1.awakened
                  ? character.awakeningColor
                  : character.primaryColor,
              }}
            />
            <span className="pointer-events-none relative z-10 font-display text-xs sm:text-sm font-extrabold tracking-wide text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              {isStage2Ready
                ? `TAP / G — SUPER ULT: ${su.castName.toUpperCase()}`
                : ultReady
                ? character.hasDomain && !DOMAIN_ON_MOVE4.has(character.id)
                  ? 'TAP / G — DOMAIN EXPANSION'
                  : 'TAP / G TO AWAKEN'
                : p1.superAwakened
                ? `SUPER AWAKENED · ${p1.awakenedTimer.toFixed(1)}s`
                : p1.awakened
                ? `${character.hasDomain && !DOMAIN_ON_MOVE4.has(character.id) ? 'DOMAIN' : 'AWAKENED'} · ${p1.awakenedTimer.toFixed(1)}s (SUPER ${Math.floor(p1.superUlt || 0)}%)`
                : `${Math.floor(ultPercent)}%`}
            </span>
          </button>

          {/* Authentic JJS Twin Sub-Bars: Left = Multi-Dash Charges, Right = Passive/Projection/Special Meter */}
          <div className="grid w-full grid-cols-2 gap-1.5">
            <div
              className="relative flex h-2 gap-0.5 overflow-hidden rounded-[2px] border border-white/35 bg-black/65 p-[1px]"
              title="Dash Charges (Q)"
            >
              {Array.from({ length: p1.maxDashCharges ?? 3 }).map((_, idx) => {
                const charges = p1.dashCharges ?? (p1.dashCooldown > 0.05 ? 0 : (p1.maxDashCharges ?? 3));
                const filled = idx < charges;
                const recharging = idx === charges && p1.dashCooldown > 0.05;
                const fillPct = filled
                  ? 100
                  : recharging
                  ? Math.max(0, Math.min(100, (1 - p1.dashCooldown / 1.0) * 100))
                  : 0;
                return (
                  <div key={idx} className="h-full flex-1 overflow-hidden bg-slate-900">
                    <div
                      className={`h-full transition-all duration-75 ${
                        filled
                          ? 'bg-gradient-to-r from-sky-500 to-cyan-200'
                          : 'bg-sky-600/75'
                      }`}
                      style={{ width: `${fillPct}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <div
              className="relative h-2 overflow-hidden rounded-[2px] border border-white/35 bg-black/65"
              title={p1.specialLabel}
            >
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${Math.max(0, Math.min(100, p1.specialMeter))}%`,
                  backgroundColor: character.primaryColor,
                }}
              />
            </div>
          </div>
          <div className="flex w-full items-center justify-between px-0.5 text-[9px] font-bold tracking-wider text-slate-300/90 drop-shadow">
            <span>
              DASH {p1.dashCharges ?? 3}/{p1.maxDashCharges ?? 3}
              {p1.dashCooldown > 0.05 ? ` · ${p1.dashCooldown.toFixed(1)}s` : ' READY'}
            </span>
            <span style={{ color: character.primaryColor }}>{p1.specialLabel}</span>
          </div>
        </div>

        {/* Hotbar Row: M1 + Block(F) + 1 2 3 4 + R Special + Q Dash */}
        <div className="pointer-events-auto flex max-w-full items-end gap-1 overflow-x-auto px-1 pb-0.5 sm:gap-1.5">
          {/* M1 Quick Button (Always visible on mobile & desktop!) */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onTriggerM1();
            }}
            className="flex h-[68px] sm:h-[74px] w-[46px] sm:w-[56px] flex-col items-center justify-center rounded border border-white/25 bg-black/55 text-white transition-transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer touch-none"
            title="4-Hit M1 Combo / Air Combo (Click or J)"
          >
            <span className="font-mono-tabular text-[10px] font-bold text-slate-300">LMB</span>
            <span className="font-display text-base font-extrabold leading-none">M1</span>
          </button>

          {/* Hold-to-Block (F) Button — Always visible & clear! */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onBlockHoldChange(true);
            }}
            onPointerUp={() => onBlockHoldChange(false)}
            onPointerLeave={() => onBlockHoldChange(false)}
            onPointerCancel={() => onBlockHoldChange(false)}
            className={`flex h-[68px] sm:h-[74px] w-[50px] sm:w-[58px] flex-col items-center justify-center gap-0.5 rounded border transition-colors cursor-pointer touch-none ${
              p1.blocking
                ? 'border-sky-300 bg-sky-500/35 text-white shadow-[0_0_16px_rgba(56,189,248,0.55)]'
                : p1.guardBroken
                ? 'border-rose-500/60 bg-rose-950/60 text-rose-300'
                : 'border-white/25 bg-black/55 text-slate-100 hover:border-white/60'
            }`}
            title="Hold to Block incoming hits (F / Shift / Right-Click)"
          >
            <Shield className="h-4 w-4" />
            <span className="font-display text-xs font-extrabold leading-none">
              {p1.guardBroken ? 'BROKEN' : p1.blocking ? 'ACTIVE' : 'BLOCK'}
            </span>
            <span className="font-mono-tabular text-[9px] text-slate-300">HOLD F</span>
          </button>

          {/* 1, 2, 3, 4 Skills (Authentic JJS style with rising cyan cooldown fill) */}
          <div className="grid grid-cols-4 gap-1 sm:gap-1.5">
            {moves.map((move, idx) => {
              const cd = p1.cooldowns[idx];
              const isDivergentReady = idx === 2 && p1.useTwiceReady;
              const isMultiReady = p1.multiUseSlot?.index === idx && p1.multiUseSlot.remaining > 0;
              const isFollowReady = isDivergentReady || isMultiReady;
              const onCd = cd > 0.05 && !isFollowReady;
              const cdRatio = onCd ? Math.min(1, cd / move.cooldown) : 0;
              const slotIndex = idx as 0 | 1 | 2 | 3;

              let tagLabel = '';
              if (isDivergentReady) tagLabel = 'PRESS 3 NOW';
              else if (isMultiReady) tagLabel = `USE (${p1.multiUseSlot!.remaining} LEFT)`;
              else if (move.tag) tagLabel = move.tag;
              else if (move.unblockable) tagLabel = 'UNBLOCKABLE';
              else if (move.guardBreak) tagLabel = 'GB';

              return (
                <button
                  key={move.id}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onMoveDown(slotIndex);
                  }}
                  onPointerUp={() => onMoveUp(slotIndex)}
                  onPointerLeave={() => onMoveUp(slotIndex)}
                  onPointerCancel={() => onMoveUp(slotIndex)}
                  className={`relative flex h-[70px] sm:h-[78px] w-[66px] sm:w-[94px] flex-col items-center justify-between overflow-hidden rounded-[3px] border px-1 py-1.5 text-center transition-transform cursor-pointer touch-none ${
                    isFollowReady
                      ? 'border-sky-300 bg-sky-900/70 shadow-[0_0_16px_rgba(56,189,248,0.65)]'
                      : onCd
                      ? 'border-white/25 bg-black/55'
                      : 'border-white/30 bg-black/50 hover:-translate-y-0.5 hover:border-white/65 active:translate-y-0'
                  }`}
                >
                  {onCd && (
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-sky-500/80 to-cyan-300/75"
                      style={{ height: `${cdRatio * 100}%` }}
                    />
                  )}

                  <span className="relative z-10 font-display text-sm sm:text-base font-extrabold leading-none text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                    {move.key}
                  </span>

                  <span className="relative z-10 font-display text-[11px] sm:text-sm font-bold leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] line-clamp-2">
                    {isDivergentReady ? 'BLACK FLASH!' : move.name}
                  </span>

                  <span
                    className={`relative z-10 text-[8px] sm:text-[9px] font-extrabold tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                      move.tag === 'TARGET'
                        ? 'text-sky-300'
                        : move.tag === 'HOLD' || move.tag === 'DIRECTION' || move.tag === 'HIT'
                        ? 'text-amber-300'
                        : isFollowReady
                        ? 'text-sky-200'
                        : 'text-slate-200'
                    }`}
                  >
                    {onCd ? `${cd.toFixed(1)}s` : tagLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {/* R Special & Q Dash/Evasive */}
          <div className="flex gap-1 sm:gap-1.5">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onTriggerSpecial();
              }}
              className={`relative flex h-[68px] sm:h-[74px] w-[50px] sm:w-[60px] flex-col items-center justify-between overflow-hidden rounded border p-1.5 text-center transition-transform cursor-pointer touch-none ${
                character.id === 'todo' && (p1.awakened || p1.superAwakened)
                  ? 'border-sky-300 bg-sky-900/70 shadow-[0_0_16px_rgba(56,189,248,0.65)] hover:-translate-y-0.5'
                  : p1.specialCooldown > 0.05
                  ? 'border-white/10 bg-black/65 opacity-75'
                  : 'border-white/25 bg-black/50 hover:-translate-y-0.5 hover:border-white/60'
              }`}
              title={
                p1.mahoragaActive
                  ? 'Adaptation: Spin the Eight-Handled Dharma Wheel to counter incoming hits & heal!'
                  : character.id === 'todo' && (p1.awakened || p1.superAwakened)
                  ? 'Vibraslap Infinite Swap: 0s cooldown Boogie Woogie!'
                  : `${character.specialName}: ${character.specialSummary}`
              }
            >
              <span className="font-display text-sm font-extrabold" style={{ color: p1.mahoragaActive ? '#F59E0B' : character.primaryColor }}>
                R
              </span>
              <span className="font-display text-[10px] sm:text-xs font-bold leading-tight text-slate-100">
                {p1.mahoragaActive
                  ? 'Adapt'
                  : character.id === 'todo' && (p1.awakened || p1.superAwakened)
                  ? 'Inf Swap'
                  : character.specialName.split(' ')[0]}
              </span>
              <span className="font-mono-tabular text-[9px] font-bold text-amber-300">
                {character.id === 'todo' && (p1.awakened || p1.superAwakened)
                  ? '∞ INF'
                  : p1.specialCooldown > 0.05
                  ? `${p1.specialCooldown.toFixed(1)}s`
                  : 'READY'}
              </span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onTriggerDash();
              }}
              className="flex h-[68px] sm:h-[74px] w-[52px] sm:w-[64px] flex-col items-center justify-between rounded border border-white/25 bg-black/50 p-1.5 text-center transition-transform hover:-translate-y-0.5 hover:border-white/60 cursor-pointer touch-none"
              title="Dash / Combo Escape Roll (Q) — 3 Dashes & 3 Escapes"
            >
              <span className="font-display text-sm font-extrabold text-sky-300">
                Q · {p1.dashCharges ?? 3}
              </span>
              <span className="font-display text-[10px] sm:text-xs font-bold text-white">Dash</span>
              <span className="font-mono-tabular text-[9px] text-slate-300 whitespace-nowrap">
                {(p1.evasiveCharges ?? 3) > 0
                  ? `EVA ${p1.evasiveCharges ?? 3}/${p1.maxEvasiveCharges ?? 3}`
                  : p1.evasiveCooldown > 0.05
                  ? `${p1.evasiveCooldown.toFixed(0)}s`
                  : 'EVA OK'}
              </span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onTriggerEmote();
              }}
              className="flex h-[68px] sm:h-[74px] w-[44px] sm:w-[52px] flex-col items-center justify-between rounded border border-white/25 bg-black/50 p-1.5 text-center transition-transform hover:-translate-y-0.5 hover:border-white/60 cursor-pointer touch-none"
              title="Play Character Signature Animation / Emote (T)"
            >
              <span className="font-display text-sm font-extrabold" style={{ color: character.primaryColor }}>T</span>
              <span className="font-display text-[10px] sm:text-xs font-bold text-white">Pose</span>
              <span className="font-mono-tabular text-[9px] text-slate-300">ANIM</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

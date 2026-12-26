import { useState } from 'react';
import { Bot, Check, Send, Sparkles, Swords, Wand2, X } from 'lucide-react';
import {
  CustomCharacterDef,
  CustomMoveDef,
  makeBlankCustomMove,
  makeDefaultCustomCharacter,
  normalizeCustomCharacter,
} from '../game/customStore';
import { CharacterId, MoveKind } from '../game/types';

interface AIAssistantModalProps {
  activeFighterName: string;
  activeFighterSummary: string;
  initialMode?: 'build' | 'coach';
  onSaveAndEquipFighter: (def: CustomCharacterDef) => void;
  onOpenCreatorWithFighter?: (id: string) => void;
  onClose: () => void;
}

interface AiBlueprint {
  name: string;
  title: string;
  baseTemplateId: CharacterId;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  hairColor: string;
  outfitColor: string;
  accentOutfitColor: string;
  specialName: string;
  specialSummary: string;
  awakeningName: string;
  awakeningTitle: string;
  domainEnabled: boolean;
  domainName: string;
  domainDescription: string;
  baseMoves: Array<{ name: string; kind: MoveKind; damage: number; cooldown: number; color: string; summary: string }>;
  awakenedMoves: Array<{ name: string; kind: MoveKind; damage: number; cooldown: number; color: string; summary: string }>;
  superUltTitle: string;
  superUltCastName: string;
  superUltDamage: number;
}

interface ChatEntry {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  tips?: string[];
  blueprint?: AiBlueprint;
  saved?: boolean;
}

const VALID_TEMPLATES = new Set<CharacterId>([
  'gojo', 'yuji', 'sukuna', 'heian_sukuna', 'meguna', 'yuta', 'megumi', 'kashimo', 'hakari', 'toji',
  'mahito', 'choso', 'todo', 'nanami', 'naoya', 'higuruma', 'jogo', 'dagon', 'uraume', 'yuki',
  'geto', 'kenjaku', 'yorozu', 'maki', 'kusakabe',
  'goku', 'naruto', 'luffy', 'ichigo', 'tanjiro', 'deku', 'sonic',
]);

const VALID_MOVE_KINDS = new Set<MoveKind>([
  'pull-orb', 'repel-blast', 'rapid-rush', 'launcher-kick', 'combo-rush',
  'ground-slam', 'divergent-hit', 'counter', 'volley', 'crush-doors',
  'uppercut-surge', 'dive-kick', 'slash-wave', 'cleave-grab',
  'beam', 'hold-beam', 'domain-cast', 'world-slash', 'radial-slashes', 'meteor-drop',
]);

const SAFE_HEX = /^#[0-9a-fA-F]{6}$/;
function hexOr(val: unknown, fallback: string): string {
  return typeof val === 'string' && SAFE_HEX.test(val.trim()) ? val.trim() : fallback;
}

function buildFighterFromBlueprint(bp: AiBlueprint): CustomCharacterDef {
  const base = makeDefaultCustomCharacter(bp.name || 'AI Sorcerer');
  const template: CharacterId = VALID_TEMPLATES.has(bp.baseTemplateId) ? bp.baseTemplateId : 'yuji';
  const mapMove = (
    m: AiBlueprint['baseMoves'][number] | undefined,
    idx: number,
    isAwakened: boolean
  ): CustomMoveDef => {
    const fallback = makeBlankCustomMove(idx + 1);
    if (!m) return fallback;
    const safeKind: MoveKind = VALID_MOVE_KINDS.has(m.kind) ? m.kind : isAwakened ? 'beam' : 'combo-rush';
    const c = hexOr(m.color, isAwakened ? hexOr(bp.secondaryColor, '#a855f7') : hexOr(bp.primaryColor, '#38bdf8'));
    return {
      ...fallback,
      name: String(m.name || fallback.name).slice(0, 32),
      kind: safeKind,
      damage: Math.max(8, Math.min(isAwakened ? 140 : 65, Number(m.damage) || (isAwakened ? 48 : 22))),
      cooldown: Math.max(2, Math.min(20, Number(m.cooldown) || (isAwakened ? 8 : 5))),
      guardBreak: isAwakened || safeKind === 'beam' || safeKind === 'ground-slam' || safeKind === 'world-slash',
      unblockable: safeKind === 'domain-cast',
      color: c,
      accentColor: '#ffffff',
      summary: String(m.summary || 'AI-crafted signature technique.').slice(0, 120),
    };
  };

  const bMoves = [0, 1, 2, 3].map((i) => mapMove(bp.baseMoves?.[i], i, false)) as CustomCharacterDef['baseMoves'];
  const aMoves = [0, 1, 2, 3].map((i) => mapMove(bp.awakenedMoves?.[i], i, true)) as CustomCharacterDef['awakenedMoves'];
  const sMoves = aMoves.map((m) => ({ ...m, damage: Math.min(180, Math.round(m.damage * 1.25)) })) as CustomCharacterDef['superAwakenedMoves'];

  const raw: CustomCharacterDef = {
    ...base,
    name: String(bp.name || 'AI Sorcerer').slice(0, 28),
    title: String(bp.title || 'AI-Forged Fighter').slice(0, 40),
    baseTemplateId: template,
    primaryColor: hexOr(bp.primaryColor, '#38bdf8'),
    secondaryColor: hexOr(bp.secondaryColor, '#a855f7'),
    glowColor: hexOr(bp.glowColor, hexOr(bp.primaryColor, '#38bdf8')),
    hairColor: hexOr(bp.hairColor, '#e2e8f0'),
    outfitColor: hexOr(bp.outfitColor, '#0f172a'),
    accentOutfitColor: hexOr(bp.accentOutfitColor, hexOr(bp.primaryColor, '#38bdf8')),
    specialName: String(bp.specialName || 'Flash Step').slice(0, 24),
    specialSummary: String(bp.specialSummary || 'High-speed cursed energy repositioning technique.').slice(0, 120),
    awakeningName: String(bp.awakeningName || 'Overdrive').slice(0, 28),
    awakeningTitle: bp.domainEnabled
      ? `DOMAIN EXPANSION: ${String(bp.domainName || 'INFINITE ECLIPSE').toUpperCase().slice(0, 34)}`
      : String(bp.awakeningTitle || bp.awakeningName || 'MAXIMUM OUTPUT').toUpperCase().slice(0, 38),
    awakeningColor: hexOr(bp.primaryColor, '#38bdf8'),
    baseMoves: bMoves,
    awakenedMoves: aMoves,
    superAwakenedMoves: sMoves,
    superUlt: {
      ...base.superUlt,
      title: String(bp.superUltTitle || 'CATACLYSM OVERDRIVE').toUpperCase().slice(0, 36),
      castName: String(bp.superUltCastName || 'Absolute Finality').slice(0, 32),
      damage: Math.max(80, Math.min(260, Number(bp.superUltDamage) || 165)),
      color: hexOr(bp.primaryColor, '#38bdf8'),
      accentColor: hexOr(bp.secondaryColor, '#facc15'),
      summary: String(bp.domainDescription || 'AI-generated Stage-2 Super Ultimate finisher.').slice(0, 120),
    },
    domain: {
      ...base.domain,
      enabled: Boolean(bp.domainEnabled),
      name: String(bp.domainName || 'Infinite Eclipse').slice(0, 32),
      color: hexOr(bp.primaryColor, '#38bdf8'),
    },
  };

  return normalizeCustomCharacter(raw);
}

const BUILD_SUGGESTIONS = [
  'Cosmic black hole gravity domain with pull moves',
  'Crimson lightning ninja who teleports and slashes',
  'Solar flame katana sorcerer with a burning shrine domain',
  'Ice & shadow monarch fighter with giant sky drops',
];

const COACH_SUGGESTIONS = [
  'Give me a strong combo route and escape tips',
  'How do I beat Sukuna and Gojo in 3D?',
  'Best way to use my 3 dashes and 3 escapes?',
  'When should I pop my Domain Expansion?',
];

export function AIAssistantModal({
  activeFighterName,
  activeFighterSummary,
  initialMode = 'build',
  onSaveAndEquipFighter,
  onOpenCreatorWithFighter,
  onClose,
}: AIAssistantModalProps) {
  const [mode, setMode] = useState<'build' | 'coach'>(initialMode);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text:
        initialMode === 'build'
          ? 'What would you like your Domain Expansion to be like, or what kind of moveset are you trying to make? Tell me your idea and I can build a playable fighter you can save and equip in 1 click.'
          : `Ready to coach you on ${activeFighterName}! Ask about combos, dashes, evasive escapes, Domain timing, or tough matchups.`,
    },
  ]);

  const sendPrompt = async (overrideText?: string) => {
    const prompt = (overrideText ?? input).trim();
    if (!prompt || loading) return;
    setError(null);
    setInput('');
    const userMsg: ChatEntry = { id: `u-${Date.now()}`, role: 'user', text: prompt };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const res = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          prompt,
          fighterName: activeFighterName,
          fighterSummary: activeFighterSummary,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'AI service returned an error. Please try again.');
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: String(data.reply || 'Done!'),
          tips: Array.isArray(data.tips) ? data.tips.map(String) : undefined,
          blueprint: data.blueprint as AiBlueprint | undefined,
        },
      ]);
    } catch {
      setError('Could not reach the AI server. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleEquipBlueprint = (msgId: string, bp: AiBlueprint) => {
    const def = buildFighterFromBlueprint(bp);
    onSaveAndEquipFighter(def);
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, saved: true } : m)));
    if (onOpenCreatorWithFighter) {
      // keep modal open with saved state so user can choose to inspect or close
    }
  };

  const suggestions = mode === 'build' ? BUILD_SUGGESTIONS : COACH_SUGGESTIONS;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 sm:p-5">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-violet-500/40 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">Shibuya AI Architect & Coach</h2>
              <p className="text-[11px] text-slate-400">
                Design custom Domains & movesets or get live combat tips for {activeFighterName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-2 border-b border-slate-800 bg-slate-950/60 px-5 py-2.5">
          <button
            type="button"
            onClick={() => {
              setMode('build');
              setError(null);
            }}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              mode === 'build'
                ? 'bg-violet-500 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            Build Moveset & Domain
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('coach');
              setError(null);
            }}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              mode === 'coach'
                ? 'bg-sky-500 text-slate-950'
                : 'bg-slate-900 text-slate-400 hover:text-white'
            }`}
          >
            <Swords className="h-3.5 w-3.5" />
            Main Game Tips
          </button>
        </div>

        {/* Chat History */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col gap-2 ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[92%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'border border-slate-800 bg-slate-950 text-slate-100'
                }`}
              >
                {m.text}
                {m.tips && m.tips.length > 0 && (
                  <ul className="mt-2.5 space-y-1.5 border-t border-slate-800 pt-2 text-xs text-slate-200">
                    {m.tips.map((tip, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="font-black text-sky-400">{i + 1}.</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {m.blueprint && (
                <div className="w-full max-w-[94%] rounded-xl border border-violet-500/40 bg-slate-950 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-6 w-6 rounded-md border border-white/20"
                        style={{
                          background: `linear-gradient(135deg, ${hexOr(m.blueprint.primaryColor, '#38bdf8')}, ${hexOr(m.blueprint.secondaryColor, '#a855f7')})`,
                        }}
                      />
                      <div>
                        <div className="text-sm font-black text-white">{m.blueprint.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {m.blueprint.title} · Base: {m.blueprint.baseTemplateId.toUpperCase()}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={m.saved}
                      onClick={() => handleEquipBlueprint(m.id, m.blueprint!)}
                      className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-black transition-colors cursor-pointer ${
                        m.saved
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                          : 'bg-violet-500 text-white hover:bg-violet-400'
                      }`}
                    >
                      {m.saved ? <Check className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
                      {m.saved ? 'Saved & Equipped!' : 'Save & Equip Fighter'}
                    </button>
                  </div>
                  {m.saved && (
                    <div className="mt-2 rounded-lg border border-emerald-500/35 bg-emerald-950/40 px-3 py-1.5 text-[11px] font-bold text-emerald-300">
                      Equipped! Close this window to test your new moveset in 2D or 3D Shibuya right now.
                    </div>
                  )}

                  {m.blueprint.domainEnabled && (
                    <div className="mt-2.5 rounded-lg bg-slate-900 px-3 py-2 text-xs">
                      <span className="font-black text-amber-300">DOMAIN: {m.blueprint.domainName}</span>
                      <p className="mt-0.5 text-slate-300">{m.blueprint.domainDescription}</p>
                    </div>
                  )}

                  <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                    <div>
                      <div className="mb-1 text-[10px] font-black tracking-wider text-slate-400 uppercase">Base Moves</div>
                      <div className="space-y-1">
                        {m.blueprint.baseMoves?.slice(0, 4).map((mv, idx) => (
                          <div key={idx} className="flex items-center justify-between rounded bg-slate-900 px-2.5 py-1">
                            <span className="font-bold text-slate-100 truncate">[{idx + 1}] {mv.name}</span>
                            <span className="ml-2 shrink-0 font-mono-tabular text-[10px] text-slate-400">{mv.damage} dmg</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 text-[10px] font-black tracking-wider text-violet-300 uppercase">Awakened Moves</div>
                      <div className="space-y-1">
                        {m.blueprint.awakenedMoves?.slice(0, 4).map((mv, idx) => (
                          <div key={idx} className="flex items-center justify-between rounded bg-slate-900 px-2.5 py-1">
                            <span className="font-bold text-violet-100 truncate">[{idx + 1}] {mv.name}</span>
                            <span className="ml-2 shrink-0 font-mono-tabular text-[10px] text-violet-300">{mv.damage} dmg</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs font-semibold text-violet-300">
              <Sparkles className="h-3.5 w-3.5 animate-pulse" />
              {mode === 'build' ? 'Forging your custom fighter & Domain...' : 'Analyzing your matchup...'}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
              {error}
            </div>
          )}
        </div>

        {/* Suggestions + Input */}
        <div className="border-t border-slate-800 bg-slate-950/80 px-5 py-3.5">
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                disabled={loading}
                onClick={() => sendPrompt(s)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-violet-400 hover:text-white cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendPrompt();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={600}
              placeholder={
                mode === 'build'
                  ? 'Describe your dream Domain Expansion or moveset...'
                  : `Ask for tips with ${activeFighterName}...`
              }
              className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="flex items-center gap-1.5 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-black text-white hover:bg-violet-400 disabled:opacity-45 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

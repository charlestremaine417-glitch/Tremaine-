import { useState } from 'react';
import { X, Plus, Trash2, Copy, Save, Play, MapPin, Check } from 'lucide-react';
import {
  BASE_TEMPLATE_OPTIONS,
  CustomCharacterDef,
  CustomMapDef,
  CustomMapProp,
  CustomMapPropShape,
  CustomMoveDef,
  DOMAIN_VISUAL_OPTIONS,
  MAP_PROP_STYLE_OPTIONS,
  MAP_WEATHER_OPTIONS,
  MOVE_KIND_OPTIONS,
  SUPER_ULT_STYLE_OPTIONS,
  SURE_HIT_OPTIONS,
  buildCustomCharacterConfig,
  getPresetCharacters,
  getPresetMaps,
  makeDefaultCustomCharacter,
  makeDefaultCustomMap,
} from '../game/customStore';
import { FighterPortrait } from './FighterPortrait';

type StudioTab = 'character' | 'moves' | 'ult' | 'domain' | 'maps';

interface CreatorStudioModalProps {
  customFighters: CustomCharacterDef[];
  customMaps: CustomMapDef[];
  selectedCustomP1Id: string | null;
  selectedMapId: string | null;
  initialTab?: StudioTab;
  editingFighterId?: string | null;
  onSaveFighter: (def: CustomCharacterDef, equipP1?: boolean) => CustomCharacterDef[] | void;
  onDeleteFighter: (id: string) => void;
  onEquipFighterP1: (id: string) => void;
  onEquipFighterP2: (id: string) => void;
  onSaveMap: (map: CustomMapDef, equip?: boolean) => CustomMapDef[] | void;
  onDeleteMap: (id: string) => void;
  onEquipMap: (id: string | null) => void;
  onPlayNow: (fighter?: CustomCharacterDef | null, map?: CustomMapDef | null) => void;
  onClose: () => void;
}

const PROP_SHAPES: Array<{ value: CustomMapPropShape; label: string }> = [
  { value: 'torii', label: 'Torii Gate' },
  { value: 'pillar', label: 'Pillar' },
  { value: 'building', label: 'Building' },
  { value: 'crystal', label: 'Crystal' },
  { value: 'rock', label: 'Boulder' },
];

export function CreatorStudioModal({
  customFighters,
  customMaps,
  selectedCustomP1Id,
  selectedMapId,
  initialTab = 'character',
  editingFighterId = null,
  onSaveFighter,
  onDeleteFighter,
  onEquipFighterP1,
  onEquipFighterP2,
  onSaveMap,
  onDeleteMap,
  onEquipMap,
  onPlayNow,
  onClose,
}: CreatorStudioModalProps) {
  const [tab, setTab] = useState<StudioTab>(initialTab);
  const [draft, setDraft] = useState<CustomCharacterDef>(() => {
    const existing = editingFighterId
      ? customFighters.find((f) => f.id === editingFighterId)
      : customFighters[0];
    return existing ? JSON.parse(JSON.stringify(existing)) : makeDefaultCustomCharacter();
  });
  const [mapDraft, setMapDraft] = useState<CustomMapDef>(() => {
    const existing = selectedMapId
      ? customMaps.find((m) => m.id === selectedMapId)
      : customMaps[0];
    return existing ? JSON.parse(JSON.stringify(existing)) : makeDefaultCustomMap();
  });
  const [ultSubTab, setUltSubTab] = useState<'awakened' | 'super'>('awakened');
  const [notice, setNotice] = useState<string | null>(null);
  const [fighterDirty, setFighterDirty] = useState<boolean>(
    () => initialTab !== 'maps' || Boolean(editingFighterId)
  );
  const [mapDirty, setMapDirty] = useState<boolean>(() => initialTab === 'maps');
  const [newPropShape, setNewPropShape] = useState<CustomMapPropShape>('torii');
  const [newPropX, setNewPropX] = useState(640);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((prev) => (prev === msg ? null : prev)), 2200);
  };

  const previewCfg = buildCustomCharacterConfig(draft);

  const updateDraft: typeof setDraft = (updater) => {
    setFighterDirty(true);
    setDraft(updater);
  };

  const updateMapDraft: typeof setMapDraft = (updater) => {
    setMapDirty(true);
    setMapDraft(updater);
  };

  const updateMove = (
    group: 'baseMoves' | 'awakenedMoves' | 'superAwakenedMoves',
    idx: 0 | 1 | 2 | 3,
    patch: Partial<CustomMoveDef>
  ) => {
    setFighterDirty(true);
    setDraft((prev) => {
      const nextGroup = [...prev[group]] as [CustomMoveDef, CustomMoveDef, CustomMoveDef, CustomMoveDef];
      nextGroup[idx] = { ...nextGroup[idx], ...patch };
      return { ...prev, [group]: nextGroup };
    });
  };

  const handleSaveFighter = (equipP1 = false): CustomCharacterDef => {
    const clean: CustomCharacterDef = {
      ...draft,
      name: draft.name.trim() || 'Custom Sorcerer',
      updatedAt: Date.now(),
    };
    onSaveFighter(clean, equipP1);
    setDraft(clean);
    flashNotice(equipP1 ? `Saved & equipped ${clean.name}` : `Saved ${clean.name}`);
    return clean;
  };

  const handleNewFighter = () => {
    setFighterDirty(true);
    setDraft(makeDefaultCustomCharacter(`Sorcerer ${customFighters.length + 1}`));
    setTab('character');
    flashNotice('Started a fresh custom fighter');
  };

  const handleDuplicateFighter = () => {
    const copy: CustomCharacterDef = {
      ...JSON.parse(JSON.stringify(draft)),
      id: `custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: `${draft.name} II`,
      updatedAt: Date.now(),
    };
    setFighterDirty(true);
    setDraft(copy);
    flashNotice(`Duplicated as ${copy.name} — click Save to keep`);
  };

  const handleSaveMap = (equip = false): CustomMapDef => {
    const clean: CustomMapDef = {
      ...mapDraft,
      name: mapDraft.name.trim() || 'Custom Arena',
      updatedAt: Date.now(),
    };
    onSaveMap(clean, equip);
    setMapDraft(clean);
    flashNotice(equip ? `Saved & equipped ${clean.name}` : `Saved map ${clean.name}`);
    return clean;
  };

  const handleAddProp = () => {
    const p: CustomMapProp = {
      id: `prop-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      x: Math.max(80, Math.min(1200, newPropX)),
      w: newPropShape === 'building' ? 78 : newPropShape === 'torii' ? 68 : 48,
      h: newPropShape === 'building' ? 210 : newPropShape === 'torii' ? 175 : 150,
      shape: newPropShape,
    };
    updateMapDraft((prev) => ({ ...prev, props: [...prev.props, p] }));
  };

  const renderMoveEditor = (
    group: 'baseMoves' | 'awakenedMoves' | 'superAwakenedMoves',
    label: string
  ) => (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {draft[group].map((move, i) => {
        const idx = i as 0 | 1 | 2 | 3;
        return (
          <div key={`${group}-${idx}`} className="flex flex-col gap-2.5 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">
                {label} · Key {idx + 1}
              </span>
              <input
                type="color"
                value={move.color}
                onChange={(e) => updateMove(group, idx, { color: e.target.value })}
                className="h-6 w-9 cursor-pointer rounded border border-slate-700 bg-transparent"
                aria-label={`Color for ${label} move ${idx + 1}`}
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={move.name}
                onChange={(e) => updateMove(group, idx, { name: e.target.value })}
                placeholder="Move name"
                className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-white outline-none focus:border-sky-400"
              />
              <select
                value={move.kind}
                onChange={(e) => updateMove(group, idx, { kind: e.target.value as CustomMoveDef['kind'] })}
                className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-400"
              >
                {MOVE_KIND_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <label className="flex flex-col gap-1 text-slate-400">
                Damage
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={move.damage}
                  onChange={(e) => updateMove(group, idx, { damage: Number(e.target.value) || 1 })}
                  className="font-mono-tabular rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-white outline-none focus:border-sky-400"
                />
              </label>
              <label className="flex flex-col gap-1 text-slate-400">
                Cooldown (s)
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={move.cooldown}
                  onChange={(e) => updateMove(group, idx, { cooldown: Number(e.target.value) || 1 })}
                  className="font-mono-tabular rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-white outline-none focus:border-sky-400"
                />
              </label>
              <label className="flex flex-col gap-1 text-slate-400">
                Range
                <input
                  type="number"
                  min={80}
                  max={720}
                  value={move.range}
                  onChange={(e) => updateMove(group, idx, { range: Number(e.target.value) || 120 })}
                  className="font-mono-tabular rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-white outline-none focus:border-sky-400"
                />
              </label>
            </div>

            <input
              type="text"
              value={move.summary}
              onChange={(e) => updateMove(group, idx, { summary: e.target.value })}
              placeholder="Short move description"
              className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 outline-none focus:border-sky-400"
            />

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={move.guardBreak}
                  onChange={(e) => updateMove(group, idx, { guardBreak: e.target.checked })}
                  className="accent-sky-400"
                />
                Guard break
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={move.unblockable}
                  onChange={(e) => updateMove(group, idx, { unblockable: e.target.checked })}
                  className="accent-rose-400"
                />
                Unblockable
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={Boolean(move.holdable)}
                  onChange={(e) => updateMove(group, idx, { holdable: e.target.checked })}
                  className="accent-amber-400"
                />
                Holdable
              </label>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-sm">
      <div className="flex max-h-[94vh] w-full max-w-[1160px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#0b0e16] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-baseline gap-3">
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-white">
              Create Studio
            </h2>
            <span className="hidden sm:inline text-xs text-slate-400">
              Custom characters, moves, ult, super ult, domain sure-hits & maps
            </span>
          </div>

          <div className="flex items-center gap-2">
            {notice && (
              <span className="flex items-center gap-1 text-xs font-medium text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                {notice}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              aria-label="Close creator studio"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-slate-950/60 px-5 py-2.5">
          <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-900 p-1">
            {([
              { id: 'character', label: 'Character' },
              { id: 'moves', label: 'Base Moves' },
              { id: 'ult', label: 'Ult & Super Ult' },
              { id: 'domain', label: 'Domain' },
              { id: 'maps', label: 'Maps' },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (t.id === 'maps') setMapDirty(true);
                  else setFighterDirty(true);
                  setTab(t.id);
                }}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  tab === t.id ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {tab !== 'maps' ? (
              <>
                <button
                  type="button"
                  onClick={() => handleSaveFighter(false)}
                  className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const savedFighter = handleSaveFighter(true);
                    const savedMap = mapDirty
                      ? handleSaveMap(true)
                      : selectedMapId
                      ? customMaps.find((m) => m.id === selectedMapId) ?? null
                      : null;
                    onPlayNow(savedFighter, savedMap);
                  }}
                  className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Save & Play
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleSaveMap(false)}
                  className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-800 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Map
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const savedMap = handleSaveMap(true);
                    // Also save & equip the custom character if user edited or created one
                    const savedFighter = fighterDirty
                      ? handleSaveFighter(true)
                      : selectedCustomP1Id
                      ? customFighters.find((f) => f.id === selectedCustomP1Id) ?? null
                      : null;
                    onPlayNow(savedFighter, savedMap);
                  }}
                  className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Save & Fight Here
                </button>
              </>
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'character' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Saved Fighters & Presets */}
              <div className="flex flex-col gap-3 lg:col-span-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">Your Fighters ({customFighters.length})</h3>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleDuplicateFighter}
                      className="rounded-md border border-slate-800 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                      title="Duplicate current fighter"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNewFighter}
                      className="flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      New
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  {customFighters.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-800 p-4 text-xs text-slate-400">
                      No custom fighters saved yet. Name your character, pick moves, build a domain, and click Save.
                    </div>
                  ) : (
                    customFighters.map((cf) => (
                      <div
                        key={cf.id}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                          draft.id === cf.id
                            ? 'border-sky-500/70 bg-slate-900'
                            : 'border-slate-800 bg-slate-950/70'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setDraft(JSON.parse(JSON.stringify(cf)))}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="font-semibold text-white truncate">{cf.name}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {cf.domain.enabled ? cf.domain.name : 'No Domain'} · {Math.round(cf.maxHp * 2.95)} HP
                          </div>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEquipFighterP1(cf.id)}
                            className="rounded bg-slate-800 px-1.5 py-1 text-[10px] font-bold text-sky-300 hover:bg-slate-700 cursor-pointer"
                          >
                            P1
                          </button>
                          <button
                            type="button"
                            onClick={() => onEquipFighterP2(cf.id)}
                            className="rounded bg-slate-800 px-1.5 py-1 text-[10px] font-bold text-rose-300 hover:bg-slate-700 cursor-pointer"
                          >
                            P2
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteFighter(cf.id)}
                            className="rounded p-1 text-slate-500 hover:bg-rose-950/60 hover:text-rose-400 cursor-pointer"
                            aria-label={`Delete ${cf.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="border-t border-slate-800/80 pt-3">
                  <div className="mb-2 text-xs font-medium text-slate-400">Starter Templates</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {getPresetCharacters().map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setFighterDirty(true);
                          setDraft({
                            ...preset,
                            id: `custom-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                          });
                          flashNotice(`Loaded ${preset.name} template`);
                        }}
                        className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-2 text-left text-xs text-slate-200 hover:border-slate-600 cursor-pointer"
                      >
                        <div className="font-semibold truncate">{preset.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">{preset.domain.sureHitType}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Fighter Identity, Colors & Stats */}
              <div className="flex flex-col gap-5 lg:col-span-8">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 items-stretch">
                  <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-950 p-3 sm:col-span-4">
                    <div className="h-32 w-32 overflow-hidden rounded-xl border border-slate-700">
                      <FighterPortrait character={previewCfg} />
                    </div>
                    <div className="mt-2.5 font-display text-lg font-extrabold text-white truncate max-w-full">
                      {draft.name || 'Unnamed'}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate max-w-full">
                      {draft.title || 'Custom Sorcerer'}
                    </div>
                  </div>

                  <div className="flex flex-col justify-between gap-3 sm:col-span-8">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="flex flex-col gap-1 text-xs text-slate-400">
                        Character Name
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                          placeholder="e.g. Void Ronin"
                          className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs text-slate-400">
                        Title / Epithet
                        <input
                          type="text"
                          value={draft.title}
                          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                          placeholder="e.g. Honored Blade"
                          className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                        />
                      </label>
                    </div>

                    <label className="flex flex-col gap-1 text-xs text-slate-400">
                      Fighting Style Base (Animations & 3D Fallback)
                      <select
                        value={draft.baseTemplateId}
                        onChange={(e) =>
                          setDraft({ ...draft, baseTemplateId: e.target.value as CustomCharacterDef['baseTemplateId'] })
                        }
                        className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                      >
                        {BASE_TEMPLATE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {([
                        ['primaryColor', 'Primary'],
                        ['secondaryColor', 'Second'],
                        ['glowColor', 'Aura'],
                        ['hairColor', 'Hair'],
                        ['outfitColor', 'Outfit'],
                        ['skinColor', 'Skin'],
                      ] as const).map(([key, label]) => (
                        <label key={key} className="flex flex-col items-center gap-1 text-[11px] text-slate-400">
                          <input
                            type="color"
                            value={draft[key]}
                            onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                            className="h-8 w-full cursor-pointer rounded-md border border-slate-700 bg-transparent"
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:grid-cols-3">
                  <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                    <span className="flex justify-between">
                      <span>Max Health</span>
                      <span className="font-mono-tabular text-sky-300">{Math.round(draft.maxHp * 2.95)} HP</span>
                    </span>
                    <input
                      type="range"
                      min={170}
                      max={350}
                      value={draft.maxHp}
                      onChange={(e) => setDraft({ ...draft, maxHp: Number(e.target.value) })}
                      className="accent-sky-400"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                    <span className="flex justify-between">
                      <span>Move Speed</span>
                      <span className="font-mono-tabular text-sky-300">{draft.moveSpeed}</span>
                    </span>
                    <input
                      type="range"
                      min={250}
                      max={460}
                      value={draft.moveSpeed}
                      onChange={(e) => setDraft({ ...draft, moveSpeed: Number(e.target.value) })}
                      className="accent-sky-400"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                    <span className="flex justify-between">
                      <span>M1 Combo Damage</span>
                      <span className="font-mono-tabular text-sky-300">{draft.m1Damage} DMG</span>
                    </span>
                    <input
                      type="range"
                      min={6}
                      max={26}
                      value={draft.m1Damage}
                      onChange={(e) => setDraft({ ...draft, m1Damage: Number(e.target.value) })}
                      className="accent-sky-400"
                    />
                  </label>
                </div>

                {/* Special Move (R) */}
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:grid-cols-12">
                  <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-4">
                    Special Move Name (R Key)
                    <input
                      type="text"
                      value={draft.specialName}
                      onChange={(e) => setDraft({ ...draft, specialName: e.target.value })}
                      className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-white outline-none focus:border-sky-400"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-2">
                    Cooldown (s)
                    <input
                      type="number"
                      min={2}
                      max={20}
                      value={draft.specialCooldown}
                      onChange={(e) => setDraft({ ...draft, specialCooldown: Number(e.target.value) || 6 })}
                      className="font-mono-tabular rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-white outline-none focus:border-sky-400"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-6">
                    Special Description
                    <input
                      type="text"
                      value={draft.specialSummary}
                      onChange={(e) => setDraft({ ...draft, specialSummary: e.target.value })}
                      className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-white outline-none focus:border-sky-400"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {tab === 'moves' && (
            <div className="flex flex-col gap-4">
              <div className="text-xs text-slate-400">
                Customize all 4 base hotbar attacks (keys 1–4). Pick Black Flash Strike to enable chained follow-up Black Flashes!
              </div>
              {renderMoveEditor('baseMoves', 'Base Move')}
            </div>
          )}

          {tab === 'ult' && (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 rounded-lg bg-slate-950 p-1">
                  <button
                    type="button"
                    onClick={() => setUltSubTab('awakened')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      ultSubTab === 'awakened' ? 'bg-slate-800 text-amber-300' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Ult / Awakening (G)
                  </button>
                  <button
                    type="button"
                    onClick={() => setUltSubTab('super')}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      ultSubTab === 'super' ? 'bg-slate-800 text-fuchsia-300' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Super Ult (Stage 2)
                  </button>
                </div>
              </div>

              {ultSubTab === 'awakened' ? (
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:grid-cols-4">
                    <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-2">
                      Ult / Awakening Name
                      <input
                        type="text"
                        value={draft.awakeningName}
                        onChange={(e) => setDraft({ ...draft, awakeningName: e.target.value })}
                        className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-white outline-none focus:border-amber-400"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-slate-400">
                      Duration (s)
                      <input
                        type="number"
                        min={10}
                        max={45}
                        value={draft.awakeningDuration}
                        onChange={(e) => setDraft({ ...draft, awakeningDuration: Number(e.target.value) || 20 })}
                        className="font-mono-tabular rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-white outline-none focus:border-amber-400"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-slate-400">
                      Aura Color
                      <input
                        type="color"
                        value={draft.awakeningColor}
                        onChange={(e) => setDraft({ ...draft, awakeningColor: e.target.value })}
                        className="h-9 w-full cursor-pointer rounded-lg border border-slate-700 bg-transparent"
                      />
                    </label>
                  </div>
                  {renderMoveEditor('awakenedMoves', 'Ult Move')}
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:grid-cols-12">
                    <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-4">
                      Super Ult Title
                      <input
                        type="text"
                        value={draft.superUlt.title}
                        onChange={(e) =>
                          setDraft({ ...draft, superUlt: { ...draft.superUlt, title: e.target.value } })
                        }
                        className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-white outline-none focus:border-fuchsia-400"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-3">
                      Finisher Name
                      <input
                        type="text"
                        value={draft.superUlt.castName}
                        onChange={(e) =>
                          setDraft({ ...draft, superUlt: { ...draft.superUlt, castName: e.target.value } })
                        }
                        className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-white outline-none focus:border-fuchsia-400"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-3">
                      Animation Style
                      <select
                        value={draft.superUlt.style}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            superUlt: { ...draft.superUlt, style: e.target.value as CustomCharacterDef['superUlt']['style'] },
                          })
                        }
                        className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-fuchsia-400"
                      >
                        {SUPER_ULT_STYLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-2">
                      Blast DMG
                      <input
                        type="number"
                        min={40}
                        max={280}
                        value={draft.superUlt.damage}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            superUlt: { ...draft.superUlt, damage: Number(e.target.value) || 120 },
                          })
                        }
                        className="font-mono-tabular rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 text-sm text-white outline-none focus:border-fuchsia-400"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-8">
                      Super Ult Description
                      <input
                        type="text"
                        value={draft.superUlt.summary}
                        onChange={(e) =>
                          setDraft({ ...draft, superUlt: { ...draft.superUlt, summary: e.target.value } })
                        }
                        className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-white outline-none focus:border-fuchsia-400"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-2">
                      Main Color
                      <input
                        type="color"
                        value={draft.superUlt.color}
                        onChange={(e) =>
                          setDraft({ ...draft, superUlt: { ...draft.superUlt, color: e.target.value } })
                        }
                        className="h-9 w-full cursor-pointer rounded-lg border border-slate-700 bg-transparent"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-2">
                      Accent Color
                      <input
                        type="color"
                        value={draft.superUlt.accentColor}
                        onChange={(e) =>
                          setDraft({ ...draft, superUlt: { ...draft.superUlt, accentColor: e.target.value } })
                        }
                        className="h-9 w-full cursor-pointer rounded-lg border border-slate-700 bg-transparent"
                      />
                    </label>
                  </div>
                  {renderMoveEditor('superAwakenedMoves', 'Super Ult Move')}
                </div>
              )}
            </div>
          )}

          {tab === 'domain' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="flex flex-col gap-4 lg:col-span-7">
                <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3">
                  <div>
                    <div className="text-sm font-semibold text-white">Enable Custom Domain Expansion</div>
                    <div className="text-xs text-slate-400">
                      Press G when your Awakening meter is full to expand this domain and activate its sure-hit.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.domain.enabled}
                    onChange={(e) =>
                      setDraft({ ...draft, domain: { ...draft.domain, enabled: e.target.checked } })
                    }
                    className="h-5 w-5 cursor-pointer accent-sky-400"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-7">
                    Domain Name
                    <input
                      type="text"
                      value={draft.domain.name}
                      onChange={(e) =>
                        setDraft({ ...draft, domain: { ...draft.domain, name: e.target.value } })
                      }
                      className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-3">
                    Visual Backdrop
                    <select
                      value={draft.domain.visual}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          domain: { ...draft.domain, visual: e.target.value as CustomCharacterDef['domain']['visual'] },
                        })
                      }
                      className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-2 text-xs text-white outline-none focus:border-sky-400"
                    >
                      {DOMAIN_VISUAL_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-2">
                    Color
                    <input
                      type="color"
                      value={draft.domain.color}
                      onChange={(e) =>
                        setDraft({ ...draft, domain: { ...draft.domain, color: e.target.value } })
                      }
                      className="h-9 w-full cursor-pointer rounded-lg border border-slate-700 bg-transparent"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:grid-cols-2">
                  <div className="sm:col-span-2 text-xs font-semibold text-white">Custom Sure-Hit Effect</div>
                  <div className="grid grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-2">
                    {SURE_HIT_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setDraft({ ...draft, domain: { ...draft.domain, sureHitType: opt.value } })
                        }
                        className={`rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                          draft.domain.sureHitType === opt.value
                            ? 'border-sky-400 bg-slate-900'
                            : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                        }`}
                      >
                        <div className="text-xs font-semibold text-white">{opt.label}</div>
                        <div className="text-[11px] text-slate-400">{opt.desc}</div>
                      </button>
                    ))}
                  </div>

                  <label className="flex flex-col gap-1 text-xs text-slate-400">
                    Sure-Hit Damage per Tick
                    <input
                      type="number"
                      min={1}
                      max={35}
                      value={draft.domain.sureHitDamage}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          domain: { ...draft.domain, sureHitDamage: Number(e.target.value) || 5 },
                        })
                      }
                      className="font-mono-tabular rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-white outline-none focus:border-sky-400"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs text-slate-400">
                    Tick Interval ({draft.domain.sureHitInterval.toFixed(2)}s)
                    <input
                      type="range"
                      min={0.35}
                      max={2.0}
                      step={0.05}
                      value={draft.domain.sureHitInterval}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          domain: { ...draft.domain, sureHitInterval: Number(e.target.value) },
                        })
                      }
                      className="accent-sky-400 mt-1.5"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-2">
                    Sure-Hit Callout Text
                    <input
                      type="text"
                      value={draft.domain.sureHitCallout}
                      onChange={(e) =>
                        setDraft({ ...draft, domain: { ...draft.domain, sureHitCallout: e.target.value } })
                      }
                      className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-white outline-none focus:border-sky-400"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300 sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={draft.domain.hasBarrier}
                      onChange={(e) =>
                        setDraft({ ...draft, domain: { ...draft.domain, hasBarrier: e.target.checked } })
                      }
                      className="accent-sky-400"
                    />
                    Closed outer barrier dome (uncheck for open-barrier domain like Sukuna/Kenjaku)
                  </label>
                </div>
              </div>

              {/* Domain Live Preview */}
              <div className="flex flex-col gap-3 lg:col-span-5">
                <div className="text-xs font-semibold text-slate-400">Domain Preview</div>
                <div
                  className="relative flex aspect-[16/10] w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-slate-800 p-4 text-center"
                  style={{
                    background: `radial-gradient(circle at 50% 65%, ${draft.domain.color}55, #090b10 78%)`,
                  }}
                >
                  {draft.domain.hasBarrier && (
                    <div
                      className="pointer-events-none absolute inset-x-6 bottom-0 h-[85%] rounded-t-full border-t-4 border-x-2 opacity-65"
                      style={{ borderColor: draft.domain.color }}
                    />
                  )}
                  <div className="relative z-10 text-[11px] uppercase tracking-widest text-slate-300">
                    Domain Expansion
                  </div>
                  <div
                    className="relative z-10 mt-1 font-display text-2xl font-extrabold tracking-wide text-white"
                    style={{ textShadow: `0 0 22px ${draft.domain.color}` }}
                  >
                    {draft.domain.name || 'CUSTOM DOMAIN'}
                  </div>
                  <div className="relative z-10 mt-3 text-xs text-slate-200">
                    {SURE_HIT_OPTIONS.find((s) => s.value === draft.domain.sureHitType)?.label} ·{' '}
                    {draft.domain.sureHitDamage} DMG every {draft.domain.sureHitInterval.toFixed(2)}s
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'maps' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Saved Maps & Presets */}
              <div className="flex flex-col gap-3 lg:col-span-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">Your Maps ({customMaps.length})</h3>
                  <button
                    type="button"
                    onClick={() => setMapDraft(makeDefaultCustomMap(`Arena ${customMaps.length + 1}`))}
                    className="flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onEquipMap(null)}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs cursor-pointer ${
                    selectedMapId === null
                      ? 'border-sky-400 bg-slate-900 text-white'
                      : 'border-slate-800 bg-slate-950 text-slate-300'
                  }`}
                >
                  <span>Default Shibuya Night</span>
                  {selectedMapId === null && <span className="text-sky-400 font-semibold">Active</span>}
                </button>

                {customMaps.map((m) => (
                  <div
                    key={m.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                      mapDraft.id === m.id ? 'border-sky-500/70 bg-slate-900' : 'border-slate-800 bg-slate-950/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setMapDraft(JSON.parse(JSON.stringify(m)))}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="font-semibold text-white truncate">{m.name}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {m.propStyle} · {m.weather} · {m.props.length} props
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEquipMap(m.id)}
                      className="rounded bg-slate-800 px-2 py-1 text-[10px] font-bold text-sky-300 hover:bg-slate-700 cursor-pointer"
                    >
                      {selectedMapId === m.id ? 'Active' : 'Use'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMap(m.id)}
                      className="rounded p-1 text-slate-500 hover:bg-rose-950/60 hover:text-rose-400 cursor-pointer"
                      aria-label={`Delete map ${m.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                <div className="border-t border-slate-800/80 pt-3">
                  <div className="mb-2 text-xs font-medium text-slate-400">Map Presets</div>
                  <div className="flex flex-col gap-1.5">
                    {getPresetMaps().map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setMapDraft({
                            ...preset,
                            id: `map-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                          });
                          flashNotice(`Loaded ${preset.name} preset`);
                        }}
                        className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-200 hover:border-slate-600 cursor-pointer"
                      >
                        <span className="font-semibold">{preset.name}</span>
                        <span className="text-[10px] text-slate-400">{preset.weather}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Map Builder */}
              <div className="flex flex-col gap-4 lg:col-span-8">
                {/* Live Map Preview */}
                <div className="relative aspect-[16/7] w-full overflow-hidden rounded-xl border border-slate-800">
                  <div
                    className="absolute inset-x-0 top-0 h-[82%]"
                    style={{
                      background: `linear-gradient(to bottom, ${mapDraft.skyTop}, ${mapDraft.skyBottom})`,
                    }}
                  >
                    <div
                      className="absolute inset-0"
                      style={{
                        background: `radial-gradient(circle at 50% 72%, ${mapDraft.horizonGlow}66, transparent 60%)`,
                      }}
                    />
                    {/* Render placed props preview */}
                    {mapDraft.props.map((p) => (
                      <div
                        key={p.id}
                        className="absolute bottom-0 -translate-x-1/2"
                        style={{
                          left: `${(p.x / 1280) * 100}%`,
                          width: `${Math.max(12, (p.w / 1280) * 100 * 1.4)}%`,
                          height: `${Math.min(92, (p.h / 420) * 100)}%`,
                          backgroundColor: mapDraft.propColor,
                          borderTop: `3px solid ${mapDraft.trimColor}`,
                        }}
                        title={`${p.shape} @ ${p.x}`}
                      />
                    ))}
                  </div>
                  <div
                    className="absolute inset-x-0 bottom-0 h-[18%]"
                    style={{
                      background: `linear-gradient(to bottom, ${mapDraft.floorTop}, ${mapDraft.floorBottom})`,
                      borderTop: `3px solid ${mapDraft.trimColor}`,
                    }}
                  />
                  <div className="absolute left-3 top-2.5 text-xs font-semibold text-white drop-shadow">
                    {mapDraft.name || 'Custom Arena'} · {mapDraft.propStyle} · {mapDraft.weather}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="flex flex-col gap-1 text-xs text-slate-400">
                    Map Name
                    <input
                      type="text"
                      value={mapDraft.name}
                      onChange={(e) => setMapDraft({ ...mapDraft, name: e.target.value })}
                      className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5 text-sm text-white outline-none focus:border-sky-400"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-slate-400">
                    Scenery Theme
                    <select
                      value={mapDraft.propStyle}
                      onChange={(e) =>
                        setMapDraft({ ...mapDraft, propStyle: e.target.value as CustomMapDef['propStyle'] })
                      }
                      className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-sm text-white outline-none focus:border-sky-400"
                    >
                      {MAP_PROP_STYLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-slate-400">
                    Weather
                    <select
                      value={mapDraft.weather}
                      onChange={(e) =>
                        setMapDraft({ ...mapDraft, weather: e.target.value as CustomMapDef['weather'] })
                      }
                      className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-sm text-white outline-none focus:border-sky-400"
                    >
                      {MAP_WEATHER_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {([
                    ['skyTop', 'Sky Top'],
                    ['skyBottom', 'Sky Low'],
                    ['horizonGlow', 'Glow'],
                    ['floorTop', 'Floor'],
                    ['trimColor', 'Trim'],
                    ['propColor', 'Props'],
                  ] as const).map(([key, label]) => (
                    <label key={key} className="flex flex-col items-center gap-1 text-[11px] text-slate-400">
                      <input
                        type="color"
                        value={mapDraft[key]}
                        onChange={(e) => setMapDraft({ ...mapDraft, [key]: e.target.value })}
                        className="h-8 w-full cursor-pointer rounded-md border border-slate-700 bg-transparent"
                      />
                      {label}
                    </label>
                  ))}
                </div>

                {/* Prop Placement */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
                      <MapPin className="h-3.5 w-3.5 text-sky-400" />
                      Placed Props ({mapDraft.props.length})
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={newPropShape}
                        onChange={(e) => setNewPropShape(e.target.value as CustomMapPropShape)}
                        className="rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-xs text-white"
                      >
                        {PROP_SHAPES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <label className="flex items-center gap-1.5 text-xs text-slate-400">
                        X:
                        <input
                          type="number"
                          min={80}
                          max={1200}
                          value={newPropX}
                          onChange={(e) => setNewPropX(Number(e.target.value) || 640)}
                          className="font-mono-tabular w-20 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-xs text-white"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={handleAddProp}
                        className="flex items-center gap-1 rounded-md bg-sky-500 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-sky-400 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {mapDraft.props.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                      >
                        <span>
                          {p.shape} · X:{p.x}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setMapDraft((prev) => ({ ...prev, props: prev.props.filter((item) => item.id !== p.id) }))
                          }
                          className="text-slate-500 hover:text-rose-400 cursor-pointer"
                          aria-label="Remove prop"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer note */}
        <div className="border-t border-slate-800/80 bg-slate-950/60 px-5 py-2.5 text-xs text-slate-400">
          Custom characters, moves, ults, super ults, domains, sure-hits, and maps save in your browser and play live in 2D Arena matches.
        </div>
      </div>
    </div>
  );
}

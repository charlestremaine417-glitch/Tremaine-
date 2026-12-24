import { useState } from 'react';
import { X, Plus, Trash2, Copy, Save, Play, MapPin, Check, Bot } from 'lucide-react';
import {
  BASE_TEMPLATE_OPTIONS,
  CustomCharacterDef,
  CustomDomainAmbient,
  CustomDomainBarrier,
  CustomDomainPattern,
  CustomDomainWorld,
  CustomMapDef,
  CustomMapProp,
  CustomMapPropShape,
  CustomMoveDef,
  CustomMoveDelivery,
  CustomMoveRecipe,
  CustomMoveShape,
  CustomMoveStatus,
  CustomMoveStep,
  CustomMoveStepAction,
  CustomSureHitForm,
  CustomSureHitRecipe,
  CustomSureHitStatus,
  CustomSureHitStep,
  CustomSureHitStepAction,
  DOMAIN_AMBIENT_OPTIONS,
  DOMAIN_BARRIER_OPTIONS,
  DOMAIN_PATTERN_OPTIONS,
  MAP_PROP_STYLE_OPTIONS,
  MAP_WEATHER_OPTIONS,
  MOVE_DELIVERY_OPTIONS,
  MOVE_SHAPE_OPTIONS,
  MOVE_STATUS_OPTIONS,
  MOVE_STEP_ACTION_OPTIONS,
  SUPER_ULT_STYLE_OPTIONS,
  SURE_HIT_FORM_OPTIONS,
  SURE_HIT_STATUS_OPTIONS,
  SURE_HIT_STEP_ACTION_OPTIONS,
  buildCustomCharacterConfig,
  defaultDomainWorld,
  defaultHandDrawnSureHit,
  defaultMoveRecipe,
  defaultSureHitRecipe,
  getPresetCharacters,
  getPresetMaps,
  makeBlankCustomMove,
  makeCustomMoveStep,
  makeCustomSureHitStep,
  makeDefaultCustomCharacter,
  makeDefaultCustomMap,
  normalizeCustomCharacter,
} from '../game/customStore';
import { CustomDomainPreviewCanvas, CustomMovePreviewCanvas } from './CustomStudioPreviews';
import { CustomSureHitPainter } from './CustomSureHitPainter';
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
  onOpenAI?: () => void;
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
  onOpenAI,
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

  const updateMoveRecipe = (
    group: 'baseMoves' | 'awakenedMoves' | 'superAwakenedMoves',
    idx: 0 | 1 | 2 | 3,
    patch: Partial<CustomMoveRecipe>
  ) => {
    setFighterDirty(true);
    setDraft((prev) => {
      const nextGroup = [...prev[group]] as [CustomMoveDef, CustomMoveDef, CustomMoveDef, CustomMoveDef];
      const current = nextGroup[idx];
      nextGroup[idx] = {
        ...current,
        recipe: { ...defaultMoveRecipe(current.recipe), ...patch, enabled: true },
      };
      return { ...prev, [group]: nextGroup };
    });
  };

  const addMoveStep = (
    group: 'baseMoves' | 'awakenedMoves' | 'superAwakenedMoves',
    idx: 0 | 1 | 2 | 3,
    action: CustomMoveStepAction
  ) => {
    setFighterDirty(true);
    setDraft((prev) => {
      const nextGroup = [...prev[group]] as [CustomMoveDef, CustomMoveDef, CustomMoveDef, CustomMoveDef];
      const current = nextGroup[idx];
      const recipe = defaultMoveRecipe(current.recipe);
      const existingSteps = recipe.steps ?? [];
      const lastDelay = existingSteps.length > 0 ? existingSteps[existingSteps.length - 1].delay : -0.25;
      const nextDelay = existingSteps.length === 0 ? 0 : Math.min(1.5, Number((lastDelay + 0.25).toFixed(2)));
      const newStep = makeCustomMoveStep(action, current.color, current.accentColor, nextDelay);
      nextGroup[idx] = {
        ...current,
        recipe: { ...recipe, enabled: true, steps: [...existingSteps, newStep] },
      };
      return { ...prev, [group]: nextGroup };
    });
  };

  const updateMoveStep = (
    group: 'baseMoves' | 'awakenedMoves' | 'superAwakenedMoves',
    idx: 0 | 1 | 2 | 3,
    stepId: string,
    patch: Partial<CustomMoveStep>
  ) => {
    setFighterDirty(true);
    setDraft((prev) => {
      const nextGroup = [...prev[group]] as [CustomMoveDef, CustomMoveDef, CustomMoveDef, CustomMoveDef];
      const current = nextGroup[idx];
      const recipe = defaultMoveRecipe(current.recipe);
      const nextSteps = (recipe.steps ?? []).map((s) => (s.id === stepId ? { ...s, ...patch } : s));
      nextGroup[idx] = {
        ...current,
        recipe: { ...recipe, enabled: true, steps: nextSteps },
      };
      return { ...prev, [group]: nextGroup };
    });
  };

  const removeMoveStep = (
    group: 'baseMoves' | 'awakenedMoves' | 'superAwakenedMoves',
    idx: 0 | 1 | 2 | 3,
    stepId: string
  ) => {
    setFighterDirty(true);
    setDraft((prev) => {
      const nextGroup = [...prev[group]] as [CustomMoveDef, CustomMoveDef, CustomMoveDef, CustomMoveDef];
      const current = nextGroup[idx];
      const recipe = defaultMoveRecipe(current.recipe);
      const nextSteps = (recipe.steps ?? []).filter((s) => s.id !== stepId);
      nextGroup[idx] = {
        ...current,
        recipe: { ...recipe, enabled: true, steps: nextSteps },
      };
      return { ...prev, [group]: nextGroup };
    });
  };

  const moveStepOrder = (
    group: 'baseMoves' | 'awakenedMoves' | 'superAwakenedMoves',
    idx: 0 | 1 | 2 | 3,
    stepIndex: number,
    delta: -1 | 1
  ) => {
    setFighterDirty(true);
    setDraft((prev) => {
      const nextGroup = [...prev[group]] as [CustomMoveDef, CustomMoveDef, CustomMoveDef, CustomMoveDef];
      const current = nextGroup[idx];
      const recipe = defaultMoveRecipe(current.recipe);
      const steps = [...(recipe.steps ?? [])];
      const target = stepIndex + delta;
      if (target < 0 || target >= steps.length) return prev;
      const tmp = steps[stepIndex];
      steps[stepIndex] = steps[target];
      steps[target] = tmp;
      nextGroup[idx] = {
        ...current,
        recipe: { ...recipe, enabled: true, steps },
      };
      return { ...prev, [group]: nextGroup };
    });
  };

  const getDomainWorld = (d: CustomCharacterDef): CustomDomainWorld =>
    d.domain.world ?? defaultDomainWorld(d.domain.color);

  const getDomainSureHit = (d: CustomCharacterDef): CustomSureHitRecipe =>
    d.domain.sureHit ?? defaultSureHitRecipe(d.domain.color);

  const updateDomainWorld = (patch: Partial<CustomDomainWorld>) => {
    setFighterDirty(true);
    setDraft((prev) => ({
      ...prev,
      domain: {
        ...prev.domain,
        world: { ...getDomainWorld(prev), ...patch },
      },
    }));
  };

  const updateDomainSureHit = (patch: Partial<CustomSureHitRecipe>) => {
    setFighterDirty(true);
    setDraft((prev) => ({
      ...prev,
      domain: {
        ...prev.domain,
        sureHit: { ...getDomainSureHit(prev), ...patch },
      },
    }));
  };

  const toggleSureHitStatus = (status: CustomSureHitStatus) => {
    setFighterDirty(true);
    setDraft((prev) => {
      const sh = getDomainSureHit(prev);
      const exists = sh.statuses.includes(status);
      const nextStatuses = exists
        ? sh.statuses.filter((s) => s !== status)
        : [...sh.statuses, status];
      return {
        ...prev,
        domain: {
          ...prev.domain,
          sureHit: { ...sh, statuses: nextStatuses },
        },
      };
    });
  };

  const addSureHitStep = (action: CustomSureHitStepAction) => {
    setFighterDirty(true);
    setDraft((prev) => {
      const sh = getDomainSureHit(prev);
      const existing = Array.isArray(sh.steps) ? sh.steps : [];
      const nextDelay =
        existing.length === 0
          ? 0
          : Math.min(1.6, Number((existing[existing.length - 1].delay + 0.22).toFixed(2)));
      const newStep = makeCustomSureHitStep(action, sh.color, sh.accentColor, nextDelay);
      return {
        ...prev,
        domain: {
          ...prev.domain,
          sureHit: { ...sh, steps: [...existing, newStep] },
        },
      };
    });
  };

  const updateSureHitStep = (stepId: string, patch: Partial<CustomSureHitStep>) => {
    setFighterDirty(true);
    setDraft((prev) => {
      const sh = getDomainSureHit(prev);
      const steps = (Array.isArray(sh.steps) ? sh.steps : []).map((st) =>
        st.id === stepId ? { ...st, ...patch } : st
      );
      return {
        ...prev,
        domain: {
          ...prev.domain,
          sureHit: { ...sh, steps },
        },
      };
    });
  };

  const duplicateSureHitStep = (stepId: string) => {
    setFighterDirty(true);
    setDraft((prev) => {
      const sh = getDomainSureHit(prev);
      const existing = Array.isArray(sh.steps) ? sh.steps : [];
      const idx = existing.findIndex((s) => s.id === stepId);
      if (idx === -1) return prev;
      const orig = existing[idx];
      const copy: CustomSureHitStep = {
        ...orig,
        id: `shstep-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        delay: Math.min(1.6, Number((orig.delay + 0.18).toFixed(2))),
      };
      const next = [...existing.slice(0, idx + 1), copy, ...existing.slice(idx + 1)];
      return {
        ...prev,
        domain: {
          ...prev.domain,
          sureHit: { ...sh, steps: next },
        },
      };
    });
  };

  const moveSureHitStep = (stepId: string, dir: -1 | 1) => {
    setFighterDirty(true);
    setDraft((prev) => {
      const sh = getDomainSureHit(prev);
      const existing = [...(Array.isArray(sh.steps) ? sh.steps : [])];
      const idx = existing.findIndex((s) => s.id === stepId);
      const target = idx + dir;
      if (idx === -1 || target < 0 || target >= existing.length) return prev;
      [existing[idx], existing[target]] = [existing[target], existing[idx]];
      return {
        ...prev,
        domain: {
          ...prev.domain,
          sureHit: { ...sh, steps: existing },
        },
      };
    });
  };

  const deleteSureHitStep = (stepId: string) => {
    setFighterDirty(true);
    setDraft((prev) => {
      const sh = getDomainSureHit(prev);
      const existing = (Array.isArray(sh.steps) ? sh.steps : []).filter((s) => s.id !== stepId);
      return {
        ...prev,
        domain: {
          ...prev.domain,
          sureHit: { ...sh, steps: existing },
        },
      };
    });
  };

  const clearSureHitSteps = () => {
    setFighterDirty(true);
    setDraft((prev) => {
      const sh = getDomainSureHit(prev);
      return {
        ...prev,
        domain: {
          ...prev.domain,
          sureHit: { ...sh, steps: [] },
        },
      };
    });
  };

  const handleSaveFighter = (equipP1 = false): CustomCharacterDef => {
    const clean: CustomCharacterDef = normalizeCustomCharacter({
      ...draft,
      name: draft.name.trim() || 'Custom Sorcerer',
      updatedAt: Date.now(),
    });
    onSaveFighter(clean, equipP1);
    setDraft(clean);
    flashNotice(equipP1 ? `Saved & equipped ${clean.name} (custom moves active)` : `Saved ${clean.name}`);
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
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      {draft[group].map((move, i) => {
        const idx = i as 0 | 1 | 2 | 3;
        const recipe = move.recipe ?? defaultMoveRecipe({ steps: [] });
        const steps = recipe.steps ?? [];
        const totalDmg = steps.reduce(
          (acc, s) => acc + (s.action === 'heal-self' ? 0 : Math.max(0, s.damage) * Math.max(1, s.count)),
          0
        );
        return (
          <div key={`${group}-${idx}`} className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/90 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">
                  {label} · Key {idx + 1}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    steps.length > 0 ? 'bg-sky-500/20 text-sky-300' : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {steps.length > 0 ? `${steps.length} step${steps.length === 1 ? '' : 's'} · ${totalDmg} dmg` : 'EMPTY'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <label className="flex items-center gap-1">
                  Main
                  <input
                    type="color"
                    value={move.color}
                    onChange={(e) => updateMove(group, idx, { color: e.target.value })}
                    className="h-6 w-8 cursor-pointer rounded border border-slate-700 bg-transparent"
                    aria-label={`Primary color for ${label} move ${idx + 1}`}
                  />
                </label>
                <label className="flex items-center gap-1">
                  Glow
                  <input
                    type="color"
                    value={move.accentColor}
                    onChange={(e) => updateMove(group, idx, { accentColor: e.target.value })}
                    className="h-6 w-8 cursor-pointer rounded border border-slate-700 bg-transparent"
                    aria-label={`Accent color for ${label} move ${idx + 1}`}
                  />
                </label>
              </div>
            </div>

            <CustomMovePreviewCanvas move={move} />

            {/* Move name, callout, cooldown, range */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={move.name}
                onChange={(e) => updateMove(group, idx, { name: e.target.value })}
                placeholder={`Name your Key ${idx + 1} move...`}
                className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white outline-none focus:border-sky-400"
              />
              <input
                type="text"
                value={recipe.callout}
                onChange={(e) => updateMoveRecipe(group, idx, { callout: e.target.value })}
                placeholder="Battle shout (optional)"
                className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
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
                  max={960}
                  value={move.range}
                  onChange={(e) => updateMove(group, idx, { range: Number(e.target.value) || 240 })}
                  className="font-mono-tabular rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-white outline-none focus:border-sky-400"
                />
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 pt-4 text-[11px] text-slate-300">
                <input
                  type="checkbox"
                  checked={move.guardBreak}
                  onChange={(e) => updateMove(group, idx, { guardBreak: e.target.checked })}
                  className="accent-sky-400"
                />
                Guard break
              </label>
              <label className="flex cursor-pointer items-center gap-1.5 pt-4 text-[11px] text-slate-300">
                <input
                  type="checkbox"
                  checked={move.unblockable}
                  onChange={(e) => updateMove(group, idx, { unblockable: e.target.checked })}
                  className="accent-rose-400"
                />
                Unblockable
              </label>
            </div>

            {/* FROM-SCRATCH STEP TIMELINE */}
            <div className="flex flex-col gap-2 rounded-lg border border-sky-500/25 bg-slate-900/60 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  Step Timeline (Fires In Exact Order)
                </span>
                {steps.length > 0 && (
                  <button
                    type="button"
                    onClick={() => updateMoveRecipe(group, idx, { steps: [] })}
                    className="text-[10px] font-semibold text-rose-300 hover:text-rose-200 cursor-pointer"
                  >
                    Clear All Steps
                  </button>
                )}
              </div>

              {steps.length === 0 ? (
                <div className="rounded-lg border border-dashed border-amber-400/40 bg-amber-500/10 px-3 py-3 text-center text-xs text-amber-200">
                  Empty move — click <strong>+ Add Step</strong> below to build your own move from scratch!
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {steps.map((step, sIdx) => (
                    <div
                      key={step.id}
                      className="flex flex-col gap-2 rounded-lg border border-slate-700/80 bg-slate-950/90 p-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                            Step {sIdx + 1} · {step.delay.toFixed(2)}s
                          </span>
                          <select
                            value={step.action}
                            onChange={(e) =>
                              updateMoveStep(group, idx, step.id, {
                                action: e.target.value as CustomMoveStepAction,
                              })
                            }
                            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white outline-none focus:border-sky-400"
                          >
                            {MOVE_STEP_ACTION_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex items-center gap-1">
                          <input
                            type="color"
                            value={step.color}
                            onChange={(e) => updateMoveStep(group, idx, step.id, { color: e.target.value })}
                            className="h-5 w-6 cursor-pointer rounded border border-slate-700 bg-transparent"
                            title="Step main color"
                          />
                          <input
                            type="color"
                            value={step.accentColor}
                            onChange={(e) => updateMoveStep(group, idx, step.id, { accentColor: e.target.value })}
                            className="h-5 w-6 cursor-pointer rounded border border-slate-700 bg-transparent"
                            title="Step glow color"
                          />
                          <button
                            type="button"
                            disabled={sIdx === 0}
                            onClick={() => moveStepOrder(group, idx, sIdx, -1)}
                            className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300 disabled:opacity-30 cursor-pointer"
                            title="Move earlier"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={sIdx === steps.length - 1}
                            onClick={() => moveStepOrder(group, idx, sIdx, 1)}
                            className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300 disabled:opacity-30 cursor-pointer"
                            title="Move later"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            onClick={() => removeMoveStep(group, idx, step.id)}
                            className="rounded bg-rose-500/20 p-1 text-rose-300 hover:bg-rose-500/35 cursor-pointer"
                            title="Delete step"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-300 sm:grid-cols-4">
                        <label className="flex flex-col gap-0.5">
                          <span className="flex justify-between">
                            <span>Delay</span>
                            <span className="font-mono-tabular text-sky-300">{step.delay.toFixed(2)}s</span>
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={1.5}
                            step={0.05}
                            value={step.delay}
                            onChange={(e) =>
                              updateMoveStep(group, idx, step.id, { delay: Number(e.target.value) })
                            }
                            className="accent-sky-400"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="flex justify-between">
                            <span>{step.action === 'heal-self' ? 'Heal HP' : 'Damage'}</span>
                            <span className="font-mono-tabular text-sky-300">{step.damage}</span>
                          </span>
                          <input
                            type="range"
                            min={0}
                            max={120}
                            value={step.damage}
                            onChange={(e) =>
                              updateMoveStep(group, idx, step.id, { damage: Number(e.target.value) })
                            }
                            className="accent-sky-400"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="flex justify-between">
                            <span>Size</span>
                            <span className="font-mono-tabular text-sky-300">{step.size}</span>
                          </span>
                          <input
                            type="range"
                            min={18}
                            max={150}
                            value={step.size}
                            onChange={(e) =>
                              updateMoveStep(group, idx, step.id, { size: Number(e.target.value) })
                            }
                            className="accent-sky-400"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="flex justify-between">
                            <span>Count</span>
                            <span className="font-mono-tabular text-sky-300">{step.count}x</span>
                          </span>
                          <input
                            type="range"
                            min={1}
                            max={6}
                            value={step.count}
                            onChange={(e) =>
                              updateMoveStep(group, idx, step.id, { count: Number(e.target.value) })
                            }
                            className="accent-sky-400"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-300">
                        <select
                          value={step.status}
                          onChange={(e) =>
                            updateMoveStep(group, idx, step.id, {
                              status: e.target.value as CustomMoveStatus,
                            })
                          }
                          className="rounded border border-slate-800 bg-slate-900 px-2 py-1 text-[10px] text-slate-100 outline-none"
                        >
                          {MOVE_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              Effect: {opt.label}
                            </option>
                          ))}
                        </select>
                        {step.action === 'projectile' && (
                          <label className="flex cursor-pointer items-center gap-1">
                            <input
                              type="checkbox"
                              checked={step.homing}
                              onChange={(e) =>
                                updateMoveStep(group, idx, step.id, { homing: e.target.checked })
                              }
                              className="accent-cyan-400"
                            />
                            Homing
                          </label>
                        )}
                        <label className="flex items-center gap-1">
                          KB X
                          <input
                            type="number"
                            min={-450}
                            max={750}
                            step={25}
                            value={step.knockbackX}
                            onChange={(e) =>
                              updateMoveStep(group, idx, step.id, { knockbackX: Number(e.target.value) || 0 })
                            }
                            className="w-14 rounded border border-slate-800 bg-slate-900 px-1 py-0.5 text-center font-mono-tabular text-white"
                          />
                        </label>
                        <label className="flex items-center gap-1">
                          KB Y
                          <input
                            type="number"
                            min={-650}
                            max={500}
                            step={25}
                            value={step.knockbackY}
                            onChange={(e) =>
                              updateMoveStep(group, idx, step.id, { knockbackY: Number(e.target.value) || 0 })
                            }
                            className="w-14 rounded border border-slate-800 bg-slate-900 px-1 py-0.5 text-center font-mono-tabular text-white"
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Quick + Add Step Block Palette */}
              <div className="flex flex-col gap-1.5 pt-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  + Add Step Block:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {MOVE_STEP_ACTION_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => addMoveStep(group, idx, opt.value)}
                      title={opt.desc}
                      className="rounded-md border border-slate-700 bg-slate-800/90 px-2 py-1 text-[10px] font-semibold text-slate-100 transition hover:border-sky-400 hover:bg-sky-500/20 hover:text-white cursor-pointer"
                    >
                      + {opt.shortLabel}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {steps.length === 0 && (
              <details className="rounded-lg border border-slate-800/70 bg-slate-900/40 px-2.5 py-2 text-[11px] text-slate-400">
                <summary className="cursor-pointer font-semibold text-slate-300">
                  Optional: Simple 1-part settings
                </summary>
                <div className="mt-2 flex flex-col gap-2">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={recipe.delivery}
                      onChange={(e) =>
                        updateMoveRecipe(group, idx, { delivery: e.target.value as CustomMoveDelivery, steps: undefined })
                      }
                      className="rounded border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-100"
                    >
                      {MOVE_DELIVERY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={recipe.shape}
                      onChange={(e) =>
                        updateMoveRecipe(group, idx, { shape: e.target.value as CustomMoveShape, steps: undefined })
                      }
                      className="rounded border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-100"
                    >
                      {MOVE_SHAPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </details>
            )}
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
            {onOpenAI && (
              <button
                type="button"
                onClick={onOpenAI}
                className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-violet-500 to-fuchsia-500 px-3 py-1.5 text-xs font-bold text-white hover:brightness-110 cursor-pointer"
              >
                <Bot className="h-3.5 w-3.5" />
                Ask AI to Build Domain / Moveset
              </button>
            )}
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
                  <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-3">
                    Special Behavior (R Key)
                    <select
                      value={draft.specialKind ?? 'blink-ambush'}
                      onChange={(e) =>
                        updateDraft({
                          ...draft,
                          specialKind: e.target.value as CustomCharacterDef['specialKind'],
                        })
                      }
                      className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-sm text-white outline-none focus:border-sky-400"
                    >
                      <option value="blink-ambush">Blink Ambush</option>
                      <option value="energy-blast">Homing Blast</option>
                      <option value="heal-burst">Heal Burst</option>
                      <option value="speed-surge">Speed Surge</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-3">
                    Special Description
                    <input
                      type="text"
                      value={draft.specialSummary}
                      onChange={(e) => updateDraft({ ...draft, specialSummary: e.target.value })}
                      className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-white outline-none focus:border-sky-400"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {tab === 'moves' && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-400">
                  Build all 4 base moves completely from scratch — custom name, delivery, shape, hits, homing, knockback, and effects.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    updateDraft((prev) => ({
                      ...prev,
                      baseMoves: [
                        makeBlankCustomMove(1),
                        makeBlankCustomMove(2),
                        makeBlankCustomMove(3),
                        makeBlankCustomMove(4),
                      ],
                    }));
                    flashNotice('Cleared all 4 moves to blank custom templates!');
                  }}
                  className="rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                >
                  Start All 4 Moves From Blank
                </button>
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

          {tab === 'domain' && (() => {
            const world = getDomainWorld(draft);
            const sureHit = getDomainSureHit(draft);
            const handDrawn = sureHit.handDrawn ?? defaultHandDrawnSureHit();
            const drawnStrokeCount = (handDrawn.frames ?? []).reduce(
              (sum, f) => sum + f.length,
              0
            );
            const drawnFrameCount = (handDrawn.frames ?? []).filter((f) => f.length > 0).length;
            return (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="flex flex-col gap-4 lg:col-span-7">
                  <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3">
                    <div>
                      <div className="text-sm font-semibold text-white">Enable Custom Domain Expansion</div>
                      <div className="text-xs text-slate-400">
                        Design your own domain sky, pattern, barrier, caster buffs, and sure-hit attack from scratch.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={draft.domain.enabled}
                      onChange={(e) =>
                        updateDraft({ ...draft, domain: { ...draft.domain, enabled: e.target.checked } })
                      }
                      className="h-5 w-5 cursor-pointer accent-sky-400"
                    />
                  </div>

                  {/* Domain World Builder */}
                  <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                    <div className="text-xs font-semibold text-white">Domain World & Visuals</div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="flex flex-col gap-1 text-xs text-slate-400">
                        Domain Name
                        <input
                          type="text"
                          value={draft.domain.name}
                          onChange={(e) =>
                            updateDraft({ ...draft, domain: { ...draft.domain, name: e.target.value } })
                          }
                          className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-white outline-none focus:border-sky-400"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs text-slate-400">
                        Barrier Style
                        <select
                          value={world.barrierStyle}
                          onChange={(e) => {
                            const barrierStyle = e.target.value as CustomDomainBarrier;
                            updateDomainWorld({ barrierStyle });
                            updateDraft((prev) => ({
                              ...prev,
                              domain: { ...prev.domain, hasBarrier: barrierStyle !== 'open-domain' },
                            }));
                          }}
                          className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-sky-400"
                        >
                          {DOMAIN_BARRIER_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-5 gap-2">
                      {([
                        ['skyTop', 'Sky Top'],
                        ['skyBottom', 'Sky Low'],
                        ['horizonGlow', 'Horizon'],
                        ['floorColor', 'Floor'],
                        ['accentColor', 'Accent'],
                      ] as const).map(([key, label]) => (
                        <label key={key} className="flex flex-col items-center gap-1 text-[11px] text-slate-400">
                          <input
                            type="color"
                            value={world[key]}
                            onChange={(e) => {
                              updateDomainWorld({ [key]: e.target.value });
                              if (key === 'accentColor') {
                                updateDraft((prev) => ({
                                  ...prev,
                                  domain: { ...prev.domain, color: e.target.value },
                                }));
                              }
                            }}
                            className="h-8 w-full cursor-pointer rounded-md border border-slate-700 bg-transparent"
                          />
                          {label}
                        </label>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="flex flex-col gap-1 text-xs text-slate-400">
                        Sky Geometry Pattern
                        <select
                          value={world.pattern}
                          onChange={(e) =>
                            updateDomainWorld({ pattern: e.target.value as CustomDomainPattern })
                          }
                          className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-sky-400"
                        >
                          {DOMAIN_PATTERN_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-1 text-xs text-slate-400">
                        Ambient Effect
                        <select
                          value={world.ambient}
                          onChange={(e) =>
                            updateDomainWorld({ ambient: e.target.value as CustomDomainAmbient })
                          }
                          className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-sky-400"
                        >
                          {DOMAIN_AMBIENT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-3 gap-3 text-[11px] text-slate-300">
                      <label className="flex flex-col gap-1">
                        <span className="flex justify-between">
                          <span>Speed Buff</span>
                          <span className="font-mono-tabular text-sky-300">{world.speedBuff.toFixed(2)}x</span>
                        </span>
                        <input
                          type="range"
                          min={1}
                          max={1.6}
                          step={0.05}
                          value={world.speedBuff}
                          onChange={(e) => updateDomainWorld({ speedBuff: Number(e.target.value) })}
                          className="accent-sky-400"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="flex justify-between">
                          <span>DMG Buff</span>
                          <span className="font-mono-tabular text-sky-300">{world.damageBuff.toFixed(2)}x</span>
                        </span>
                        <input
                          type="range"
                          min={1}
                          max={1.8}
                          step={0.05}
                          value={world.damageBuff}
                          onChange={(e) => updateDomainWorld({ damageBuff: Number(e.target.value) })}
                          className="accent-sky-400"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="flex justify-between">
                          <span>Cooldown Rate</span>
                          <span className="font-mono-tabular text-sky-300">{world.cooldownBuff.toFixed(2)}x</span>
                        </span>
                        <input
                          type="range"
                          min={1}
                          max={2.0}
                          step={0.05}
                          value={world.cooldownBuff}
                          onChange={(e) => updateDomainWorld({ cooldownBuff: Number(e.target.value) })}
                          className="accent-sky-400"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Primary Hand-Drawn Sure-Hit Studio (Build Your Own From Scratch) */}
                  <CustomSureHitPainter
                    value={handDrawn}
                    defaultColor={sureHit.color}
                    defaultAccent={sureHit.accentColor}
                    onChange={(nextHd) => {
                      updateDraft((prev) => {
                        const prevSh = getDomainSureHit(prev);
                        return {
                          ...prev,
                          domain: {
                            ...prev.domain,
                            sureHitInterval: nextHd.interval,
                            sureHitDamage: nextHd.damage,
                            sureHitCallout: nextHd.callout || prev.domain.sureHitCallout,
                            sureHit: {
                              ...prevSh,
                              handDrawn: nextHd,
                              callout: nextHd.callout || prevSh.callout,
                            },
                          },
                        };
                      });
                    }}
                  />

                  {/* Optional Legacy Pre-Made Attack Form / Step Presets (only used if canvas is blank) */}
                  <details className="rounded-xl border border-slate-800 bg-slate-950/50">
                    <summary className="cursor-pointer select-none px-4 py-2.5 text-xs font-medium text-slate-400 hover:text-slate-200">
                      Optional: Fallback Attack Form / Step Presets (only used if your canvas is blank)
                    </summary>
                    <div className="flex flex-col gap-3 border-t border-slate-800/80 p-4">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-semibold text-white">Legacy Sure-Hit Options</div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400">
                        <label className="flex items-center gap-1">
                          Main
                          <input
                            type="color"
                            value={sureHit.color}
                            onChange={(e) => updateDomainSureHit({ color: e.target.value })}
                            className="h-6 w-8 cursor-pointer rounded border border-slate-700 bg-transparent"
                          />
                        </label>
                        <label className="flex items-center gap-1">
                          Glow
                          <input
                            type="color"
                            value={sureHit.accentColor}
                            onChange={(e) => updateDomainSureHit({ accentColor: e.target.value })}
                            className="h-6 w-8 cursor-pointer rounded border border-slate-700 bg-transparent"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="flex flex-col gap-1 text-xs text-slate-400">
                        Attack Form
                        <select
                          value={sureHit.form}
                          onChange={(e) =>
                            updateDomainSureHit({ form: e.target.value as CustomSureHitForm })
                          }
                          className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white outline-none focus:border-sky-400"
                        >
                          {SURE_HIT_FORM_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-1 text-xs text-slate-400">
                        Callout Text
                        <input
                          type="text"
                          value={sureHit.callout}
                          onChange={(e) => {
                            updateDomainSureHit({ callout: e.target.value });
                            updateDraft((prev) => ({
                              ...prev,
                              domain: { ...prev.domain, sureHitCallout: e.target.value },
                            }));
                          }}
                          className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-white outline-none focus:border-sky-400"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-[11px] text-slate-300">
                      <label className="flex flex-col gap-1">
                        <span>DMG / Tick</span>
                        <input
                          type="number"
                          min={1}
                          max={35}
                          value={draft.domain.sureHitDamage}
                          onChange={(e) =>
                            updateDraft({
                              ...draft,
                              domain: { ...draft.domain, sureHitDamage: Number(e.target.value) || 5 },
                            })
                          }
                          className="font-mono-tabular rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-xs text-white outline-none focus:border-sky-400"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="flex justify-between">
                          <span>Interval</span>
                          <span className="font-mono-tabular text-sky-300">
                            {draft.domain.sureHitInterval.toFixed(2)}s
                          </span>
                        </span>
                        <input
                          type="range"
                          min={0.35}
                          max={2.0}
                          step={0.05}
                          value={draft.domain.sureHitInterval}
                          onChange={(e) =>
                            updateDraft({
                              ...draft,
                              domain: { ...draft.domain, sureHitInterval: Number(e.target.value) },
                            })
                          }
                          className="mt-1 accent-sky-400"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="flex justify-between">
                          <span>Hits/Tick</span>
                          <span className="font-mono-tabular text-sky-300">{sureHit.hitsPerTick}x</span>
                        </span>
                        <input
                          type="range"
                          min={1}
                          max={5}
                          value={sureHit.hitsPerTick}
                          onChange={(e) =>
                            updateDomainSureHit({ hitsPerTick: Number(e.target.value) })
                          }
                          className="mt-1 accent-sky-400"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="flex justify-between">
                          <span>Size</span>
                          <span className="font-mono-tabular text-sky-300">{sureHit.size}</span>
                        </span>
                        <input
                          type="range"
                          min={30}
                          max={150}
                          value={sureHit.size}
                          onChange={(e) => updateDomainSureHit({ size: Number(e.target.value) })}
                          className="mt-1 accent-sky-400"
                        />
                      </label>
                    </div>

                    {/* Make Your Own Sure-Hit From Scratch */}
                    <div className="rounded-xl border border-sky-500/35 bg-slate-900/65 p-3.5 flex flex-col gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-white">
                            Make Your Own Sure-Hit From Scratch
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Chain custom strikes, delays, colors, damage, and effects that trigger automatically every domain tick.
                          </div>
                        </div>
                        {(sureHit.steps?.length ?? 0) > 0 && (
                          <button
                            type="button"
                            onClick={clearSureHitSteps}
                            className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                          >
                            Clear Steps ({sureHit.steps?.length})
                          </button>
                        )}
                      </div>

                      <label className="flex flex-col gap-1 text-xs text-slate-400">
                        Your Sure-Hit Name
                        <input
                          type="text"
                          placeholder="e.g. Celestial Judgment Barrage"
                          value={sureHit.customName ?? ''}
                          onChange={(e) => updateDomainSureHit({ customName: e.target.value })}
                          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white outline-none focus:border-sky-400"
                        />
                      </label>

                      {/* Add Step Buttons */}
                      <div className="flex flex-col gap-1.5">
                        <div className="text-[11px] font-semibold text-sky-300">
                          + Add Strike Step to Your Sure-Hit:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {SURE_HIT_STEP_ACTION_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => addSureHitStep(opt.value)}
                              title={opt.desc}
                              className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-400 hover:bg-sky-500/15 hover:text-white transition-colors cursor-pointer"
                            >
                              + {opt.shortLabel}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Ordered Timeline */}
                      {(sureHit.steps?.length ?? 0) === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-700 bg-slate-950/60 p-3 text-center text-[11px] text-slate-400">
                          No custom sure-hit steps yet. Click any <span className="text-sky-300 font-semibold">+ Strike</span> button above to build your own from scratch! (Currently falls back to the basic Attack Form above.)
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2 max-h-[340px] overflow-y-auto pr-1">
                          {(sureHit.steps ?? []).map((step, idx, arr) => {
                            const actionMeta = SURE_HIT_STEP_ACTION_OPTIONS.find(
                              (a) => a.value === step.action
                            );
                            return (
                              <div
                                key={step.id}
                                className="rounded-lg border border-slate-700/90 bg-slate-950/90 p-2.5 flex flex-col gap-2"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span
                                      className="inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-black text-slate-950"
                                      style={{ background: step.color }}
                                    >
                                      {idx + 1}
                                    </span>
                                    <select
                                      value={step.action}
                                      onChange={(e) =>
                                        updateSureHitStep(step.id, {
                                          action: e.target.value as CustomSureHitStepAction,
                                        })
                                      }
                                      className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-semibold text-white outline-none focus:border-sky-400"
                                    >
                                      {SURE_HIT_STEP_ACTION_OPTIONS.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                          {opt.label}
                                        </option>
                                      ))}
                                    </select>
                                    <span className="text-[10px] text-slate-500 hidden sm:inline">
                                      {actionMeta?.desc}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => moveSureHitStep(step.id, -1)}
                                      disabled={idx === 0}
                                      className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-300 disabled:opacity-35 hover:border-sky-400 cursor-pointer"
                                      title="Move up"
                                    >
                                      ▲
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => moveSureHitStep(step.id, 1)}
                                      disabled={idx === arr.length - 1}
                                      className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-300 disabled:opacity-35 hover:border-sky-400 cursor-pointer"
                                      title="Move down"
                                    >
                                      ▼
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => duplicateSureHitStep(step.id)}
                                      className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-sky-300 hover:border-sky-400 cursor-pointer"
                                      title="Duplicate step"
                                    >
                                      <Copy className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => deleteSureHitStep(step.id)}
                                      className="rounded border border-rose-500/40 px-1.5 py-0.5 text-[10px] text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                                      title="Delete step"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-6 text-[10px] text-slate-300">
                                  <label className="flex flex-col gap-0.5">
                                    <span>Delay ({step.delay.toFixed(2)}s)</span>
                                    <input
                                      type="range"
                                      min={0}
                                      max={1.6}
                                      step={0.05}
                                      value={step.delay}
                                      onChange={(e) =>
                                        updateSureHitStep(step.id, { delay: Number(e.target.value) })
                                      }
                                      className="accent-sky-400"
                                    />
                                  </label>
                                  <label className="flex flex-col gap-0.5">
                                    <span>Damage</span>
                                    <input
                                      type="number"
                                      min={0}
                                      max={35}
                                      value={step.damage}
                                      onChange={(e) =>
                                        updateSureHitStep(step.id, {
                                          damage: Math.max(0, Math.min(35, Number(e.target.value) || 0)),
                                        })
                                      }
                                      className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[11px] text-white outline-none focus:border-sky-400"
                                    />
                                  </label>
                                  <label className="flex flex-col gap-0.5">
                                    <span>Hits ({step.hits}x)</span>
                                    <input
                                      type="range"
                                      min={1}
                                      max={5}
                                      value={step.hits}
                                      onChange={(e) =>
                                        updateSureHitStep(step.id, { hits: Number(e.target.value) })
                                      }
                                      className="accent-sky-400"
                                    />
                                  </label>
                                  <label className="flex flex-col gap-0.5">
                                    <span>Size ({step.size})</span>
                                    <input
                                      type="range"
                                      min={32}
                                      max={160}
                                      value={step.size}
                                      onChange={(e) =>
                                        updateSureHitStep(step.id, { size: Number(e.target.value) })
                                      }
                                      className="accent-sky-400"
                                    />
                                  </label>
                                  <label className="flex flex-col gap-0.5">
                                    <span>Hit Effect</span>
                                    <select
                                      value={step.status}
                                      onChange={(e) =>
                                        updateSureHitStep(step.id, {
                                          status: e.target.value as CustomSureHitStatus | 'none',
                                        })
                                      }
                                      className="rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-[10px] text-white outline-none focus:border-sky-400"
                                    >
                                      <option value="none">None</option>
                                      {SURE_HIT_STATUS_OPTIONS.map((st) => (
                                        <option key={st.value} value={st.value}>
                                          {st.label}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                  <div className="flex items-end gap-1.5">
                                    <label className="flex flex-col gap-0.5 flex-1">
                                      <span>Main</span>
                                      <input
                                        type="color"
                                        value={step.color}
                                        onChange={(e) =>
                                          updateSureHitStep(step.id, { color: e.target.value })
                                        }
                                        className="h-5 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                                      />
                                    </label>
                                    <label className="flex flex-col gap-0.5 flex-1">
                                      <span>Glow</span>
                                      <input
                                        type="color"
                                        value={step.accentColor}
                                        onChange={(e) =>
                                          updateSureHitStep(step.id, { accentColor: e.target.value })
                                        }
                                        className="h-5 w-full cursor-pointer rounded border border-slate-700 bg-transparent"
                                      />
                                    </label>
                                  </div>
                                </div>

                                <input
                                  type="text"
                                  placeholder="Optional hit callout text (e.g. SHATTER!)"
                                  value={step.callout}
                                  onChange={(e) =>
                                    updateSureHitStep(step.id, { callout: e.target.value })
                                  }
                                  className="rounded border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-white outline-none focus:border-sky-400"
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="mb-1.5 text-xs text-slate-400">
                        Global Stackable Sure-Hit Effects (applied with every tick)
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {SURE_HIT_STATUS_OPTIONS.map((opt) => {
                          const active = sureHit.statuses.includes(opt.value);
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => toggleSureHitStatus(opt.value)}
                              className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                                active
                                  ? 'border-sky-400 bg-sky-500/20 text-white'
                                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    </div>
                  </details>
                </div>

                {/* Live Animated Domain Preview */}
                <div className="flex flex-col gap-3 lg:col-span-5">
                  <div className="sticky top-0 flex flex-col gap-3">
                    <div className="text-xs font-semibold text-slate-400">Live Domain Preview</div>
                    <CustomDomainPreviewCanvas
                      name={draft.domain.name}
                      world={world}
                      sureHit={sureHit}
                    />
                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs text-slate-300 space-y-1.5">
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-400">Sure-Hit</span>
                        <span className="font-semibold text-white truncate">
                          {handDrawn.teleportMode && handDrawn.teleportMode !== 'none'
                            ? `Teleport Blitz (${
                                handDrawn.teleportMode === 'alternate'
                                  ? 'Behind ↔ Front'
                                  : handDrawn.teleportMode === 'behind'
                                  ? 'Behind'
                                  : handDrawn.teleportMode === 'front'
                                  ? 'Front'
                                  : 'Random'
                              })${drawnStrokeCount > 0 ? ` + ${drawnStrokeCount} strokes` : ''}`
                            : drawnStrokeCount > 0
                            ? `${handDrawn.name?.trim() || 'Hand-Drawn Sure-Hit'} (${drawnStrokeCount} strokes · ${drawnFrameCount}f)`
                            : (sureHit.steps?.length ?? 0) > 0
                            ? `${sureHit.customName?.trim() || 'Custom Sequence'} (${sureHit.steps!.length} steps)`
                            : `${SURE_HIT_FORM_OPTIONS.find((f) => f.value === sureHit.form)?.label} · ${sureHit.hitsPerTick}x`}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Damage</span>
                        <span className="font-mono-tabular text-sky-300">
                          {drawnStrokeCount > 0 || (handDrawn.teleportMode && handDrawn.teleportMode !== 'none')
                            ? `${handDrawn.damage} DMG / ${handDrawn.interval.toFixed(2)}s${handDrawn.untilKo ? ' · ∞ UNTIL KO' : ''}`
                            : (sureHit.steps?.length ?? 0) > 0
                            ? `${sureHit.steps!.reduce((sum, s) => sum + (s.damage || 0), 0)} total / ${draft.domain.sureHitInterval.toFixed(2)}s`
                            : `${draft.domain.sureHitDamage} DMG / ${draft.domain.sureHitInterval.toFixed(2)}s`}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Effects</span>
                        <span className="text-right text-slate-200">
                          {drawnStrokeCount > 0 || (handDrawn.teleportMode && handDrawn.teleportMode !== 'none')
                            ? [
                                handDrawn.untilKo ? 'Until KO' : null,
                                handDrawn.freezeSec > 0 ? 'Freeze' : null,
                                handDrawn.burnSec > 0 ? 'Burn' : null,
                                handDrawn.poisonSec > 0 ? 'Poison' : null,
                                handDrawn.drainPct > 0 ? 'Drain' : null,
                                handDrawn.healCaster > 0 ? 'Heal' : null,
                                handDrawn.guardBreak ? 'Guard Break' : null,
                                handDrawn.invertFlash ? 'Invert' : null,
                              ]
                                .filter(Boolean)
                                .join(', ') || 'Custom physics'
                            : sureHit.statuses.length === 0
                            ? 'Per-step only'
                            : `${sureHit.statuses.length} stacked`}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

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

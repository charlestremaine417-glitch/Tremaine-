import { soundEngine } from './audio';
import { CHARACTERS, MAHORAGA_MOVES } from './characters';
import { SUPER_ULTIMATES, getSuperAwakenedMoves } from './superUltimates';
import {
  CustomCharacterDef,
  CustomDomainDef,
  CustomDomainVisual,
  CustomMapDef,
  CustomMoveDef,
  CustomMoveRecipe,
  CustomMoveStep,
  CustomSureHitStatus,
  CustomSureHitStep,
  CustomSureHitStroke,
  buildCustomCharacterConfig,
  buildCustomSuperUltConfig,
} from './customStore';
import { CharacterFormDef, getCharacterForms } from './characterForms';
import {
  AIDifficulty,
  CharacterConfig,
  CharacterId,
  FighterState,
  GameMode,
  HudSnapshot,
  MoveDefinition,
  Particle,
  Projectile,
  ShadowClone,
} from './types';

export const ARENA_WIDTH = 1280;
export const ARENA_HEIGHT = 720;
export const GROUND_Y = 602;
export const STAGE_LEFT = 72;
export const STAGE_RIGHT = ARENA_WIDTH - 72;
export const GRAVITY = 1950;

export interface InputFlags {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  block: boolean;
  jumpPressed: boolean;
  m1Pressed: boolean;
  dashPressed: boolean;
  specialPressed: boolean;
  awakenPressed: boolean;
  emotePressed?: boolean;
  blackHoleHeld?: boolean;
  hInvuln?: boolean;
  movePressed: [boolean, boolean, boolean, boolean];
  moveHeld: [boolean, boolean, boolean, boolean];
}

interface BufferedInput {
  m1: number;
  jump: number;
  move: [number, number, number, number];
}

export class GameEngine {
  public p1: FighterState;
  public p2: FighterState;
  public projectiles: Projectile[] = [];
  public shadowClones: ShadowClone[] = [];
  private nextCloneId = 1;
  private customCfgCache: { p1: CharacterConfig | null; p2: CharacterConfig | null } = { p1: null, p2: null };
  private customSuperUltCache: { p1: ReturnType<typeof buildCustomSuperUltConfig> | null; p2: ReturnType<typeof buildCustomSuperUltConfig> | null } = { p1: null, p2: null };
  private formCfgCache: { p1Key: string; p1: CharacterConfig | null; p2Key: string; p2: CharacterConfig | null } = { p1Key: '', p1: null, p2Key: '', p2: null };
  private pendingCustomSteps: Array<{ delay: number; ownerSlot: 'p1' | 'p2'; move: MoveDefinition; step: CustomMoveStep }> = [];
  private pendingSureHitSteps: Array<{ delay: number; ownerSlot: 'p1' | 'p2'; step: CustomSureHitStep; callout: string; extraStatuses: CustomSureHitStatus[] }> = [];
  public customSureHitVisuals: Array<{
    frames: CustomSureHitStroke[][];
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    spinSpeed: number;
    scaleStart: number;
    scaleEnd: number;
    life: number;
    maxLife: number;
  }> = [];
  public particles: Particle[] = [];
  public debris: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    w: number;
    h: number;
    rot: number;
    vrot: number;
    color: string;
    life: number;
  }> = [];
  public craterMarks: Array<{ x: number; width: number; alpha: number; color?: string; seed?: number }> = [];

  public mode: GameMode;
  public aiDifficulty: AIDifficulty;
  public hitstopTimer = 0;
  public shakeAmount = 0;
  public chromaticAmount = 0;
  public shakeDirX = 0;
  public shakeDirY = 0;
  public shakeTime = 0;
  public blackFlashInvertTimer = 0;
  public transformCinematic: {
    owner: 'p1' | 'p2';
    kind: 'kurama' | 'baryon' | 'super-sonic' | 'hyper-sonic' | 'bajrang-gun';
    timer: number;
    maxTimer: number;
  } | null = null;
  public domainActive: {
    owner: 'p1' | 'p2';
    title: string;
    color: string;
    timer: number;
    maxTimer: number;
    hasBarrier: boolean;
    openProgress: number;
    characterId: CharacterId;
    customVisual?: CustomDomainVisual;
    customSureHit?: CustomDomainDef;
  } | null = null;
  private domainTeleportStep = 0;
  public customFighters: { p1: CustomCharacterDef | null; p2: CustomCharacterDef | null } = {
    p1: null,
    p2: null,
  };
  public customMap: CustomMapDef | null = null;
  public domainClash: {
    p1Title: string;
    p1Color: string;
    p1Char: CharacterId;
    p2Title: string;
    p2Color: string;
    p2Char: CharacterId;
    ratio: number;
    timer: number;
  } | null = null;
  public domainTickTimer = 0;

  public calloutText: string | null = null;
  public calloutColor = '#38BDF8';
  public calloutTimer = 0;

  private superUltSeq = 0;
  public superUltEvent: HudSnapshot['superUltEvent'] = null;

  public matchTimer = 0;
  public winner: 'p1' | 'p2' | null = null;
  public bestCombo = 0;

  private nextProjId = 1;
  private aiThinkTimer = 0;
  private aiMoveDir: -1 | 0 | 1 = 0;
  private aiWantBlock = false;
  private aiPauseTimer = 0;
  private aiAttackCooldown = 0;
  private buffers: Record<'p1' | 'p2', BufferedInput> = {
    p1: { m1: 0, jump: 0, move: [0, 0, 0, 0] },
    p2: { m1: 0, jump: 0, move: [0, 0, 0, 0] },
  };
  private emoteCooldowns: Record<'p1' | 'p2', number> = { p1: 0, p2: 0 };
  private trainingP1RespawnTimer = 0;

  constructor(
    p1Char: CharacterId,
    p2Char: CharacterId,
    mode: GameMode,
    aiDifficulty: AIDifficulty,
    options?: {
      customP1?: CustomCharacterDef | null;
      customP2?: CustomCharacterDef | null;
      customMap?: CustomMapDef | null;
    }
  ) {
    this.mode = mode;
    this.aiDifficulty = aiDifficulty;
    this.customFighters = {
      p1: options?.customP1 ?? null,
      p2: options?.customP2 ?? null,
    };
    this.customCfgCache = {
      p1: options?.customP1 ? buildCustomCharacterConfig(options.customP1) : null,
      p2: options?.customP2 ? buildCustomCharacterConfig(options.customP2) : null,
    };
    this.customSuperUltCache = {
      p1: options?.customP1 ? buildCustomSuperUltConfig(options.customP1) : null,
      p2: options?.customP2 ? buildCustomSuperUltConfig(options.customP2) : null,
    };
    this.customMap = options?.customMap ?? null;
    if (mode === 'local-2p') {
      this.p1 = this.createFighter('p1', p1Char, ARENA_WIDTH - 320, -1);
      this.p2 = this.createFighter('p2', p2Char, 320, 1);
    } else {
      this.p1 = this.createFighter('p1', p1Char, 320, 1);
      this.p2 = this.createFighter('p2', p2Char, ARENA_WIDTH - 320, -1);
    }
  }

  public getActiveForm(f: FighterState): CharacterFormDef | null {
    if (this.customFighters[f.slot]) return null;
    const forms = getCharacterForms(f.characterId);
    if (!forms || forms.length === 0) return null;
    const found = f.activeFormId ? forms.find((fm) => fm.id === f.activeFormId) : null;
    return found ?? forms[0];
  }

  public selectForm(slot: 'p1' | 'p2', formId: string) {
    const f = slot === 'p1' ? this.p1 : this.p2;
    if (this.customFighters[slot]) return;
    const forms = getCharacterForms(f.characterId);
    if (!forms) return;
    const next = forms.find((fm) => fm.id === formId);
    if (!next || f.activeFormId === next.id) return;
    f.activeFormId = next.id;
    f.cooldowns = [0, 0, 0, 0];
    this.formCfgCache[slot === 'p1' ? 'p1Key' : 'p2Key'] = '';
    soundEngine.playAwaken(false);
    this.shakeAmount = Math.max(this.shakeAmount, 12);
    this.spawnRing(f.x, f.y - 52, next.color, 135);
    this.spawnRing(f.x, f.y - 52, next.secondaryColor, 95);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      this.particles.push({
        x: f.x,
        y: f.y - 52,
        vx: Math.cos(ang) * (160 + Math.random() * 140),
        vy: Math.sin(ang) * (160 + Math.random() * 140) - 40,
        size: 6 + Math.random() * 4,
        life: 0.42,
        maxLife: 0.42,
        color: i % 2 === 0 ? next.color : next.secondaryColor,
        shape: 'spark',
      });
    }
    this.triggerCallout(next.callout, next.color, 1.35);
    this.spawnFloatingText(f.x, f.y - 108, next.powerNote.toUpperCase(), next.color);
  }

  public cycleForm(slot: 'p1' | 'p2') {
    const f = slot === 'p1' ? this.p1 : this.p2;
    if (this.customFighters[slot]) return;
    const forms = getCharacterForms(f.characterId);
    if (!forms || forms.length === 0) return;
    const curIdx = forms.findIndex((fm) => fm.id === (f.activeFormId ?? forms[0].id));
    const next = forms[(curIdx + 1) % forms.length];
    this.selectForm(slot, next.id);
  }

  public spawnNarutoClones(slot: 'p1' | 'p2') {
    const f = slot === 'p1' ? this.p1 : this.p2;
    if (f.characterId !== 'naruto') return;
    if ((f.cloneCooldown ?? 0) > 0.05) return;
    f.cloneCooldown = f.awakened ? 3.5 : 4.8;
    const existing = this.shadowClones.filter((c) => c.ownerSlot === slot);
    const maxClones = f.awakened ? 4 : 3;
    const toRemove = existing.length + 2 - maxClones;
    if (toRemove > 0) {
      let removed = 0;
      this.shadowClones = this.shadowClones.filter((c) => {
        if (c.ownerSlot === slot && removed < toRemove) {
          removed++;
          return false;
        }
        return true;
      });
    }
    const spawnOffsets = [-76, 76];
    for (const off of spawnOffsets) {
      const cx = Math.max(STAGE_LEFT + 32, Math.min(STAGE_RIGHT - 32, f.x + off));
      this.shadowClones.push({
        id: this.nextCloneId++,
        ownerSlot: slot,
        characterId: 'naruto',
        x: cx,
        y: f.y,
        vx: off > 0 ? 110 : -110,
        vy: -140,
        facing: f.facing,
        hp: f.awakened ? 70 : 42,
        maxHp: f.awakened ? 70 : 42,
        life: f.awakened ? 11 : 9,
        maxLife: f.awakened ? 11 : 9,
        attackCd: 0.45 + Math.random() * 0.35,
        animTime: Math.random() * 4,
        kurama: Boolean(f.awakened || f.superAwakened),
      });
      this.spawnRing(cx, f.y - 45, f.awakened ? '#FACC15' : '#E2E8F0', 78);
      for (let i = 0; i < 6; i++) {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 32,
          y: f.y - 38 + (Math.random() - 0.5) * 38,
          vx: (Math.random() - 0.5) * 140,
          vy: -40 - Math.random() * 80,
          size: 16 + Math.random() * 12,
          life: 0.38,
          maxLife: 0.38,
          color: f.awakened ? '#FEF08A' : '#F1F5F9',
          shape: 'circle',
        });
      }
    }
    soundEngine.playDash();
    this.triggerCallout(
      f.awakened ? 'KURAMA SHADOW CLONE JUTSU!' : 'SHADOW CLONE JUTSU!',
      f.awakened ? '#F59E0B' : '#FDE047',
      1.3
    );
  }

  public getFighterConfig(f: FighterState): CharacterConfig {
    const cachedCustom = this.customCfgCache[f.slot];
    if (cachedCustom) return cachedCustom;
    const base = CHARACTERS[f.characterId];
    const form = this.getActiveForm(f);
    if (!form || f.activeFormId == null || f.activeFormId === getCharacterForms(f.characterId)?.[0].id) {
      return base;
    }
    const keyField = f.slot === 'p1' ? 'p1Key' : 'p2Key';
    const valField = f.slot === 'p1' ? 'p1' : 'p2';
    const cacheKey = `${f.characterId}:${form.id}`;
    if (this.formCfgCache[keyField] === cacheKey && this.formCfgCache[valField]) {
      return this.formCfgCache[valField]!;
    }
    const merged: CharacterConfig = {
      ...base,
      primaryColor: form.color,
      secondaryColor: form.secondaryColor,
      glowColor: form.glowColor,
      hairColor: form.hairColor,
      outfitColor: form.outfitColor ?? base.outfitColor,
      accentOutfitColor: form.accentOutfitColor ?? base.accentOutfitColor,
      moveSpeed: Math.round(base.moveSpeed * form.speedMult),
      jumpForce: Math.round(base.jumpForce * (form.jumpMult ?? 1)),
      baseMoves: form.moves,
      awakenedMoves: form.moves,
    };
    this.formCfgCache[keyField] = cacheKey;
    this.formCfgCache[valField] = merged;
    return merged;
  }

  public getSuperUltConfig(f: FighterState) {
    const cached = this.customSuperUltCache[f.slot];
    if (cached) return cached;
    return SUPER_ULTIMATES[f.characterId];
  }

  private createFighter(slot: 'p1' | 'p2', characterId: CharacterId, x: number, facing: 1 | -1): FighterState {
    const custom = this.customFighters[slot];
    const cfg = custom ? buildCustomCharacterConfig(custom) : CHARACTERS[characterId];
    const scaledMaxHp = 1000;
    return {
      slot,
      characterId,
      x,
      y: GROUND_Y,
      vx: 0,
      vy: 0,
      facing,
      hp: scaledMaxHp,
      maxHp: scaledMaxHp,
      ult: 0,
      awakened: false,
      awakenedTimer: 0,
      awakenedMaxTimer: cfg.awakeningDuration,
      superAwakened: false,
      superUlt: 0,
      blackHoleCharge: 0,
      blackHoleUsed: false,
      hInvulnActive: false,
      grounded: true,
      blocking: false,
      guardBrokenTimer: 0,
      hitstunTimer: 0,
      ragdollTimer: 0,
      invulnTimer: 0,
      airHangTimer: 0,
      airComboHits: 0,
      buffTimer: 0,
      critMarkedTimer: 0,
      framedTimer: 0,
      poisonTimer: 0,
      projectionMeter: 0,
      bloodOrbs: 0,
      miracles: characterId === 'haruta' ? 4 : 0,
      shellHp: characterId === 'hanami' ? 35 : 0,
      passiveCharge: characterId === 'gojo' || characterId === 'mechamaru' ? 100 : 0,
      mahitoForm: 'blade',
      shadowPoolTimer: 0,
      rikaTimer: 0,
      jackpotSpinTimer: 0,
      mahoragaActive: false,
      tojiWeapon: 'katana',
      parthenogenesisUsed: false,
      burnTimer: 0,
      dashCooldown: 0,
      dashCharges: 3,
      maxDashCharges: 3,
      evasiveCooldown: 0,
      evasiveCharges: 3,
      maxEvasiveCharges: 3,
      specialCooldown: 0,
      cooldowns: [0, 0, 0, 0],
      m1Step: 0,
      m1ResetTimer: 0,
      m1Cooldown: 0,
      activeAction: null,
      multiUseSlot: null,
      comboHitsTaken: 0,
      comboResetTimer: 0,
      comboDamageTaken: 0,
      animTime: 0,
      afterimages: [],
      pendingDivergent: null,
    };
  }

  private getActiveMoves(f: FighterState): [MoveDefinition, MoveDefinition, MoveDefinition, MoveDefinition] {
    if (f.mahoragaActive) return MAHORAGA_MOVES;
    const cfg = this.getFighterConfig(f);
    if (!this.customFighters[f.slot]) {
      const form = this.getActiveForm(f);
      const firstId = getCharacterForms(f.characterId)?.[0].id;
      if (form && f.activeFormId && f.activeFormId !== firstId) {
        return form.moves;
      }
    }
    if (f.superAwakened) return getSuperAwakenedMoves(cfg);
    return f.awakened ? cfg.awakenedMoves : cfg.baseMoves;
  }

  private isGiantFighter(f: FighterState): boolean {
    return (
      (f.characterId === 'mechamaru' && f.awakened) ||
      Boolean(f.mahoragaActive) ||
      (f.characterId === 'admin' && f.awakened)
    );
  }

  public grantTrainingUlt() {
    if (this.p1.awakened && !this.p1.superAwakened) {
      const su = this.getSuperUltConfig(this.p1);
      this.p1.superUlt = 100;
      this.triggerCallout(`SUPER ULTIMATE READY (PRESS G) — ${su.title}!`, su.color);
      return;
    }
    this.p1.ult = 100;
    this.triggerCallout('AWAKENING / DOMAIN READY — PRESS G', this.getFighterConfig(this.p1).primaryColor);
  }

  public triggerTrainingClash() {
    if (this.winner || this.domainClash) return;
    this.p1.awakened = false;
    this.p2.awakened = false;
    this.p1.ult = 100;
    this.p2.ult = 100;
    this.activateAwakening(this.p1, this.p2);
    this.activateAwakening(this.p2, this.p1);
  }

  public tagSwapP1(nextCharId: CharacterId, nextHp: number, autoRescue = false) {
    if (this.winner) return;
    this.p1.characterId = nextCharId;
    this.customCfgCache.p1 = null;
    this.customSuperUltCache.p1 = null;
    this.formCfgCache.p1Key = '';
    this.formCfgCache.p1 = null;
    const cfg = CHARACTERS[nextCharId];
    this.p1.hp = Math.max(1, Math.min(this.p1.maxHp, Math.round(nextHp)));
    this.p1.cooldowns = [0, 0, 0, 0];
    this.p1.hitstunTimer = 0;
    this.p1.ragdollTimer = 0;
    this.p1.guardBrokenTimer = 0;
    this.p1.invulnTimer = autoRescue ? 1.25 : 0.7;
    this.p1.awakened = false;
    this.p1.superAwakened = false;
    this.spawnRing(this.p1.x, this.p1.y - 52, cfg.primaryColor, 145);
    this.spawnRing(this.p1.x, this.p1.y - 52, cfg.secondaryColor, 95);
    this.spawnExplosion(this.p1.x, this.p1.y - 52, cfg.primaryColor, '#FFFFFF', 14);
    soundEngine.playHit(true);
    this.shakeAmount = Math.max(this.shakeAmount, autoRescue ? 16 : 9);
    this.triggerCallout(
      autoRescue ? `LAST STAND TAG-IN: ${cfg.name.toUpperCase()}!` : `TAG IN: ${cfg.name.toUpperCase()}!`,
      cfg.primaryColor,
      1.3
    );
  }

  public triggerTagAssistP1(partnerCharId: CharacterId) {
    if (this.winner) return;
    const cfg = CHARACTERS[partnerCharId];
    const target = this.p2;
    const dmg = 42;
    target.hp = Math.max(0, target.hp - dmg);
    target.hitstunTimer = Math.max(target.hitstunTimer, 0.52);
    const pushDir = target.x >= this.p1.x ? 1 : -1;
    target.vx = pushDir * 360;
    target.vy = -210;
    this.p1.ult = Math.min(100, this.p1.ult + 10);
    this.spawnRing(target.x, target.y - 52, cfg.primaryColor, 130);
    this.spawnExplosion(target.x, target.y - 52, cfg.primaryColor, cfg.secondaryColor, 16);
    soundEngine.playHit(true);
    this.shakeAmount = Math.max(this.shakeAmount, 12);
    this.chromaticAmount = Math.max(this.chromaticAmount, 0.45);
    this.triggerCallout(`ASSIST · ${cfg.name.toUpperCase()}! (-${dmg})`, cfg.primaryColor, 1.15);
    if (target.hp <= 0 && !this.winner) {
      this.winner = 'p1';
    }
  }

  public pushDomainClash(slot: 'p1' | 'p2') {
    if (!this.domainClash) return;
    const step = slot === 'p1' ? 0.044 : -0.044;
    this.domainClash.ratio = Math.max(0.05, Math.min(0.95, this.domainClash.ratio + step));
    const seamX = ARENA_WIDTH * this.domainClash.ratio;
    const col = slot === 'p1' ? this.domainClash.p1Color : this.domainClash.p2Color;
    this.spawnExplosion(
      seamX,
      GROUND_Y - 160 + (Math.random() - 0.5) * 200,
      col,
      '#FFFFFF',
      12
    );
    this.spawnRing(seamX, GROUND_Y - 140, col, 160);
    if (Math.random() < 0.45) {
      this.craterMarks.push({
        x: seamX + (Math.random() - 0.5) * 40,
        width: 96 + Math.random() * 54,
        alpha: 0.96,
        color: col,
        seed: Math.random() * 100,
      });
      if (this.craterMarks.length > 16) this.craterMarks.shift();
    }
    soundEngine.playHit(false);
    this.shakeAmount = Math.max(this.shakeAmount, 14);
    this.chromaticAmount = Math.max(this.chromaticAmount, 0.55);
  }

  public triggerCallout(text: string, color: string, duration = 1.45) {
    this.calloutText = text;
    this.calloutColor = color;
    this.calloutTimer = duration;
  }

  public update(dtRaw: number, p1Input: InputFlags, p2RawInput: InputFlags) {
    const dt = Math.min(dtRaw, 0.033);
    this.shakeTime += dt;

    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.calloutText = null;
    }

    if (this.blackFlashInvertTimer > 0) {
      this.blackFlashInvertTimer -= dt;
    }
    if (this.transformCinematic) {
      this.transformCinematic.timer -= dt;
      if (this.transformCinematic.timer <= 0) {
        this.transformCinematic = null;
      }
    }

    if (this.shakeAmount > 0) {
      this.shakeAmount = Math.max(0, this.shakeAmount - dt * 42);
    }
    if (this.chromaticAmount > 0) {
      this.chromaticAmount = Math.max(0, this.chromaticAmount - dt * 2.8);
    }
    this.shakeDirX *= Math.pow(0.015, dt);
    this.shakeDirY *= Math.pow(0.015, dt);
    if (this.domainClash) {
      this.chromaticAmount = Math.max(this.chromaticAmount, 0.38 + Math.sin(this.shakeTime * 10) * 0.08);
      this.shakeAmount = Math.max(this.shakeAmount, 3.2);
    } else if (this.domainActive) {
      this.chromaticAmount = Math.max(this.chromaticAmount, 0.16 + Math.sin(this.shakeTime * 7) * 0.05);
      this.shakeAmount = Math.max(this.shakeAmount, 1.4);
    }

    this.updateParticles(dt * (this.hitstopTimer > 0 ? 0.35 : 1));

    // Record buffered inputs even during hitstop for ultra-smooth combos
    this.recordBuffer('p1', p1Input, dt);
    const p2Input = this.mode === 'local-2p' ? p2RawInput : this.computeAIInput(dt);
    this.recordBuffer('p2', p2Input, dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (!this.winner) {
      this.matchTimer += dt;
    }

    this.updateFighter(this.p1, this.p2, p1Input, dt);
    this.updateFighter(this.p2, this.p1, p2Input, dt);
    this.updateShadowClones(dt);
    this.updateProjectiles(dt);
    this.updatePendingCustomSteps(dt);
    this.updatePendingSureHitSteps(dt);
    this.updateDomainClash(dt, p1Input, p2Input);
    this.updateDomainEffects(dt);

    // Tick form regen & clone cooldowns
    for (const fighter of [this.p1, this.p2]) {
      if ((fighter.cloneCooldown ?? 0) > 0) {
        fighter.cloneCooldown = Math.max(0, (fighter.cloneCooldown ?? 0) - dt);
      }
      const fm = this.getActiveForm(fighter);
      if (fm?.regenPerSec && fighter.hp > 0 && fighter.hp < fighter.maxHp) {
        fighter.hp = Math.min(fighter.maxHp, fighter.hp + fm.regenPerSec * dt);
      }
    }

    if (
      this.mode === 'training' &&
      this.p2.comboResetTimer <= 0 &&
      this.p2.hitstunTimer <= 0 &&
      this.p2.ragdollTimer <= 0
    ) {
      if (this.p2.hp < this.p2.maxHp) {
        this.p2.hp = Math.min(this.p2.maxHp, this.p2.hp + dt * 55);
      }
    }

    if (this.mode === 'training' && this.p1.hp <= 0) {
      this.trainingP1RespawnTimer += dt;
      if (this.trainingP1RespawnTimer >= 2.4) {
        this.trainingP1RespawnTimer = 0;
        this.p1.hp = this.p1.maxHp;
        this.p1.hitstunTimer = 0;
        this.p1.ragdollTimer = 0;
        this.p1.blackHoleUsed = false;
        this.p1.blackHoleCharge = 0;
        this.spawnRing(this.p1.x, this.p1.y - 48, this.getFighterConfig(this.p1).primaryColor, 120);
        this.spawnFloatingText(this.p1.x, this.p1.y - 96, 'RESPAWNED!', '#38BDF8');
      }
    } else {
      this.trainingP1RespawnTimer = 0;
    }

    if (this.mode !== 'training' && !this.winner) {
      if (this.p2.hp <= 0) {
        this.p2.hp = 0;
        this.winner = 'p1';
        this.triggerCallout(
          `${this.getFighterConfig(this.p1).name.toUpperCase()} WINS`,
          this.getFighterConfig(this.p1).primaryColor,
          4
        );
      } else if (this.p1.hp <= 0) {
        this.p1.hp = 0;
        this.winner = 'p2';
        this.triggerCallout(
          `${this.getFighterConfig(this.p2).name.toUpperCase()} WINS`,
          this.getFighterConfig(this.p2).primaryColor,
          4
        );
      }
    }
  }

  private recordBuffer(slot: 'p1' | 'p2', inp: InputFlags, dt: number) {
    const b = this.buffers[slot];
    b.m1 = inp.m1Pressed ? 0.14 : Math.max(0, b.m1 - dt);
    b.jump = inp.jumpPressed ? 0.14 : Math.max(0, b.jump - dt);
    for (let i = 0; i < 4; i++) {
      b.move[i] = inp.movePressed[i] ? 0.14 : Math.max(0, b.move[i] - dt);
    }
  }

  private emptyInput(): InputFlags {
    return {
      left: false,
      right: false,
      up: false,
      down: false,
      block: false,
      jumpPressed: false,
      m1Pressed: false,
      dashPressed: false,
      specialPressed: false,
      awakenPressed: false,
      emotePressed: false,
      movePressed: [false, false, false, false],
      moveHeld: [false, false, false, false],
    };
  }

  private computeAIInput(dt: number): InputFlags {
    const inp = this.emptyInput();
    if (this.mode === 'training' || this.winner) return inp;

    const ai = this.p2;
    const target = this.p1;
    const dx = target.x - ai.x;
    const absDx = Math.abs(dx);
    const dy = target.y - ai.y;

    if (this.aiAttackCooldown > 0) {
      this.aiAttackCooldown = Math.max(0, this.aiAttackCooldown - dt);
    }

    if (this.aiPauseTimer > 0) {
      this.aiPauseTimer -= dt;
      return inp;
    }

    const isCasual = this.aiDifficulty === 'casual';
    const isSorcerer = this.aiDifficulty === 'sorcerer';
    const isExtreme = this.aiDifficulty === 'extreme';
    const reactionScale = isCasual ? 0.16 : isSorcerer ? 0.5 : isExtreme ? 1.45 : 0.88;

    // AI chains Yuji's 4x Black Flash and Yuta's Black Flash follow-ups based on difficulty
    if (!isCasual && ai.pendingDivergent?.canBlackFlash) {
      const bfChance = isExtreme ? 0.28 : isSorcerer ? 0.08 : 0.16;
      if (Math.random() < bfChance) {
        const bfSlot = ai.pendingDivergent.slotIndex ?? 2;
        inp.movePressed[bfSlot] = true;
        return inp;
      }
    }

    const rushdownIds = new Set(['yuji', 'toji', 'hakari', 'maki', 'todo', 'nanami', 'naoya', 'mahito', 'kashimo']);
    const isRushdown = rushdownIds.has(ai.characterId);
    const preferredFar = isCasual ? 210 : isRushdown ? (isExtreme ? 95 : 130) : isExtreme ? 175 : 225;
    const preferredClose = isRushdown ? (isExtreme ? 46 : 58) : isExtreme ? 85 : 105;

    this.aiThinkTimer -= dt;
    if (this.aiThinkTimer <= 0) {
      this.aiThinkTimer = isCasual ? 0.95 : isSorcerer ? 0.48 : isExtreme ? 0.09 : 0.24;

      if (absDx > preferredFar) {
        this.aiMoveDir = isCasual && Math.random() < 0.28 ? 0 : dx > 0 ? 1 : -1;
      } else if (absDx < preferredClose) {
        const backChance = isCasual ? 0.55 : isRushdown ? (isExtreme ? 0.12 : 0.25) : 0.48;
        this.aiMoveDir = Math.random() < backChance ? (dx > 0 ? -1 : 1) : 0;
      } else {
        this.aiMoveDir = isCasual && Math.random() < 0.55 ? 0 : isExtreme ? (dx > 0 ? 1 : -1) : this.aiMoveDir;
      }

      const blockChance = isCasual ? 0.025 : isSorcerer ? 0.16 : isExtreme ? 0.64 : 0.34;
      this.aiWantBlock =
        absDx < (isExtreme ? 185 : 150) && target.activeAction !== null && Math.random() < blockChance;
    }

    if (this.aiMoveDir === -1) inp.left = true;
    if (this.aiMoveDir === 1) inp.right = true;
    if (this.aiWantBlock) inp.block = true;

    // Normal, Hard, and Extreme use Evasive Roll out of combos (Extreme escapes aggressively)
    if (!isCasual && ai.ragdollTimer > (isExtreme ? 0.12 : 0.24) && ai.evasiveCooldown <= 0) {
      const evaChance = isSorcerer ? 0.01 : isExtreme ? 0.11 : 0.032;
      if (Math.random() < evaChance) inp.dashPressed = true;
    }

    const aiSuperReady =
      ai.awakened && !ai.superAwakened && (ai.superUlt || 0) >= 100;
    if (
      ((ai.ult >= 100 && !ai.awakened) || aiSuperReady) &&
      (!isCasual || ai.hp < ai.maxHp * 0.65 || this.domainActive?.owner === 'p1') &&
      (absDx < (isExtreme ? 650 : 450) || this.domainActive?.owner === 'p1')
    ) {
      const clashChance =
        this.domainActive?.owner === 'p1'
          ? isCasual
            ? 0.012
            : isExtreme
            ? 0.18
            : 0.065
          : isCasual
          ? 0.004
          : isExtreme
          ? 0.11
          : 0.045;
      if (Math.random() < clashChance) inp.awakenPressed = true;
    }

    if (this.domainClash) {
      const aiMashRate = isCasual ? 0.015 : isSorcerer ? 0.045 : isExtreme ? 0.19 : 0.088;
      if (Math.random() < aiMashRate) inp.m1Pressed = true;
      return inp;
    }

    if (dy < -140 && ai.grounded && !isCasual && Math.random() < (isExtreme ? 0.075 : 0.025 * reactionScale)) {
      inp.jumpPressed = true;
    }

    // Extreme AI immediately drops block to whiff-punish once player's attack ends
    if (isExtreme && target.activeAction === null && this.aiWantBlock && absDx < 150) {
      this.aiWantBlock = false;
    }

    if (
      ai.hitstunTimer <= 0 &&
      ai.ragdollTimer <= 0 &&
      ai.guardBrokenTimer <= 0 &&
      !ai.activeAction &&
      this.aiAttackCooldown <= 0
    ) {
      if (!isCasual && absDx > (isExtreme ? 220 : 350) && ai.dashCooldown <= 0 && Math.random() < (isExtreme ? 0.095 : 0.02 * reactionScale)) {
        inp.dashPressed = true;
      } else if (absDx < (isExtreme ? 132 : 110) && Math.random() < (isCasual ? 0.045 : isSorcerer ? 0.09 : isExtreme ? 0.34 : 0.15)) {
        inp.m1Pressed = true;
        if (!isCasual && ai.m1Step === 3 && Math.random() < (isExtreme ? 0.65 : 0.35)) inp.up = true;
        if (isCasual && ai.m1Step >= 1) {
          this.aiAttackCooldown = 1.4 + Math.random() * 0.85;
          this.aiPauseTimer = 0.5;
        } else if (isSorcerer && ai.m1Step >= 2) {
          this.aiAttackCooldown = 0.75 + Math.random() * 0.4;
        } else if (isExtreme && ai.m1Step >= 3) {
          // Chain straight into a skill after finishing a 4-hit combo
          const moves = this.getActiveMoves(ai);
          for (let i = 0; i < 4; i++) {
            if (ai.cooldowns[i] <= 0 && absDx <= moves[i].range * 1.05) {
              inp.movePressed[i] = true;
              break;
            }
          }
          this.aiAttackCooldown = 0.12 + Math.random() * 0.08;
        }
      } else {
        const moves = this.getActiveMoves(ai);
        const skillRate = isCasual ? 0.011 : isSorcerer ? 0.022 : isExtreme ? 0.125 : 0.045;
        for (let i = 0; i < 4; i++) {
          if (ai.cooldowns[i] <= 0 && absDx <= moves[i].range * (isExtreme ? 1.02 : 0.9) && Math.random() < skillRate) {
            inp.movePressed[i] = true;
            this.aiAttackCooldown = isCasual
              ? 1.55 + Math.random() * 0.9
              : isSorcerer
              ? 0.8 + Math.random() * 0.45
              : isExtreme
              ? 0.1 + Math.random() * 0.11
              : 0.35 + Math.random() * 0.22;
            if (isCasual) this.aiPauseTimer = 0.65;
            break;
          }
        }
        if (ai.specialCooldown <= 0 && absDx > (isExtreme ? 180 : 240) && !isCasual && Math.random() < (isExtreme ? 0.065 : 0.015 * reactionScale)) {
          inp.specialPressed = true;
          this.aiAttackCooldown = isSorcerer ? 0.9 : isExtreme ? 0.16 : 0.45;
        }
      }
    }

    return inp;
  }

  private updateFighter(f: FighterState, foe: FighterState, inp: InputFlags, dt: number) {
    const cfg = this.getFighterConfig(f);
    const buf = this.buffers[f.slot];
    f.animTime += dt;

    const hShield = Boolean(
      f.hp > 0 &&
        (inp.hInvuln || (f.characterId === 'yuki' && f.superAwakened && !f.blackHoleUsed && inp.blackHoleHeld))
    );
    f.hInvulnActive = hShield;
    if (hShield) {
      f.invulnTimer = Math.max(f.invulnTimer, 0.25);
      f.hitstunTimer = 0;
      f.ragdollTimer = 0;
      f.framedTimer = 0;
      f.frozenBy = undefined;
    }

    // Cooldown ticks (Domain buffs & Hakari Jackpot & Higuruma Confiscation)
    let cdRate = 1;
    if (f.characterId === 'hakari' && f.awakened) cdRate = 1.85;
    if (this.domainActive?.characterId === 'megumi' && this.domainActive.owner === f.slot) cdRate = 1.45;
    if (this.domainActive?.characterId === 'higuruma' && this.domainActive.owner !== f.slot) cdRate = 0.65;
    if (
      this.domainActive?.customSureHit?.world &&
      this.domainActive.owner === f.slot &&
      this.domainActive.customSureHit.world.cooldownBuff > 1
    ) {
      cdRate = Math.max(cdRate, Math.min(2.2, this.domainActive.customSureHit.world.cooldownBuff));
    }

    for (let i = 0; i < 4; i++) {
      if (f.cooldowns[i] > 0) {
        f.cooldowns[i] = Math.max(0, f.cooldowns[i] - dt * cdRate);
      }
    }
    if (f.specialCooldown > 0) f.specialCooldown = Math.max(0, f.specialCooldown - dt * cdRate);
    if (this.emoteCooldowns[f.slot] > 0) this.emoteCooldowns[f.slot] = Math.max(0, this.emoteCooldowns[f.slot] - dt);
    const maxDashes = f.maxDashCharges ?? 3;
    if ((f.dashCharges ?? maxDashes) < maxDashes) {
      f.dashCooldown = Math.max(0, f.dashCooldown - dt);
      if (f.dashCooldown <= 0) {
        f.dashCharges = Math.min(maxDashes, (f.dashCharges ?? 0) + 1);
        f.dashCooldown = f.dashCharges < maxDashes ? (f.characterId === 'naoya' ? 0.75 : 1.0) : 0;
      }
    } else {
      f.dashCooldown = 0;
    }

    const maxEvasives = f.maxEvasiveCharges ?? 3;
    if ((f.evasiveCharges ?? maxEvasives) < maxEvasives) {
      f.evasiveCooldown = Math.max(0, f.evasiveCooldown - dt);
      if (f.evasiveCooldown <= 0) {
        f.evasiveCharges = Math.min(maxEvasives, (f.evasiveCharges ?? 0) + 1);
        f.evasiveCooldown = f.evasiveCharges < maxEvasives ? 4.5 : 0;
      }
    } else {
      f.evasiveCooldown = 0;
    }
    if (f.m1Cooldown > 0) f.m1Cooldown = Math.max(0, f.m1Cooldown - dt);
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.airHangTimer > 0) f.airHangTimer = Math.max(0, f.airHangTimer - dt);
    if (f.buffTimer > 0) f.buffTimer = Math.max(0, f.buffTimer - dt);
    if (f.critMarkedTimer > 0) {
      f.critMarkedTimer = Math.max(0, f.critMarkedTimer - dt);
      if (f.critMarkedTimer === 0) f.critSource = undefined;
    }
    if (f.shadowPoolTimer > 0) f.shadowPoolTimer = Math.max(0, f.shadowPoolTimer - dt);
    if (f.rikaTimer > 0) f.rikaTimer = Math.max(0, f.rikaTimer - dt);

    // Meguna: Merged Beast Agito autonomous fighting companion!
    if (f.characterId === 'meguna' && (f.agitoTimer ?? 0) > 0) {
      f.agitoTimer = Math.max(0, (f.agitoTimer ?? 0) - dt);
      const ax = f.agitoX ?? f.x - f.facing * 72;
      const ay = f.agitoY ?? f.y;
      const distToFoe = foe.x - ax;
      const idealX = foe.x + (distToFoe >= 0 ? -56 : 56);
      const chaseSpeed = (f.awakened ? 470 : 390) * dt;
      const moveDelta = idealX - ax;
      const stepX = Math.abs(moveDelta) <= chaseSpeed ? moveDelta : Math.sign(moveDelta) * chaseSpeed;
      f.agitoX = Math.max(STAGE_LEFT + 34, Math.min(STAGE_RIGHT - 34, ax + stepX));
      f.agitoY = GROUND_Y - (Math.abs(Math.sin(f.animTime * 4.5)) * 10);
      f.agitoFacing = foe.x >= f.agitoX ? 1 : -1;

      f.agitoAtkCd = Math.max(0, (f.agitoAtkCd ?? 0) - dt);
      if (f.agitoAtkCd <= 0 && Math.abs(foe.x - f.agitoX) < 118 && foe.hp > 0 && foe.invulnTimer <= 0) {
        f.agitoAtkCd = f.awakened ? 1.45 : 1.85;
        const dmg = f.superAwakened ? 22 : f.awakened ? 18 : 13;
        this.spawnRing(foe.x, foe.y - 54, '#FACC15', 74);
        this.spawnExplosion(foe.x, foe.y - 52, '#A855F7', '#FACC15', 10);
        this.spawnFloatingText(f.agitoX, f.agitoY - 122, 'AGITO CLAW!', '#FACC15');
        this.applyHit(f, foe, {
          damage: dmg,
          hitstun: 0.34,
          knockbackX: f.agitoFacing * 210,
          knockbackY: -95,
          guardBreak: false,
          heavy: false,
          color: '#A855F7',
          label: 'AGITO!',
        });
      }

      f.agitoHealTick = Math.max(0, (f.agitoHealTick ?? 0) - dt);
      if (f.agitoHealTick <= 0 && f.hp > 0 && f.hp < f.maxHp) {
        f.agitoHealTick = 3.2;
        const healAmt = f.awakened ? 8 : 5;
        f.hp = Math.min(f.maxHp, f.hp + healAmt);
        this.spawnRing(f.x, f.y - 46, '#34D399', 64);
        this.spawnFloatingText(f.x, f.y - 118, `+${healAmt} AGITO HEAL`, '#34D399');
      }
      if (f.agitoTimer <= 0) {
        this.spawnRing(f.agitoX, f.agitoY - 45, '#7E22CE', 90);
        this.spawnFloatingText(f.agitoX, f.agitoY - 108, 'AGITO FADES...', '#C084FC');
      }
    }

    if (f.jackpotSpinTimer > 0) {
      f.jackpotSpinTimer = Math.max(0, f.jackpotSpinTimer - dt);
      if (f.jackpotSpinTimer === 0 && f.awakened && f.characterId === 'hakari') {
        if (this.domainActive?.characterId === 'hakari' && this.domainActive.owner === f.slot) {
          this.domainActive = null;
        }
        soundEngine.playAwaken(true);
        soundEngine.playVoiceLine('hakari', 'Turn up the volume! Because this is a funeral for the living!', 'high');
        this.shakeAmount = Math.max(this.shakeAmount, 14);
        this.spawnExplosion(f.x, f.y - 52, '#10B981', '#FDE047', 22);
        this.spawnRing(f.x, f.y - 48, '#FBBF24', 180);
        this.spawnFloatingText(f.x, f.y - 108, '777 JACKPOT! IMMORTAL!', '#10B981');
      }
    }

    // Per-character passive gauge regeneration & ambient JJS effects
    if (f.characterId === 'gojo') {
      f.passiveCharge = Math.min(100, f.passiveCharge + dt * (f.awakened ? 22 : 12));
    } else if (f.characterId === 'mechamaru') {
      f.passiveCharge = Math.min(100, f.passiveCharge + dt * (f.awakened ? 16 : 9));
    } else if (f.characterId === 'ryu') {
      f.passiveCharge = Math.max(0, f.passiveCharge - dt * (f.buffTimer > 0 ? 18 : 8.5));
    } else if (f.characterId === 'meimei') {
      f.passiveCharge = Math.min(100, f.passiveCharge + dt * 7);
    } else if (f.characterId === 'inumaki') {
      f.passiveCharge = Math.max(0, f.passiveCharge - dt * 7.5);
    } else if (f.characterId === 'locust' && f.awakened && Math.random() < 0.25) {
      this.particles.push({
        x: f.x + (Math.random() - 0.5) * 44,
        y: f.y - Math.random() * 80,
        vx: (Math.random() - 0.5) * 28,
        vy: -55 - Math.random() * 45,
        size: 3.5,
        life: 0.45,
        maxLife: 0.45,
        color: '#4ADE80',
        shape: 'circle',
      });
    }

    if (f.m1ResetTimer > 0) {
      f.m1ResetTimer -= dt;
      if (f.m1ResetTimer <= 0) f.m1Step = 0;
    }

    if (f.comboResetTimer > 0) {
      f.comboResetTimer -= dt;
      if (f.comboResetTimer <= 0) {
        f.comboHitsTaken = 0;
        f.comboDamageTaken = 0;
      }
    }

    // Multi-use timer expiration (USE TWICE / USE THRICE) -> triggers cooldown cleanly
    if (f.multiUseSlot && !f.activeAction) {
      f.multiUseSlot.timer -= dt;
      if (f.multiUseSlot.timer <= 0) {
        const moves = this.getActiveMoves(f);
        const idx = f.multiUseSlot.index;
        f.cooldowns[idx] = moves[idx].cooldown;
        f.multiUseSlot = null;
      }
    }

    // Delayed Divergent Fist explosion OR chained Black Flash follow-ups (Yuji 4x, Yuta 1x)!
    if (f.pendingDivergent) {
      f.pendingDivergent.timer -= dt;
      const bfSlot = f.pendingDivergent.slotIndex ?? 2;
      if (f.pendingDivergent.canBlackFlash && (inp.movePressed[bfSlot] || buf.move[bfSlot] > 0)) {
        buf.move[bfSlot] = 0;
        const pend = f.pendingDivergent;
        const nextCount = (pend.chainCount ?? 0) + 1;
        const chainMax = pend.chainMax ?? 1;
        const bonusDmg = chainMax >= 4 ? 18 + nextCount * 5 : 26;
        // Lunges forward smoothly for chained Black Flashes
        if (Math.abs(foe.x - f.x) > 78) {
          const dir = foe.x >= f.x ? 1 : -1;
          f.facing = dir;
          f.x += dir * Math.min(110, Math.abs(foe.x - f.x) - 65);
        }
        this.triggerBlackFlash(f, foe, bonusDmg);
        if (nextCount < chainMax) {
          f.pendingDivergent = {
            ...pend,
            timer: 0.92,
            chainCount: nextCount,
            x: foe.x,
            y: foe.y - 45,
          };
          f.multiUseSlot = {
            index: bfSlot,
            remaining: chainMax - nextCount,
            timer: 0.95,
            moveId: f.characterId === 'yuji' ? 'divergent-fist' : 'yuta-black-flash',
            label: `BF ${nextCount + 1}/${chainMax}`,
          };
          this.spawnFloatingText(
            f.x,
            f.y - 122,
            `BLACK FLASH x${nextCount}! (${chainMax - nextCount} LEFT)`,
            '#F43F5E'
          );
        } else {
          f.pendingDivergent = null;
          f.multiUseSlot = null;
          f.cooldowns[bfSlot] = this.getActiveMoves(f)[bfSlot].cooldown;
          if (chainMax >= 4) {
            this.spawnFloatingText(
              f.x,
              f.y - 126,
              'BLACK FLASH x4 · FINISHER!!',
              '#FDE047'
            );
          }
        }
      } else if (f.pendingDivergent.timer <= 0) {
        const pend = f.pendingDivergent;
        f.pendingDivergent = null;
        f.multiUseSlot = null;
        this.spawnExplosion(pend.x, pend.y, pend.color, '#F43F5E', 18);
        if (Math.hypot(foe.x - pend.x, foe.y - 45 - pend.y) < 135) {
          this.applyHit(f, foe, {
            damage: pend.damage,
            hitstun: 0.55,
            knockbackX: 400 * f.facing,
            knockbackY: -240,
            guardBreak: false,
            heavy: true,
            color: '#F43F5E',
            label: 'DIVERGENT WAVE',
          });
        }
      }
    }

    if (f.awakened) {
      const hasInfiniteDomain =
        this.domainActive?.owner === f.slot &&
        Boolean(this.domainActive.customSureHit?.sureHit?.handDrawn?.untilKo) &&
        !this.winner;
      if (
        !hasInfiniteDomain &&
        !(f.characterId === 'yuki' && f.superAwakened && (f.blackHoleCharge || 0) > 0)
      ) {
        f.awakenedTimer -= dt;
      }
      if (!f.superAwakened) {
        const prevSuper = f.superUlt || 0;
        f.superUlt = Math.min(100, prevSuper + dt * 6.0);
        if (prevSuper < 100 && f.superUlt >= 100) {
          const su = this.getSuperUltConfig(f);
          this.spawnFloatingText(f.x, f.y - 108, 'SUPER ULT READY — PRESS G!', su.color);
        }
      }
      if (f.characterId === 'hakari' && f.jackpotSpinTimer <= 0) {
        f.hp = Math.min(f.maxHp, f.hp + dt * 7.5);
        if (Math.random() < 0.35) {
          this.particles.push({
            x: f.x + (Math.random() - 0.5) * 44,
            y: f.y - Math.random() * 88,
            vx: (Math.random() - 0.5) * 35,
            vy: -70 - Math.random() * 60,
            size: 3 + Math.random() * 3,
            life: 0.45,
            maxLife: 0.45,
            color: Math.random() < 0.5 ? '#10B981' : '#FDE047',
            shape: 'spark',
          });
        }
      }
      if (f.awakenedTimer <= 0) {
        f.awakened = false;
        f.awakenedTimer = 0;
        f.superAwakened = false;
        f.superUlt = 0;
        f.blackHoleCharge = 0;
        f.blackHoleUsed = false;
        f.mahoragaActive = false;
        f.ult = 0;
      }
    }

    if (f.characterId === 'heian_sukuna' && (f.heianChantTimer ?? 0) > 0) {
      f.heianChantTimer = Math.max(0, (f.heianChantTimer ?? 0) - dt);
      if (f.heianChantTimer <= 0) {
        f.heianChantStep = 0;
      }
    }

    for (let i = f.afterimages.length - 1; i >= 0; i--) {
      f.afterimages[i].alpha -= dt * 3.8;
      if (f.afterimages[i].alpha <= 0) f.afterimages.splice(i, 1);
    }

    if (f.guardBrokenTimer > 0) f.guardBrokenTimer -= dt;
    if (f.hitstunTimer > 0) f.hitstunTimer -= dt;
    if (f.ragdollTimer > 0) f.ragdollTimer -= dt;
    if (f.framedTimer > 0) {
      f.framedTimer = Math.max(0, f.framedTimer - dt);
      if (f.framedTimer === 0) f.frozenBy = undefined;
      f.vx = 0;
      f.vy = 0;
    }

    // Locust Guy / Kuro Directed Poison DoT
    if (f.poisonTimer > 0) {
      const prevTick = Math.floor(f.poisonTimer * 2);
      f.poisonTimer = Math.max(0, f.poisonTimer - dt);
      const nextTick = Math.floor(f.poisonTimer * 2);
      if (nextTick < prevTick && f.hp > 1 && f.invulnTimer <= 0 && !f.hInvulnActive) {
        f.hp = Math.max(1, f.hp - 2.5);
        this.spawnFloatingText(f.x, f.y - 84, '-3 POISON', '#4ADE80');
      }
    }

    // Jogo Disaster Flames Burn DoT
    if (f.burnTimer && f.burnTimer > 0) {
      const prevTick = Math.floor(f.burnTimer * 2);
      f.burnTimer = Math.max(0, f.burnTimer - dt);
      const nextTick = Math.floor(f.burnTimer * 2);
      if (Math.random() < 0.35) {
        this.particles.push({
          x: f.x + (Math.random() - 0.5) * 28,
          y: f.y - 25 - Math.random() * 50,
          vx: (Math.random() - 0.5) * 35,
          vy: -80 - Math.random() * 60,
          size: 4,
          life: 0.32,
          maxLife: 0.32,
          color: Math.random() < 0.5 ? '#F97316' : '#FEF08A',
          shape: 'circle',
        });
      }
      if (nextTick < prevTick && f.hp > 1 && f.invulnTimer <= 0 && !f.hInvulnActive) {
        f.hp = Math.max(1, f.hp - 2.5);
        this.spawnFloatingText(f.x, f.y - 96, '-3 BURN', '#F97316');
      }
    }

    // Hanami Bark Shell slow recovery outside hitstun
    if (f.characterId === 'hanami' && f.hitstunTimer <= 0 && f.framedTimer <= 0 && f.shellHp < 35) {
      f.shellHp = Math.min(35, f.shellHp + dt * 2.5);
    }

    const inGojoVoid =
      this.domainActive?.characterId === 'gojo' &&
      this.domainActive.owner !== f.slot &&
      f.characterId !== 'toji' &&
      f.invulnTimer <= 0 &&
      !f.hInvulnActive &&
      !this.domainClash;

    if (inGojoVoid) {
      f.blocking = false;
      f.activeAction = null;
      f.hitstunTimer = Math.max(f.hitstunTimer, 0.28);
      if (f.ragdollTimer <= 0) {
        f.vx *= Math.pow(0.008, dt);
      }
    }

    // Evasive Escape (Q) out of hitstun OR ragdoll (3 rechargeable chances, blocked inside Gojo's Infinite Void)
    const curEvasives = f.evasiveCharges ?? (f.maxEvasiveCharges ?? 3);
    if (
      inp.dashPressed &&
      (f.ragdollTimer > 0 || f.hitstunTimer > 0.08 || f.guardBrokenTimer > 0.08) &&
      f.framedTimer <= 0 &&
      !inGojoVoid &&
      curEvasives > 0 &&
      !this.winner
    ) {
      const maxEva = f.maxEvasiveCharges ?? 3;
      f.ragdollTimer = 0;
      f.hitstunTimer = 0;
      f.guardBrokenTimer = 0;
      f.activeAction = null;
      f.invulnTimer = 0.55;
      f.evasiveCharges = Math.max(0, curEvasives - 1);
      if (f.evasiveCooldown <= 0) f.evasiveCooldown = 4.5;
      const dir = inp.left ? -1 : inp.right ? 1 : -f.facing;
      f.vx = dir * 720;
      f.vy = -240;
      f.grounded = false;
      soundEngine.playDash();
      this.spawnRing(f.x, f.y - 45, '#38BDF8', 58);
      this.spawnFloatingText(f.x, f.y - 95, `EVASIVE! (${f.evasiveCharges}/${maxEva})`, '#38BDF8');
    }

    const canAct =
      f.hitstunTimer <= 0 &&
      f.ragdollTimer <= 0 &&
      f.guardBrokenTimer <= 0 &&
      f.framedTimer <= 0 &&
      !inGojoVoid &&
      !this.winner;

    const superReady =
      f.awakened && !f.superAwakened && (f.superUlt || 0) >= 100;
    if (canAct && inp.awakenPressed && !f.activeAction && ((f.ult >= 100 && !f.awakened) || superReady)) {
      this.activateAwakening(f, foe);
    }

    if (canAct && inp.emotePressed && !f.activeAction && this.emoteCooldowns[f.slot] <= 0) {
      this.emoteCooldowns[f.slot] = 1.4;
      f.activeAction = {
        type: 'emote',
        elapsed: 0,
        windup: 0,
        duration: 1.15,
        hasHit: false,
        multiHitCount: 0,
      };
      soundEngine.playAwaken(f.characterId === 'hakari');
      soundEngine.playAwakenVoice(f.characterId);
      this.spawnRing(f.x, f.y - 48, cfg.primaryColor, 115);
    }

    // Reliable blocking (works grounded or descending, cancels idle state cleanly)
    f.blocking = canAct && inp.block && (!f.activeAction || f.activeAction.type === 'emote');
    if (f.blocking && f.activeAction?.type === 'emote') {
      f.activeAction = null;
    }

    // Yuki Super Super Ult: Hold the BIG BLACK HOLE button (or H) to charge and sacrifice ALL HP!
    if (f.characterId === 'yuki' && f.superAwakened && !f.blackHoleUsed && f.hp > 0) {
      if ((canAct || f.hInvulnActive) && inp.blackHoleHeld) {
        f.blocking = false;
        f.activeAction = null;
        f.vx *= Math.pow(0.05, dt);
        f.blackHoleCharge = Math.min(100, (f.blackHoleCharge || 0) + dt * 78);
        this.shakeAmount = Math.max(this.shakeAmount, 3.5 + (f.blackHoleCharge / 100) * 6);
        if (Math.random() < 0.7) {
          const ang = Math.random() * Math.PI * 2;
          const distR = 85 + Math.random() * 95;
          const sx = f.x + Math.cos(ang) * distR;
          const sy = f.y - 54 + Math.sin(ang) * distR;
          this.particles.push({
            x: sx,
            y: sy,
            vx: (f.x - sx) * 4.5,
            vy: (f.y - 54 - sy) * 4.5,
            size: 4 + Math.random() * 3,
            life: 0.28,
            maxLife: 0.28,
            color: Math.random() < 0.5 ? '#EC4899' : '#F59E0B',
            shape: 'spark',
          });
        }
        if (f.blackHoleCharge >= 100) {
          this.detonateYukiBlackHole(f, foe);
          return;
        }
      } else if ((f.blackHoleCharge || 0) > 0) {
        f.blackHoleCharge = Math.max(0, (f.blackHoleCharge || 0) - dt * 240);
      }
    } else if ((f.blackHoleCharge || 0) > 0) {
      f.blackHoleCharge = 0;
    }

    if (f.activeAction) {
      this.processActiveAction(f, foe, inp, dt);
    }
    if (!f.activeAction && canAct && !f.blocking) {
      if (Math.abs(foe.x - f.x) > 10) {
        f.facing = foe.x >= f.x ? 1 : -1;
      }

      let moveDir = 0;
      if (inp.left) moveDir -= 1;
      if (inp.right) moveDir += 1;
      let speedMult = f.superAwakened ? 1.28 : f.awakened ? 1.15 : 1;
      if (f.buffTimer > 0) speedMult *= 1.18;
      if (f.slot === 'p2' && this.mode === 'vs-ai' && this.aiDifficulty === 'casual') {
        speedMult *= 0.68;
      }
      if (this.domainActive && this.domainActive.owner === f.slot) {
        if (this.domainActive.characterId === 'naoya') speedMult *= 1.24;
        if (this.domainActive.characterId === 'gojo') speedMult *= 1.12;
        if (
          this.domainActive.customSureHit?.world &&
          this.domainActive.customSureHit.world.speedBuff > 1
        ) {
          speedMult *= Math.min(1.8, this.domainActive.customSureHit.world.speedBuff);
        }
      }

      const targetVx = moveDir * cfg.moveSpeed * speedMult;
      f.vx += (targetVx - f.vx) * Math.min(1, dt * 19);

      if ((inp.jumpPressed || buf.jump > 0) && f.grounded) {
        buf.jump = 0;
        f.vy = -cfg.jumpForce;
        f.grounded = false;
        f.airComboHits = 0;
        this.spawnDust(f.x, GROUND_Y, 6);
      }

      const heianWcsReady =
        f.characterId === 'heian_sukuna' && (f.heianChantStep ?? 0) >= 4;
      if (inp.specialPressed && (f.specialCooldown <= 0 || heianWcsReady)) {
        this.startSpecial(f, foe);
      } else if (inp.dashPressed && (f.dashCharges ?? (f.maxDashCharges ?? 3)) > 0) {
        const curDashes = f.dashCharges ?? (f.maxDashCharges ?? 3);
        f.dashCharges = Math.max(0, curDashes - 1);
        if (f.dashCooldown <= 0) {
          f.dashCooldown = f.characterId === 'naoya' ? 0.75 : 1.0;
        }
        const dashDir = moveDir !== 0 ? moveDir : f.facing;
        f.vx = dashDir * (f.characterId === 'naoya' ? 980 : 850);
        if (f.characterId === 'naoya') {
          f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.9, color: '#F59E0B' });
        }
        f.activeAction = {
          type: 'dash',
          elapsed: 0,
          windup: 0,
          duration: f.characterId === 'naoya' ? 0.16 : 0.18,
          hasHit: false,
          multiHitCount: 0,
        };
        soundEngine.playDash();
        this.spawnDust(f.x, f.y, 7);
      } else {
        const moves = this.getActiveMoves(f);
        let triggeredMove = false;
        for (let i = 0; i < 4; i++) {
          const isMultiFollow = f.multiUseSlot?.index === i && f.multiUseSlot.remaining > 0;
          if ((inp.movePressed[i] || buf.move[i] > 0) && (f.cooldowns[i] <= 0 || isMultiFollow)) {
            buf.move[i] = 0;
            this.startMove(f, foe, i as 0 | 1 | 2 | 3, moves[i], inp);
            triggeredMove = true;
            break;
          }
        }

        if (!triggeredMove && (inp.m1Pressed || buf.m1 > 0) && f.m1Cooldown <= 0) {
          buf.m1 = 0;
          this.startM1(f, inp);
        }
      }
    } else if (f.blocking) {
      f.vx *= Math.pow(0.05, dt);
      if (Math.abs(foe.x - f.x) > 10) f.facing = foe.x >= f.x ? 1 : -1;
    }

    // Brief stall only during intentional mid-air combo hits & Freeze Frame locks
    if (!f.grounded && f.framedTimer <= 0) {
      const gravScale = f.airHangTimer > 0 ? 0.56 : 1;
      f.vy += GRAVITY * gravScale * dt;
    }

    if (f.hitstunTimer > 0 || f.ragdollTimer > 0) {
      f.vx *= Math.pow(0.08, dt);
    }

    f.x += f.vx * dt;
    f.y += f.vy * dt;

    if (f.y < 140) {
      f.y = 140;
      if (f.vy < 0) f.vy = 0;
    }

    if (f.x < STAGE_LEFT) {
      f.x = STAGE_LEFT;
      if (f.ragdollTimer > 0 && Math.abs(f.vx) > 330) {
        f.vx = -f.vx * 0.55;
        f.vy = Math.min(f.vy, -190);
        f.grounded = false;
        f.hp = Math.max(0, f.hp - 7);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
        this.shakeAmount = Math.max(this.shakeAmount, 14);
        soundEngine.playGuardBreak();
        this.spawnDebris(STAGE_LEFT, f.y - 45, 1, 14, '#64748B');
        this.spawnRing(STAGE_LEFT + 8, f.y - 48, '#FFFFFF', 75);
        this.spawnFloatingText(STAGE_LEFT + 44, f.y - 94, 'WALLBANG! -7', '#FDE047');
      } else {
        f.vx = 0;
      }
    } else if (f.x > STAGE_RIGHT) {
      f.x = STAGE_RIGHT;
      if (f.ragdollTimer > 0 && Math.abs(f.vx) > 330) {
        f.vx = -f.vx * 0.55;
        f.vy = Math.min(f.vy, -190);
        f.grounded = false;
        f.hp = Math.max(0, f.hp - 7);
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
        this.shakeAmount = Math.max(this.shakeAmount, 14);
        soundEngine.playGuardBreak();
        this.spawnDebris(STAGE_RIGHT, f.y - 45, -1, 14, '#64748B');
        this.spawnRing(STAGE_RIGHT - 8, f.y - 48, '#FFFFFF', 75);
        this.spawnFloatingText(STAGE_RIGHT - 44, f.y - 94, 'WALLBANG! -7', '#FDE047');
      } else {
        f.vx = 0;
      }
    }

    if (f.y >= GROUND_Y) {
      if (!f.grounded && f.vy > 700 && f.ragdollTimer > 0) {
        this.spawnDust(f.x, GROUND_Y, 10);
        this.spawnDebris(f.x, GROUND_Y, 0, 8, '#334155');
        this.craterMarks.push({ x: f.x, width: 68, alpha: 0.78 });
        if (this.craterMarks.length > 14) this.craterMarks.shift();
        f.vy = -f.vy * 0.2;
        f.grounded = false;
        this.shakeAmount = Math.max(this.shakeAmount, 9);
      } else {
        f.y = GROUND_Y;
        f.vy = 0;
        f.grounded = true;
        f.airComboHits = 0;
      }
    }

    if (!f.activeAction || f.activeAction.type === 'm1') {
      const dist = Math.abs(f.x - foe.x);
      const anyGiant = this.isGiantFighter(f) || this.isGiantFighter(foe);
      const minGap = anyGiant ? 74 : 42;
      if (dist < minGap && Math.abs(f.y - foe.y) < (anyGiant ? 185 : 60)) {
        const push = (minGap - dist) * 0.5;
        if (f.x <= foe.x) {
          f.x = Math.max(STAGE_LEFT, f.x - push);
          foe.x = Math.min(STAGE_RIGHT, foe.x + push);
        } else {
          f.x = Math.min(STAGE_RIGHT, f.x + push);
          foe.x = Math.max(STAGE_LEFT, foe.x - push);
        }
      }
    }
  }

  private activateAwakening(f: FighterState, foe: FighterState) {
    const cfg = this.getFighterConfig(f);
    const customDef = this.customFighters[f.slot];
    const existingDomain = this.domainActive;

    // Universal Stage 2 Super Ultimate Awakening for ALL characters + custom fighters!
    if (f.awakened && !f.superAwakened && (f.superUlt || 0) >= 100) {
      const su = this.getSuperUltConfig(f);
      const dir = foe.x >= f.x ? 1 : -1;
      f.facing = dir;
      f.superAwakened = true;
      f.superUlt = 0;
      f.awakenedTimer = Math.max(f.awakenedTimer, 18);
      f.awakenedMaxTimer = 18;
      const healAmount = f.characterId === 'hakari' || f.characterId === 'takaba' ? 65 : 45;
      f.hp = Math.min(f.maxHp, f.hp + healAmount);
      if (f.characterId === 'haruta') f.miracles = 6;
      if (f.characterId === 'kuro') f.parthenogenesisUsed = false;
      f.cooldowns = [0, 0, 0, 0];
      f.specialCooldown = 0;
      f.multiUseSlot = null;
      f.invulnTimer = 1.25;
      f.activeAction = {
        type: 'awakening',
        elapsed: 0,
        windup: 0,
        duration: 0.95,
        hasHit: false,
        multiHitCount: 0,
      };
      soundEngine.playBlackFlash();
      soundEngine.playAwaken(f.characterId === 'hakari');
      soundEngine.playAwakenVoice(f.characterId, su.voiceLine);
      this.blackFlashInvertTimer = 0.22;
      this.hitstopTimer = 0.22;
      this.shakeAmount = 38;
      this.chromaticAmount = Math.max(this.chromaticAmount, 1.55);
      this.spawnRing(f.x, f.y - 52, su.color, 440);
      this.spawnRing(f.x, f.y - 52, su.accentColor, 310);
      this.spawnRing(f.x, f.y - 52, '#FFFFFF', 210);
      this.spawnExplosion(f.x, f.y - 56, su.color, su.accentColor, 32);
      this.craterMarks.push({ x: f.x, width: 240, alpha: 1.0, color: su.color, seed: Math.random() * 100 });
      if (this.craterMarks.length > 16) this.craterMarks.shift();
      this.superUltSeq += 1;
      this.superUltEvent = {
        id: this.superUltSeq,
        slot: f.slot,
        title: su.title,
        castName: su.castName,
        voiceLine: su.voiceLine,
        style: su.style,
        color: su.color,
        accentColor: su.accentColor,
      };
      this.triggerCallout(`SUPER ULTIMATE: ${su.title}!`, su.color, 2.7);

      if (f.characterId === 'naruto') {
        this.transformCinematic = {
          owner: f.slot,
          kind: 'baryon',
          timer: 1.45,
          maxTimer: 1.45,
        };
      } else if (f.characterId === 'sonic') {
        this.transformCinematic = {
          owner: f.slot,
          kind: 'hyper-sonic',
          timer: 1.35,
          maxTimer: 1.35,
        };
      }

      const targetX = Math.max(STAGE_LEFT + 40, Math.min(STAGE_RIGHT - 40, foe.x));
      if (f.characterId === 'yuki') {
        f.blackHoleCharge = 0;
        f.blackHoleUsed = false;
        this.spawnRing(f.x, f.y - 56, '#EC4899', 260);
        this.spawnRing(f.x, f.y - 56, '#F59E0B', 190);
        this.triggerCallout('SUPER ULT: HOLD THE BLACK HOLE BUTTON!', '#EC4899', 2.8);
        return;
      }
      if (su.style === 'purple-nuke' || su.style === 'horizontal-beam') {
        const ox = f.x + dir * 28;
        const oy = f.y - 68;
        f.vx = -dir * 260;
        this.spawnRing(ox, oy, su.color, 165);
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          moveId: `super-${f.characterId}`,
          kind: 'beam-ray',
          x: ox,
          y: oy,
          vx: 0,
          vy: 0,
          originX: ox,
          originY: oy,
          beamDir: dir,
          beamLength: 1280,
          radius: 82,
          damage: su.damage,
          guardBreak: true,
          unblockable: true,
          hitstun: 1.05,
          knockbackX: 820 * dir,
          knockbackY: -440,
          life: 2.2,
          maxLife: 2.2,
          color: su.color,
          accentColor: su.accentColor,
          multiHitTick: 0,
          hitTargets: new Set(),
        });
      } else if (su.style === 'sky-beam' || su.style === 'ice-age') {
        this.spawnExplosion(targetX, GROUND_Y - 24, su.color, su.accentColor, 28);
        this.spawnDebris(targetX, GROUND_Y, 0, 16, su.color);
        if (su.style === 'ice-age') {
          foe.frozenBy = 'uraume';
          foe.framedTimer = Math.max(foe.framedTimer, 1.6);
        }
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          moveId: `super-${f.characterId}`,
          kind: 'beam-ray',
          x: targetX,
          y: 0,
          vx: 0,
          vy: 0,
          originX: targetX,
          originY: 0,
          beamDir: dir,
          beamLength: GROUND_Y,
          beamVertical: true,
          radius: 95,
          damage: su.damage,
          guardBreak: true,
          unblockable: true,
          hitstun: 1.1,
          knockbackX: 660 * dir,
          knockbackY: -480,
          life: 1.9,
          maxLife: 1.9,
          color: su.color,
          accentColor: su.accentColor,
          multiHitTick: 0,
          hitTargets: new Set(),
        });
      } else if (su.style === 'meteor-hell') {
        const isBajrangSuper = f.characterId === 'luffy';
        if (isBajrangSuper) {
          this.transformCinematic = {
            owner: f.slot,
            kind: 'bajrang-gun',
            timer: 1.75,
            maxTimer: 1.75,
          };
          this.triggerCallout('GOMU GOMU NO... BAJRANG GUN!', '#EF4444', 2.2);
          this.shakeAmount = Math.max(this.shakeAmount, 18);
          this.chromaticAmount = Math.max(this.chromaticAmount, 0.9);
        }
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          moveId: `super-${f.characterId}`,
          kind: 'meteor-drop',
          x: targetX,
          y: isBajrangSuper ? -380 : -90,
          vx: 0,
          vy: isBajrangSuper ? 540 : 860,
          radius: isBajrangSuper ? 132 : 120,
          damage: su.damage,
          guardBreak: true,
          unblockable: true,
          hitstun: 1.15,
          knockbackX: 780 * dir,
          knockbackY: -500,
          life: isBajrangSuper ? 2.6 : 2.0,
          maxLife: isBajrangSuper ? 2.6 : 2.0,
          color: su.color,
          accentColor: su.accentColor,
          multiHitTick: 0,
          hitTargets: new Set(),
        });
      } else if (su.style === 'comedy-nuke') {
        this.particles.push({
          x: targetX,
          y: foe.y - 110,
          vx: 0,
          vy: -32,
          size: 24,
          life: 1.1,
          maxLife: 1.1,
          color: su.color,
          shape: 'kanji-stamp',
          text: f.characterId === 'hakari' ? '7777!!' : 'ENCORE!!',
        });
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          moveId: `super-${f.characterId}`,
          kind: 'target-swarm',
          x: targetX,
          y: foe.y - 46,
          vx: 0,
          vy: 0,
          radius: 130,
          damage: su.damage,
          guardBreak: true,
          unblockable: true,
          hitstun: 1.1,
          knockbackX: 720 * dir,
          knockbackY: -480,
          life: 0.9,
          maxLife: 0.9,
          color: su.color,
          accentColor: su.accentColor,
          multiHitTick: 0,
          hitTargets: new Set(),
        });
      } else {
        // 'slash-storm' or 'black-flash-chain': teleport ambush + multi-slash / Black Flash explosion!
        f.x = Math.max(STAGE_LEFT + 32, Math.min(STAGE_RIGHT - 32, foe.x - dir * 72));
        for (let b = 0; b < 8; b++) {
          const ang = (b * Math.PI) / 4;
          this.particles.push({
            x: foe.x - Math.cos(ang) * 95,
            y: foe.y - 50 - Math.sin(ang) * 95,
            endX: foe.x + Math.cos(ang) * 95,
            endY: foe.y - 50 + Math.sin(ang) * 95,
            vx: 0,
            vy: 0,
            size: 6,
            life: 0.42,
            maxLife: 0.42,
            color: b % 2 === 0 ? su.color : su.accentColor,
            shape: su.style === 'slash-storm' ? 'cut-line' : 'lightning',
          });
        }
        if (su.style === 'black-flash-chain') {
          this.triggerBlackFlash(f, foe, su.damage * 0.72);
        } else {
          this.applyHit(f, foe, {
            damage: su.damage,
            hitstun: 1.05,
            knockbackX: 820 * dir,
            knockbackY: -440,
            guardBreak: true,
            unblockable: true,
            heavy: true,
            color: su.color,
            label: su.castName.toUpperCase(),
            skipSound: true,
          });
        }
      }
      return;
    }

    f.awakened = true;
    f.awakenedTimer = cfg.awakeningDuration;
    f.awakenedMaxTimer = cfg.awakeningDuration;
    f.ult = 0;
    f.superUlt = 0;
    f.cooldowns = [0, 0, 0, 0];
    f.specialCooldown = 0;
    f.multiUseSlot = null;
    f.invulnTimer = 1.15;

    // Modest awakening heal so long fights feel rewarding
    f.hp = Math.min(f.maxHp, f.hp + 20);

    f.activeAction = {
      type: 'awakening',
      elapsed: 0,
      windup: 0,
      duration: 0.95,
      hasHit: false,
      multiHitCount: 0,
    };

    // Custom fighters with Domain enabled always pop their custom Domain on G; built-ins follow JJS rules
    const DOMAIN_ON_MOVE4: CharacterId[] = ['gojo', 'yuji', 'mahito', 'yuta', 'naoya', 'naruto'];
    const opensDomainOnG = customDef
      ? Boolean(customDef.domain.enabled)
      : cfg.hasDomain && !DOMAIN_ON_MOVE4.includes(f.characterId);

    // Trigger a full DOMAIN CLASH ONLY when a Domain user awakens against another active Domain!
    if (existingDomain && existingDomain.owner !== f.slot && cfg.hasDomain) {
      const p1Cfg = this.getFighterConfig(this.p1);
      const p2Cfg = this.getFighterConfig(this.p2);
      this.domainActive = null;
      this.domainClash = {
        p1Title: p1Cfg.awakeningName,
        p1Color: p1Cfg.primaryColor,
        p1Char: this.p1.characterId,
        p2Title: p2Cfg.awakeningName,
        p2Color: p2Cfg.primaryColor,
        p2Char: this.p2.characterId,
        ratio: 0.5,
        timer: 4.5,
      };
      soundEngine.playBlackFlash();
      soundEngine.playVoiceLine(f.characterId, 'Domain Expansion!', 'high');
      this.hitstopTimer = 0.14;
      this.shakeAmount = 24;
      this.chromaticAmount = Math.max(this.chromaticAmount, 1.25);
      this.spawnRing(ARENA_WIDTH / 2, GROUND_Y - 120, '#FDE047', 340);
      this.triggerCallout('DOMAIN CLASH! MASH ATTACK / G TO OVERPOWER!', '#FDE047', 2.4);
      return;
    }

    if (opensDomainOnG) {
      const hasOuterBarrier = customDef
        ? customDef.domain.hasBarrier
        : f.characterId !== 'sukuna' && f.characterId !== 'megumi' && f.characterId !== 'kenjaku';
      this.domainActive = {
        owner: f.slot,
        title: cfg.awakeningTitle,
        color: customDef ? customDef.domain.color : cfg.awakeningColor,
        timer: cfg.awakeningDuration,
        maxTimer: cfg.awakeningDuration,
        hasBarrier: hasOuterBarrier,
        openProgress: 0,
        characterId: f.characterId,
        customVisual: customDef?.domain.visual,
        customSureHit: customDef?.domain,
      };
      this.domainTickTimer = customDef?.domain.sureHit?.handDrawn?.teleportMode && customDef.domain.sureHit.handDrawn.teleportMode !== 'none'
        ? 0.18
        : 0.45;
      this.domainTeleportStep = 0;
    }

    soundEngine.playAwaken(f.characterId === 'hakari');
    soundEngine.playAwakenVoice(f.characterId);
    this.hitstopTimer = 0.14;
    this.shakeAmount = opensDomainOnG ? 24 : 18;
    this.chromaticAmount = Math.max(this.chromaticAmount, opensDomainOnG ? 1.25 : 0.85);
    this.spawnRing(f.x, f.y - 45, cfg.awakeningColor, 340);
    this.spawnExplosion(f.x, f.y - 52, cfg.primaryColor, '#FFFFFF', 22);
    this.triggerCallout(cfg.awakeningTitle, cfg.primaryColor, 2.4);

    if (f.characterId === 'naruto') {
      this.transformCinematic = {
        owner: f.slot,
        kind: 'kurama',
        timer: 1.55,
        maxTimer: 1.55,
      };
      this.blackFlashInvertTimer = 0.14;
      this.shakeAmount = 26;
      this.chromaticAmount = Math.max(this.chromaticAmount, 1.35);
      for (let t = 0; t < 9; t++) {
        this.spawnRing(f.x, f.y - 50, t % 2 === 0 ? '#F97316' : '#EF4444', 110 + t * 28);
      }
      this.spawnFloatingText(f.x, f.y - 122, 'NINE-TAILS UNLEASHED!', '#F97316');
    } else if (f.characterId === 'sonic') {
      this.transformCinematic = {
        owner: f.slot,
        kind: 'super-sonic',
        timer: 1.85,
        maxTimer: 1.85,
      };
      this.shakeAmount = 26;
      this.chromaticAmount = Math.max(this.chromaticAmount, 1.2);
      for (let e = 0; e < 7; e++) {
        this.spawnRing(f.x, f.y - 50, e % 2 === 0 ? '#FACC15' : '#10B981', 90 + e * 30);
      }
      this.spawnFloatingText(f.x, f.y - 122, 'SUPER SONIC!', '#FACC15');
    }

    if (f.characterId === 'hakari') {
      f.jackpotSpinTimer = 2.4;
    } else if (f.characterId === 'yuta') {
      f.rikaTimer = cfg.awakeningDuration;
    } else if (f.characterId === 'meguna') {
      f.agitoTimer = Math.max(f.agitoTimer ?? 0, cfg.awakeningDuration);
      f.agitoX = Math.max(STAGE_LEFT + 40, Math.min(STAGE_RIGHT - 40, f.x - f.facing * 80));
      f.agitoY = GROUND_Y;
      f.agitoFacing = f.facing;
      f.agitoAtkCd = 0.7;
      f.agitoHealTick = 2.5;
      this.spawnRing(f.agitoX, GROUND_Y - 50, '#A855F7', 135);
      this.spawnFloatingText(f.agitoX, GROUND_Y - 135, 'BEAST AGITO SUMMONED!', '#FACC15');
    } else if (f.characterId === 'mechamaru') {
      // Mode: Absolute Giant Mech Robot eruption!
      f.hp = Math.min(f.maxHp, f.hp + 15);
      this.shakeAmount = 22;
      this.spawnExplosion(f.x, GROUND_Y - 85, '#EF4444', '#FDE047', 26);
      this.spawnDebris(f.x, GROUND_Y, 0, 14, '#334155');
      this.spawnFloatingText(f.x, f.y - 225, 'MODE: ABSOLUTE — GIANT MECH!', '#EF4444');
      if (Math.abs(foe.x - f.x) < 175 && foe.invulnTimer <= 0) {
        this.applyHit(f, foe, {
          damage: 28,
          hitstun: 0.72,
          knockbackX: 520 * (foe.x >= f.x ? 1 : -1),
          knockbackY: -310,
          guardBreak: true,
          heavy: true,
          color: '#EF4444',
          label: 'MECH ERUPTION!',
        });
      }
    } else if (!opensDomainOnG) {
      // Non-instant-domain Awakening shockwave knockback if close
      f.buffTimer = Math.max(f.buffTimer, 4.0);
      if (Math.abs(foe.x - f.x) < 165 && foe.invulnTimer <= 0 && foe.characterId !== f.characterId) {
        this.applyHit(f, foe, {
          damage: 18,
          hitstun: 0.6,
          knockbackX: 440 * (foe.x >= f.x ? 1 : -1),
          knockbackY: -220,
          guardBreak: true,
          heavy: true,
          color: cfg.primaryColor,
          label: 'AWAKENING BURST!',
        });
      }
    }

    if (opensDomainOnG && f.characterId === 'higuruma' && foe.characterId !== 'toji' && foe.characterId !== 'maki') {
      this.spawnFloatingText(foe.x, foe.y - 102, 'CONFISCATION ACTIVE', '#F59E0B');
    } else if (opensDomainOnG && (foe.characterId === 'toji' || foe.characterId === 'maki')) {
      this.spawnFloatingText(foe.x, foe.y - 106, 'ZERO CE — SURE-HIT IMMUNE!', '#10B981');
    }
  }

  private detonateYukiBlackHole(f: FighterState, foe: FighterState) {
    const usedHp = Math.max(1, Math.round(f.hp));
    const maxHpRef = Math.max(usedHp, Math.round(f.maxHp), Math.round(foe.maxHp));
    f.blackHoleUsed = true;
    f.blackHoleCharge = 0;
    f.awakened = false;
    f.superAwakened = false;
    f.awakenedTimer = 0;
    f.ult = 0;
    f.superUlt = 0;
    // Consumes ALL of Yuki's HP!
    f.hp = 0;
    f.vx = 0;
    f.vy = 0;

    soundEngine.playBlackFlash();
    soundEngine.playVoiceLine('yuki', 'Virtual mass beyond every limit — Maximum: Black Hole!', 'high');
    this.blackFlashInvertTimer = 0.22;
    this.hitstopTimer = 0.16;
    this.shakeAmount = 38;
    this.chromaticAmount = Math.max(this.chromaticAmount, 1.5);

    const bhX = f.x;
    const bhY = Math.min(GROUND_Y - 76, f.y - 68);
    this.spawnRing(bhX, bhY, '#09090B', 420);
    this.spawnRing(bhX, bhY, '#EC4899', 360);
    this.spawnExplosion(bhX, bhY, '#EC4899', '#F59E0B', 24);
    this.spawnDebris(bhX, GROUND_Y, 0, 14, '#1E293B');
    this.craterMarks.push({ x: bhX, width: 260, alpha: 0.95 });
    if (this.craterMarks.length > 14) this.craterMarks.shift();
    this.spawnFloatingText(f.x, f.y - 115, `-ALL HP (${usedHp})!`, '#EC4899');
    this.triggerCallout('MAXIMUM: BLACK HOLE!!', '#EC4899', 2.8);

    this.projectiles.push({
      id: this.nextProjId++,
      ownerSlot: f.slot,
      moveId: 'yuki-super-black-hole',
      kind: 'target-swarm',
      x: bhX,
      y: bhY,
      vx: 0,
      vy: 0,
      radius: 410,
      damage: maxHpRef * 2,
      guardBreak: true,
      unblockable: true,
      hitstun: 1.5,
      knockbackX: 0,
      knockbackY: -120,
      life: 2.35,
      maxLife: 2.35,
      color: '#EC4899',
      accentColor: '#F59E0B',
      multiHitTick: 0,
      hitTargets: new Set(),
    });
  }

  private startSpecial(f: FighterState, foe: FighterState) {
    // Heian Era Sukuna Chant Finisher: 1 → 3 → 2 → 1 → R
    // Base: 200 DMG WCS | Ult (Awakened): 280 DMG True Form Twin-Grid WCS | Super Ult: 360 DMG Calamity Apex Triple-Bisect WCS!
    if (f.characterId === 'heian_sukuna' && (f.heianChantStep ?? 0) >= 4) {
      f.heianChantStep = 0;
      f.heianChantTimer = 0;
      const tier = f.superAwakened ? 'super' : f.awakened ? 'ult' : 'base';
      const wcsDmg = tier === 'super' ? 360 : tier === 'ult' ? 280 : 200;
      const wcsTitle =
        tier === 'super'
          ? 'WCS: CALAMITY APEX! (360 DMG)'
          : tier === 'ult'
          ? 'WCS: TRUE FORM! (280 DMG)'
          : 'WORLD CUTTING SLASH! (200 DMG)';
      const wcsColor = tier === 'super' ? '#FACC15' : tier === 'ult' ? '#F97316' : '#DC2626';
      const wcsAccent = tier === 'super' ? '#DC2626' : '#FFFFFF';
      f.specialCooldown = tier === 'super' ? 2.6 : tier === 'ult' ? 3.0 : 3.5;
      f.facing = foe.x >= f.x ? 1 : -1;
      f.activeAction = {
        type: 'special',
        moveId: tier === 'super' ? 'wcs-calamity-apex' : tier === 'ult' ? 'wcs-true-form' : 'world-cutting-slash',
        moveKind: 'world-slash',
        elapsed: 0,
        windup: 0.08,
        duration: tier === 'super' ? 0.78 : tier === 'ult' ? 0.7 : 0.62,
        hasHit: true,
        multiHitCount: 0,
      };
      this.hitstopTimer = Math.max(this.hitstopTimer, tier === 'super' ? 0.3 : tier === 'ult' ? 0.26 : 0.22);
      this.shakeAmount = Math.max(this.shakeAmount, tier === 'super' ? 34 : tier === 'ult' ? 28 : 24);
      this.chromaticAmount = Math.max(this.chromaticAmount, tier === 'super' ? 1.1 : tier === 'ult' ? 0.75 : 0.45);
      soundEngine.playBlackFlash?.();
      this.triggerCallout(wcsTitle, '#FACC15', tier === 'super' ? 2.9 : 2.4);
      this.spawnFloatingText(foe.x, foe.y - 126, `${wcsTitle.split('!')[0]} · -${wcsDmg}!`, wcsColor);
      this.spawnRing(f.x, f.y - 54, wcsColor, tier === 'super' ? 260 : tier === 'ult' ? 225 : 190);
      this.spawnRing(f.x, f.y - 54, '#FACC15', tier === 'super' ? 190 : 140);
      this.spawnRing(foe.x, foe.y - 52, '#FFFFFF', tier === 'super' ? 280 : 210);

      const slashCount = tier === 'super' ? 3 : tier === 'ult' ? 2 : 1;
      for (let i = 0; i < slashCount; i++) {
        const yOff = slashCount === 1 ? -52 : slashCount === 2 ? -34 - i * 44 : -20 - i * 42;
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          kind: 'world-slash',
          x: f.x + f.facing * (45 + i * 28),
          y: foe.y + yOff,
          vx: f.facing * (1450 + i * 190),
          vy: tier === 'super' ? (i - 1) * 90 : tier === 'ult' ? (i === 0 ? -55 : 55) : 0,
          radius: tier === 'super' ? 128 : tier === 'ult' ? 112 : 95,
          damage: 0,
          guardBreak: true,
          hitstun: 0.2,
          knockbackX: f.facing * 180,
          knockbackY: -120,
          life: tier === 'super' ? 0.62 : 0.5,
          maxLife: tier === 'super' ? 0.62 : 0.5,
          color: i === 1 && tier === 'super' ? '#FFFFFF' : wcsColor,
          accentColor: wcsAccent,
          multiHitTick: 0,
          hitTargets: new Set<string>(['visual-only']),
        });
      }
      if (tier === 'super') {
        this.spawnExplosion(foe.x, foe.y - 56, '#FACC15', '#DC2626', 28);
      } else if (tier === 'ult') {
        this.spawnExplosion(foe.x, foe.y - 56, '#DC2626', '#FACC15', 18);
      }
      this.applyHit(f, foe, {
        damage: wcsDmg,
        hitstun: tier === 'super' ? 1.25 : tier === 'ult' ? 1.12 : 1.05,
        knockbackX: f.facing * (tier === 'super' ? 980 : tier === 'ult' ? 900 : 820),
        knockbackY: tier === 'super' ? -540 : tier === 'ult' ? -490 : -440,
        guardBreak: true,
        unblockable: true,
        heavy: true,
        color: wcsColor,
        label: wcsTitle.split('!')[0] + '!',
      });
      return;
    }

    const customDef = this.customFighters[f.slot];
    if (customDef) {
      const kind = customDef.specialKind ?? 'blink-ambush';
      const col = customDef.primaryColor || '#38BDF8';
      const acc = customDef.secondaryColor || '#FFFFFF';
      f.specialCooldown = Math.max(2, Math.min(18, customDef.specialCooldown || 6));
      soundEngine.playDash();
      this.spawnFloatingText(f.x, f.y - 102, (customDef.specialName || 'SPECIAL!').toUpperCase(), col);
      if (kind === 'blink-ambush') {
        f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.9, color: col });
        this.spawnRing(f.x, f.y - 45, col, 72);
        f.x = Math.max(STAGE_LEFT + 32, Math.min(STAGE_RIGHT - 32, foe.x + (foe.facing === 1 ? -68 : 68)));
        f.y = Math.min(GROUND_Y, foe.y);
        f.facing = foe.x >= f.x ? 1 : -1;
        this.spawnRing(f.x, f.y - 45, acc, 88);
        this.applyHit(f, foe, {
          damage: Math.max(12, Math.round((customDef.m1Damage || 12) * 1.9)),
          hitstun: 0.48,
          knockbackX: f.facing * 260,
          knockbackY: -180,
          guardBreak: true,
          heavy: true,
          color: col,
        });
      } else if (kind === 'energy-blast') {
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          kind: 'slash-wave',
          x: f.x + f.facing * 42,
          y: f.y - 52,
          vx: f.facing * 920,
          vy: 0,
          homing: true,
          radius: 42,
          damage: Math.max(18, Math.round((customDef.m1Damage || 12) * 2.4)),
          guardBreak: true,
          hitstun: 0.42,
          knockbackX: f.facing * 360,
          knockbackY: -180,
          life: 1.5,
          maxLife: 1.5,
          color: col,
          accentColor: acc,
          multiHitTick: 0,
          hitTargets: new Set<string>(),
          customMeta: { shape: 'star', status: 'none', hitsRemaining: 1, hitInterval: 0.14, shake: 12 },
        });
        this.spawnRing(f.x + f.facing * 28, f.y - 52, col, 72);
      } else if (kind === 'heal-burst') {
        const heal = Math.round(f.maxHp * 0.16);
        f.hp = Math.min(f.maxHp, f.hp + heal);
        this.spawnRing(f.x, f.y - 50, '#10B981', 120);
        this.spawnFloatingText(f.x, f.y - 122, `+${heal} HP`, '#10B981');
      } else {
        f.buffTimer = Math.max(f.buffTimer, 4.5);
        f.invulnTimer = Math.max(f.invulnTimer, 0.45);
        this.spawnRing(f.x, f.y - 48, col, 96);
        this.spawnFloatingText(f.x, f.y - 122, 'SPEED SURGE!', acc);
      }
      return;
    }

    const cfg = CHARACTERS[f.characterId];
    const todoInfSwap = f.characterId === 'todo' && (f.awakened || Boolean(f.superAwakened));
    f.specialCooldown = todoInfSwap ? 0 : cfg.specialCooldown;

    if (f.characterId === 'megumi' && f.mahoragaActive) {
      f.specialCooldown = 5.5;
      f.activeAction = {
        type: 'special',
        moveId: 'mahoraga-adaptation',
        elapsed: 0,
        windup: 0,
        duration: 0.68,
        hasHit: false,
        multiHitCount: 0,
        counterActive: true,
      };
      soundEngine.playDash();
      soundEngine.playVoiceLine('megumi', 'Adaptation!');
      this.spawnRing(f.x, f.y - 180, '#F59E0B', 110);
      this.spawnFloatingText(f.x, f.y - 235, 'ADAPTATION!', '#F59E0B');
      return;
    }

    // Meguna Special [R]: Spawn Merged Beast Agito to fight alongside Meguna!
    if (f.characterId === 'meguna') {
      const dur = f.superAwakened ? 24 : f.awakened ? 20 : 16;
      f.specialCooldown = f.superAwakened ? 8 : 12;
      f.agitoTimer = dur;
      f.agitoX = Math.max(STAGE_LEFT + 44, Math.min(STAGE_RIGHT - 44, f.x + f.facing * 72));
      f.agitoY = GROUND_Y;
      f.agitoFacing = foe.x >= f.agitoX ? 1 : -1;
      f.agitoAtkCd = 0.35;
      f.agitoHealTick = 2.6;
      f.shadowPoolTimer = 0.6;
      this.shakeAmount = Math.max(this.shakeAmount, 14);
      soundEngine.playAwaken(false);
      this.triggerCallout('MERGED BEAST AGITO, RISE!', '#FACC15', 2.0);
      this.spawnRing(f.agitoX, GROUND_Y - 52, '#A855F7', 140);
      this.spawnRing(f.agitoX, GROUND_Y - 52, '#FACC15', 96);
      this.spawnExplosion(f.agitoX, GROUND_Y - 46, '#7E22CE', '#FACC15', 16);
      this.spawnFloatingText(f.agitoX, GROUND_Y - 134, 'BEAST AGITO!', '#FACC15');
      return;
    }

    if (f.characterId === 'gojo' || f.characterId === 'megumi' || f.characterId === 'meimei') {
      f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.9, color: cfg.primaryColor });
      this.spawnRing(f.x, f.y - 45, cfg.primaryColor, 65);
      if (f.characterId === 'megumi') {
        f.shadowPoolTimer = 0.5;
        f.invulnTimer = Math.max(f.invulnTimer, 0.24);
      }
      const targetX = Math.max(STAGE_LEFT + 30, Math.min(STAGE_RIGHT - 30, foe.x + (foe.facing === 1 ? -65 : 65)));
      f.x = targetX;
      f.y = Math.min(GROUND_Y, foe.y);
      if (f.characterId === 'meimei') {
        for (let k = 0; k < 8; k++) {
          this.particles.push({
            x: f.x + (Math.random() - 0.5) * 36,
            y: f.y - 45 + (Math.random() - 0.5) * 32,
            vx: (Math.random() - 0.5) * 180,
            vy: -60 - Math.random() * 110,
            size: 7 + Math.random() * 4,
            life: 0.65,
            maxLife: 0.65,
            color: k % 2 === 0 ? '#09090B' : '#A855F7',
            shape: 'feather',
            gravity: 160,
            angle: (Math.random() - 0.5) * 2,
          });
        }
      }
      f.facing = foe.x >= f.x ? 1 : -1;
      f.vx = 0;
      f.vy = 0;
      f.grounded = f.y >= GROUND_Y;
      if (!f.grounded) f.airHangTimer = 0.18;
      soundEngine.playDash();
      this.spawnRing(f.x, f.y - 45, cfg.primaryColor, 75);
      // Gojo Limitless Blink Kick follow-up when enemy is mid-stun or airborne!
      if (f.characterId === 'gojo' && (foe.hitstunTimer > 0 || !foe.grounded)) {
        f.passiveCharge = Math.min(100, f.passiveCharge + 18);
        this.applyHit(f, foe, {
          damage: 16,
          hitstun: 0.48,
          knockbackX: 120 * f.facing,
          knockbackY: -90,
          guardBreak: false,
          heavy: false,
          color: '#38BDF8',
          label: 'LIMITLESS BLINK',
        });
      } else {
        this.spawnFloatingText(f.x, f.y - 95, cfg.specialName.toUpperCase(), cfg.primaryColor);
      }
    } else if (f.characterId === 'naoya') {
      // JJS Projection Teleport: Leaves golden 24fps frames along path & blinks right beside target
      const steps = 3;
      const destX = Math.max(STAGE_LEFT + 30, Math.min(STAGE_RIGHT - 30, foe.x + (foe.facing === 1 ? -54 : 54)));
      for (let s = 0; s < steps; s++) {
        const px = f.x + ((destX - f.x) * s) / steps;
        f.afterimages.push({ x: px, y: f.y, facing: f.facing, alpha: 0.95, color: '#F59E0B' });
      }
      this.spawnRing(f.x, f.y - 45, '#38BDF8', 60);
      f.x = destX;
      f.y = Math.min(GROUND_Y, foe.y);
      f.facing = foe.x >= f.x ? 1 : -1;
      f.vx = 0;
      f.vy = 0;
      f.grounded = f.y >= GROUND_Y;
      f.invulnTimer = 0.28;
      if (!f.grounded) f.airHangTimer = 0.18;
      soundEngine.playDash();
      this.spawnRing(f.x, f.y - 45, '#F59E0B', 78);
      this.spawnFloatingText(f.x, f.y - 96, '24FPS BLINK', '#38BDF8');
    } else if (f.characterId === 'todo') {
      // Boogie Woogie: Swap with thrown pebble if active, otherwise swap places with opponent!
      soundEngine.playDash();
      const pebbleIdx = this.projectiles.findIndex(
        (p) => p.ownerSlot === f.slot && p.moveId === 'pebble-throw'
      );
      if (pebbleIdx !== -1) {
        const pebble = this.projectiles[pebbleIdx];
        const destX = Math.max(STAGE_LEFT + 30, Math.min(STAGE_RIGHT - 30, pebble.x));
        const destY = Math.max(180, Math.min(GROUND_Y, pebble.y + 46));
        f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.9, color: '#38BDF8' });
        this.spawnRing(f.x, f.y - 45, '#38BDF8', 85);
        this.spawnRing(destX, destY - 45, '#FBBF24', 85);
        f.x = destX;
        f.y = destY;
        f.vx = 0;
        f.vy = 0;
        f.grounded = f.y >= GROUND_Y;
        f.facing = foe.x >= f.x ? 1 : -1;
        f.buffTimer = Math.max(f.buffTimer, 2.5);
        f.passiveCharge = 100;
        this.projectiles.splice(pebbleIdx, 1);
        this.spawnFloatingText(f.x, f.y - 95, 'BOOGIE WOOGIE (PEBBLE)!', '#38BDF8');
        return;
      }
      const oldFx = f.x;
      const oldFy = f.y;
      f.afterimages.push({ x: oldFx, y: oldFy, facing: f.facing, alpha: 0.9, color: '#38BDF8' });
      this.spawnRing(oldFx, oldFy - 45, '#38BDF8', 85);
      this.spawnRing(foe.x, foe.y - 45, '#FBBF24', 85);
      for (const cx of [oldFx, foe.x]) {
        this.particles.push({
          x: cx,
          y: oldFy - 92,
          vx: 0,
          vy: -28,
          size: 26,
          life: 0.42,
          maxLife: 0.42,
          color: '#38BDF8',
          shape: 'kanji-stamp',
          text: 'CLAP!',
        });
      }
      f.x = foe.x;
      f.y = foe.y;
      foe.x = oldFx;
      foe.y = oldFy;
      f.facing = foe.x >= f.x ? 1 : -1;
      foe.facing = f.x >= foe.x ? 1 : -1;
      f.grounded = f.y >= GROUND_Y;
      foe.grounded = foe.y >= GROUND_Y;
      f.buffTimer = Math.max(f.buffTimer, 2.5);
      f.passiveCharge = 100;
      soundEngine.playDash();
      soundEngine.playVoiceLine('todo', 'Boogie Woogie!');
      if (!f.grounded) f.airHangTimer = 0.18;
      if (foe.hitstunTimer <= 0 && !foe.blocking) foe.hitstunTimer = 0.22;
      this.spawnFloatingText(f.x, f.y - 95, 'BOOGIE WOOGIE!', '#38BDF8');
    } else if (f.characterId === 'yuji') {
      // JJS Feint: If pressed mid-move, cancel current move cleanly & refund partial cooldown!
      if (f.activeAction && (f.activeAction.type === 'm1' || f.activeAction.type === 'move')) {
        if (f.activeAction.type === 'move' && f.activeAction.moveIndex !== undefined) {
          const idx = f.activeAction.moveIndex;
          f.cooldowns[idx] = Math.max(0, f.cooldowns[idx] * 0.55);
        }
        f.activeAction = null;
        f.specialCooldown = 2.4;
        f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.95, color: '#F43F5E' });
        f.vx = f.facing * 440;
        soundEngine.playDash();
        this.spawnRing(f.x, f.y - 45, '#F43F5E', 65);
        this.spawnFloatingText(f.x, f.y - 96, 'FEINT!', '#F43F5E');
        return;
      }
      f.vx = f.facing * 540;
      f.activeAction = {
        type: 'special',
        elapsed: 0,
        windup: 0.08,
        duration: 0.28,
        hasHit: false,
        multiHitCount: 0,
      };
      soundEngine.playDash();
    } else if (
      f.characterId === 'hakari' ||
      f.characterId === 'yuta' ||
      f.characterId === 'higuruma' ||
      f.characterId === 'hanami' ||
      f.characterId === 'dagon'
    ) {
      if (f.characterId === 'hanami') {
        f.shellHp = Math.min(35, f.shellHp + 15);
      } else if (f.characterId === 'yuta') {
        f.rikaTimer = Math.max(f.rikaTimer, 3.5);
      } else if (f.characterId === 'dagon') {
        f.hp = Math.min(f.maxHp, f.hp + 10);
      }
      f.activeAction = {
        type: 'special',
        elapsed: 0,
        windup: 0,
        duration: 0.55,
        hasHit: false,
        multiHitCount: 0,
        counterActive: true,
      };
      this.spawnRing(f.x, f.y - 45, cfg.primaryColor, 58);
    } else if (f.characterId === 'choso') {
      f.bloodOrbs = Math.min(4, f.bloodOrbs + 2);
      f.buffTimer = 7.5;
      f.ult = Math.min(100, f.ult + 8);
      soundEngine.playDash();
      this.spawnRing(f.x, f.y - 45, '#DC2626', 85);
      this.spawnFloatingText(f.x, f.y - 95, `CONVERGENCE (${f.bloodOrbs} ORBS)`, '#DC2626');
    } else if (f.characterId === 'ryu') {
      // JJS Heat Vent: Cool Overheat by 65%, heal +12 HP & boost speed/output + push nearby foes!
      f.passiveCharge = Math.max(0, f.passiveCharge - 65);
      f.buffTimer = 6.5;
      f.hp = Math.min(f.maxHp, f.hp + 12);
      f.ult = Math.min(100, f.ult + 8);
      soundEngine.playDash();
      this.spawnRing(f.x, f.y - 45, '#38BDF8', 110);
      this.spawnExplosion(f.x, f.y - 52, '#E0F2FE', '#38BDF8', 18);
      this.spawnFloatingText(f.x, f.y - 95, 'HEAT VENT! +12 HP & OUTPUT UP', '#38BDF8');
      if (this.inMeleeRange(f, foe, 155)) {
        this.applyHit(f, foe, {
          damage: 20,
          hitstun: 0.55,
          knockbackX: 340 * f.facing,
          knockbackY: -120,
          guardBreak: false,
          heavy: true,
          color: '#38BDF8',
          label: 'STEAM VENT',
        });
      }
    } else if (f.characterId === 'nanami' || f.characterId === 'charles') {
      foe.critMarkedTimer = 5.5;
      foe.critSource = f.characterId === 'charles' ? 'charles' : 'nanami';
      if (f.characterId === 'charles') {
        f.projectionMeter = Math.min(100, f.projectionMeter + 45);
        this.particles.push({
          x: foe.x,
          y: foe.y - 52,
          vx: 0,
          vy: 0,
          size: 36,
          life: 0.45,
          maxLife: 0.45,
          color: '#F97316',
          shape: 'manga-frame',
          angle: 0.08,
        });
      } else {
        f.passiveCharge = 100;
        this.particles.push({
          x: foe.x,
          y: foe.y - 52,
          vx: 0,
          vy: 0,
          size: 46,
          life: 0.45,
          maxLife: 0.45,
          color: '#FBBF24',
          shape: 'ratio-line',
          angle: -0.22,
        });
      }
      soundEngine.playSlash();
      this.spawnRing(foe.x, foe.y - 48, cfg.primaryColor, 75);
      this.spawnFloatingText(
        foe.x,
        foe.y - 96,
        f.characterId === 'nanami' ? '7:3 RATIO MARKED' : 'FORESIGHT INK MARKED',
        cfg.primaryColor
      );
    } else if (f.characterId === 'haruta') {
      f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.9, color: cfg.primaryColor });
      f.invulnTimer = 0.42;
      f.miracles = Math.min(6, f.miracles + 1);
      f.vx = f.facing * 720;
      soundEngine.playDash();
      this.spawnRing(f.x, f.y - 45, '#C084FC', 68);
      this.spawnFloatingText(f.x, f.y - 95, `MIRACLE DODGE (${f.miracles})`, '#C084FC');
    } else if (f.characterId === 'mahito') {
      // Self-Transfiguration: Toggle Blade Form <-> Club Form & dash strike!
      f.mahitoForm = f.mahitoForm === 'blade' ? 'club' : 'blade';
      f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.9, color: cfg.primaryColor });
      f.vx = f.facing * (f.mahitoForm === 'blade' ? 840 : 620);
      f.invulnTimer = 0.18;
      f.activeAction = {
        type: 'special',
        elapsed: 0,
        windup: 0.04,
        duration: 0.24,
        hasHit: false,
        multiHitCount: 0,
      };
      soundEngine.playSlash();
      this.spawnRing(f.x, f.y - 48, '#818CF8', 68);
      this.spawnFloatingText(
        f.x,
        f.y - 96,
        f.mahitoForm === 'blade' ? 'MORPH: BLADE ARM' : 'MORPH: CLUB ARM',
        '#818CF8'
      );
    } else if (f.characterId === 'sukuna') {
      // Dismantle Step: Flash dash + fire crescent Dismantle slash wave!
      f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.9, color: '#DC2626' });
      f.vx = f.facing * 820;
      f.invulnTimer = 0.2;
      f.passiveCharge = Math.min(100, f.passiveCharge + 25);
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        moveId: 'dismantle',
        kind: 'slash-wave',
        x: f.x + f.facing * 45,
        y: f.y - 52,
        vx: f.facing * 880,
        vy: 0,
        radius: f.awakened ? 42 : 28,
        damage: f.awakened ? 28 : 19,
        guardBreak: false,
        hitstun: 0.52,
        knockbackX: 280,
        knockbackY: -140,
        life: 0.55,
        maxLife: 0.55,
        color: '#EF4444',
        accentColor: '#FECACA',
        multiHitTick: 0,
        hitTargets: new Set(),
      });
      f.activeAction = {
        type: 'special',
        elapsed: 0,
        windup: 0.04,
        duration: 0.2,
        hasHit: false,
        multiHitCount: 0,
      };
      soundEngine.playSlash();
    } else if (f.characterId === 'toji') {
      const order: Array<'katana' | 'spear' | 'playful'> = ['katana', 'spear', 'playful'];
      const idx = order.indexOf(f.tojiWeapon || 'katana');
      const nextWeapon = order[(idx + 1) % order.length];
      f.tojiWeapon = nextWeapon;
      f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.95, color: '#A855F7' });
      f.vx = f.facing * 880;
      f.invulnTimer = 0.24;
      soundEngine.playDash();
      this.spawnRing(f.x, f.y - 48, '#A855F7', 74);
      const label =
        nextWeapon === 'katana'
          ? 'TOOL: SPLIT SOUL'
          : nextWeapon === 'spear'
          ? 'TOOL: INVERTED SPEAR'
          : 'TOOL: PLAYFUL CLOUD';
      soundEngine.playVoiceLine(
        'toji',
        nextWeapon === 'katana'
          ? 'Split Soul Katana.'
          : nextWeapon === 'spear'
          ? 'Inverted Spear of Heaven.'
          : 'Playful Cloud.'
      );
      this.spawnFloatingText(f.x, f.y - 98, label, '#C084FC');
    } else if (f.characterId === 'uro') {
      f.activeAction = {
        type: 'special',
        elapsed: 0,
        windup: 0,
        duration: 0.56,
        hasHit: false,
        multiHitCount: 0,
        counterActive: true,
      };
      soundEngine.playDash();
      this.spawnRing(f.x, f.y - 48, '#38BDF8', 68);
      this.spawnFloatingText(f.x, f.y - 96, 'SKY SURFACE', '#7DD3FC');
    } else if (f.characterId === 'kuro') {
      f.hp = Math.min(f.maxHp, f.hp + 14);
      soundEngine.playSlash();
      this.spawnExplosion(f.x, f.y - 48, '#84CC16', '#18181B', 14);
      this.spawnRing(f.x, f.y - 48, '#A3E635', 86);
      this.spawnFloatingText(f.x, f.y - 98, 'PARTHENOGENESIS +14 HP', '#A3E635');
      if (this.inMeleeRange(f, foe, 138)) {
        foe.poisonTimer = Math.max(foe.poisonTimer, 3.5);
        this.applyHit(f, foe, {
          damage: 18,
          hitstun: 0.5,
          knockbackX: 200 * f.facing,
          knockbackY: -100,
          guardBreak: false,
          heavy: false,
          color: '#84CC16',
          label: 'SWARM BITE',
        });
      }
    } else if (f.characterId === 'inumaki') {
      f.passiveCharge = Math.max(0, f.passiveCharge - 60);
      f.hp = Math.min(f.maxHp, f.hp + 10);
      soundEngine.playDash();
      this.spawnRing(f.x, f.y - 48, '#38BDF8', 75);
      this.spawnFloatingText(f.x, f.y - 98, 'THROAT MEDICINE +10 HP', '#38BDF8');
    } else if (f.characterId === 'jogo') {
      soundEngine.playHit(true);
      const targetX = Math.max(STAGE_LEFT + 35, Math.min(STAGE_RIGHT - 35, foe.x));
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        moveId: 'volcano-trap',
        kind: 'target-swarm',
        x: targetX,
        y: GROUND_Y - 38,
        vx: 0,
        vy: 0,
        radius: 68,
        damage: 24,
        guardBreak: true,
        hitstun: 0.6,
        knockbackX: 140,
        knockbackY: -280,
        life: 0.6,
        maxLife: 0.6,
        color: '#F97316',
        accentColor: '#FEF08A',
        multiHitTick: 0,
        hitTargets: new Set(),
      });
      this.spawnFloatingText(targetX, GROUND_Y - 96, 'VOLCANO TRAP!', '#F97316');
    } else if (f.characterId === 'kenjaku') {
      f.bloodOrbs = Math.min(4, f.bloodOrbs + 2);
      f.hp = Math.min(f.maxHp, f.hp + 8);
      soundEngine.playGuardBreak();
      this.spawnRing(f.x, f.y - 48, '#9333EA', 125);
      this.spawnExplosion(f.x, f.y - 48, '#9333EA', '#F59E0B', 16);
      this.spawnFloatingText(f.x, f.y - 98, `CURSE SWARM + ANTIGRAVITY (${f.bloodOrbs}/4)`, '#C084FC');
      if (Math.abs(foe.x - f.x) <= 175) {
        this.applyHit(f, foe, {
          damage: 22,
          hitstun: 0.65,
          knockbackX: 280 * (foe.x >= f.x ? 1 : -1),
          knockbackY: 320,
          guardBreak: true,
          heavy: true,
          color: '#9333EA',
          label: 'ANTIGRAVITY PULSE!',
        });
      }
    } else if (f.characterId === 'kashimo') {
      f.passiveCharge = Math.min(100, f.passiveCharge + 35);
      soundEngine.playBlackFlash();
      this.shakeAmount = Math.max(this.shakeAmount, 12);
      this.particles.push({
        x: f.x - f.facing * 90,
        y: f.y - 54,
        endX: foe.x,
        endY: foe.y - 48,
        vx: 0,
        vy: 0,
        size: 5,
        life: 0.3,
        maxLife: 0.3,
        color: '#38BDF8',
        shape: 'lightning',
      });
      this.spawnRing(foe.x, foe.y - 48, '#38BDF8', 92);
      this.applyHit(f, foe, {
        damage: 26,
        hitstun: 0.65,
        knockbackX: 340 * f.facing,
        knockbackY: -150,
        guardBreak: true,
        unblockable: true,
        heavy: true,
        color: '#38BDF8',
        label: 'NYOI RETURN-STROKE!',
      });
    } else if (f.characterId === 'nobara') {
      soundEngine.playBlackFlash();
      foe.critMarkedTimer = 4.5;
      foe.critSource = 'nobara';
      // Crimson Resonance thread connecting Nobara's straw doll hammer to target!
      this.particles.push({
        x: f.x + f.facing * 26,
        y: f.y - 56,
        endX: foe.x,
        endY: foe.y - 52,
        vx: 0,
        vy: 0,
        size: 4,
        life: 0.34,
        maxLife: 0.34,
        color: '#FB7185',
        shape: 'lightning',
      });
      this.particles.push({
        x: foe.x,
        y: foe.y - 96,
        vx: 0,
        vy: -22,
        size: 26,
        life: 0.44,
        maxLife: 0.44,
        color: '#FB7185',
        shape: 'kanji-stamp',
        text: 'RESONANCE!',
      });
      this.spawnRing(foe.x, foe.y - 48, '#FB7185', 110);
      this.spawnExplosion(foe.x, foe.y - 48, '#E11D48', '#FDE047', 16);
      this.applyHit(f, foe, {
        damage: 28,
        hitstun: 0.72,
        knockbackX: 160 * f.facing,
        knockbackY: -220,
        guardBreak: true,
        heavy: true,
        color: '#FB7185',
        label: 'RESONANCE!',
      });
    } else if (f.characterId === 'maki') {
      f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.95, color: '#10B981' });
      f.invulnTimer = 0.32;
      f.vx = f.facing * 920;
      if (!f.grounded) {
        f.vy = -120;
        f.airHangTimer = 0.25;
      }
      soundEngine.playDash();
      this.spawnRing(f.x, f.y - 48, '#10B981', 78);
      this.spawnFloatingText(f.x, f.y - 96, 'AIR STEP!', '#34D399');
    } else if (f.characterId === 'uraume') {
      f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.9, color: '#7DD3FC' });
      f.invulnTimer = 0.24;
      f.vx = f.facing * 880;
      soundEngine.playDash();
      this.spawnRing(f.x, GROUND_Y - 12, '#BAE6FD', 84);
      for (let ic = 0; ic < 6; ic++) {
        this.particles.push({
          x: f.x + (Math.random() - 0.5) * 32,
          y: f.y - 48,
          vx: f.facing * (120 + Math.random() * 160),
          vy: -40 - Math.random() * 120,
          size: 8,
          life: 0.45,
          maxLife: 0.45,
          color: '#E0F2FE',
          shape: 'ice-crystal',
          gravity: 260,
        });
      }
      this.spawnFloatingText(f.x, f.y - 96, 'FROST GLIDE!', '#7DD3FC');
      if (Math.abs(foe.x - f.x) <= 155) {
        foe.framedTimer = Math.max(foe.framedTimer, 0.75);
        foe.frozenBy = 'uraume';
        this.applyHit(f, foe, {
          damage: 18,
          hitstun: 0.75,
          knockbackX: 120 * f.facing,
          knockbackY: 0,
          guardBreak: false,
          heavy: false,
          color: '#7DD3FC',
          label: 'FROST CHILL',
        });
      }
    } else if (f.characterId === 'takaba') {
      f.invulnTimer = 0.75;
      f.hp = Math.min(f.maxHp, f.hp + 10);
      f.buffTimer = Math.max(f.buffTimer, 4.5);
      soundEngine.playAwaken(true);
      this.spawnRing(f.x, f.y - 48, '#FACC15', 110);
      this.spawnExplosion(f.x, f.y - 52, '#FACC15', '#EC4899', 18);
      this.particles.push({
        x: f.x,
        y: f.y - 98,
        vx: 0,
        vy: -30,
        size: 28,
        life: 0.55,
        maxLife: 0.55,
        color: '#FACC15',
        shape: 'kanji-stamp',
        text: 'HAHAHA!',
      });
      this.spawnFloatingText(f.x, f.y - 118, "WOULDN'T IT BE FUNNY?! +10 HP", '#FACC15');
    } else if (f.characterId === 'yuki') {
      soundEngine.playBlackFlash();
      this.shakeAmount = Math.max(this.shakeAmount, 12);
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        moveId: 'garuda-launch',
        kind: 'repel-blast',
        x: f.x + f.facing * 24,
        y: f.y - 52,
        vx: f.facing * 860,
        vy: 0,
        radius: 30,
        damage: 28,
        guardBreak: true,
        hitstun: 0.72,
        knockbackX: 520,
        knockbackY: -220,
        life: 0.75,
        maxLife: 0.75,
        color: '#F59E0B',
        accentColor: '#EC4899',
        multiHitTick: 0,
        hitTargets: new Set(),
      });
      this.spawnFloatingText(f.x, f.y - 102, 'GARUDA LAUNCH!', '#F59E0B');
    } else if (f.characterId === 'geto') {
      f.bloodOrbs = Math.min(4, f.bloodOrbs + 1);
      soundEngine.playGuardBreak();
      this.spawnRing(f.x, f.y - 48, '#7C3AED', 108);
      this.spawnExplosion(f.x + f.facing * 24, f.y - 52, '#7C3AED', '#F59E0B', 14);
      this.spawnFloatingText(f.x, f.y - 100, `CURSE SWARM (${f.bloodOrbs}/4)`, '#C084FC');
      if (this.inMeleeRange(f, foe, 165)) {
        this.applyHit(f, foe, {
          damage: 24,
          hitstun: 0.65,
          knockbackX: 300 * f.facing,
          knockbackY: -180,
          guardBreak: true,
          heavy: false,
          color: '#7C3AED',
          label: 'CURSE SWARM!',
        });
      }
    } else if (f.characterId === 'yorozu') {
      f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.95, color: '#C084FC' });
      f.invulnTimer = 0.28;
      f.vx = f.facing * 880;
      f.vy = -180;
      soundEngine.playDash();
      this.spawnRing(f.x, f.y - 48, '#C084FC', 84);
      this.spawnFloatingText(f.x, f.y - 98, 'METAL WING GLIDE!', '#E2E8F0');
    } else if (f.characterId === 'kusakabe') {
      f.activeAction = {
        type: 'special',
        elapsed: 0,
        windup: 0,
        duration: 0.62,
        hasHit: false,
        multiHitCount: 0,
        counterActive: true,
      };
      soundEngine.playSlash();
      this.spawnRing(f.x, f.y - 48, '#38BDF8', 96);
      this.spawnFloatingText(f.x, f.y - 98, 'SIMPLE DOMAIN!', '#38BDF8');
    } else {
      // Mechamaru & Locust — rapid offensive flash dash
      f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.9, color: cfg.primaryColor });
      f.vx = f.facing * 860;
      f.invulnTimer = 0.24;
      f.activeAction = {
        type: 'special',
        elapsed: 0,
        windup: 0.04,
        duration: 0.22,
        hasHit: false,
        multiHitCount: 0,
      };
      soundEngine.playSlash();
    }
  }

  private startM1(f: FighterState, inp: InputFlags) {
    const step = f.m1Step;
    const isRyu = f.characterId === 'ryu';
    const totalSteps = isRyu ? 3 : 4;
    const isFinal = step === totalSteps - 1;
    const isAirborne = !f.grounded && Math.abs(f.y - GROUND_Y) > 44;
    const isNaoyaBase = f.characterId === 'naoya' && !f.awakened;
    const isUppercut = !isNaoyaBase && isFinal && inp.up && f.grounded;
    // Air combos! First 3 air hits juggle cleanly; final hit (or Down+M1 or 3+ air hits) triggers Air Downslam!
    const isDownslam = !isNaoyaBase && isAirborne && (isFinal || inp.down || f.airComboHits >= 3);

    f.m1ResetTimer = 0.9;
    const isMahitoBlade = f.characterId === 'mahito' && f.mahitoForm === 'blade';
    f.m1Cooldown = isFinal ? (isMahitoBlade ? 0.34 : 0.4) : isMahitoBlade ? 0.16 : 0.2;
    f.m1Step = (step + 1) % totalSteps;

    f.vx = f.facing * (isAirborne ? 135 : isFinal ? 235 : 155);

    f.activeAction = {
      type: isUppercut ? 'uppercut' : isDownslam ? 'downslam' : 'm1',
      elapsed: 0,
      windup: isFinal ? 0.08 : isMahitoBlade ? 0.035 : 0.045,
      duration: isFinal ? 0.26 : isMahitoBlade ? 0.15 : 0.18,
      hasHit: false,
      multiHitCount: 0,
    };
  }

  private startMove(
    f: FighterState,
    foe: FighterState,
    index: 0 | 1 | 2 | 3,
    move: MoveDefinition,
    inp: InputFlags
  ) {
    f.m1Step = 0;

    // Heian Era Sukuna Chant Sequence: click 1 → 3 → 2 → 1 → R for 200 DMG World Cutting Slash!
    if (f.characterId === 'heian_sukuna') {
      const seq: Array<0 | 1 | 2 | 3> = [0, 2, 1, 0]; // Keys: 1, 3, 2, 1
      const wcsDmg = f.superAwakened ? 360 : f.awakened ? 280 : 200;
      const wcsLabel = f.superAwakened ? 'CALAMITY APEX' : f.awakened ? 'TRUE FORM' : 'WORLD CUTTING SLASH';
      const chantLines = [
        'CHANT 1/4: "SCALE OF THE DRAGON!"',
        'CHANT 2/4: "RECOIL!"',
        'CHANT 3/4: "TWIN METEORS!"',
        `CHANT COMPLETE! PRESS [R] FOR ${wcsLabel} (${wcsDmg} DMG)!`,
      ];
      const curStep = f.heianChantStep ?? 0;
      if (curStep < 4 && index === seq[curStep]) {
        const nextStep = curStep + 1;
        f.heianChantStep = nextStep;
        f.heianChantTimer = nextStep >= 4 ? 18 : 14;
        const chantCol = nextStep >= 4 ? '#FACC15' : nextStep === 3 ? '#F97316' : '#DC2626';
        this.spawnRing(f.x, f.y - 60, chantCol, nextStep >= 4 ? 150 : 88 + nextStep * 14);
        this.spawnFloatingText(f.x, f.y - 122, chantLines[nextStep - 1], chantCol);
        this.triggerCallout(chantLines[nextStep - 1], chantCol, nextStep >= 4 ? 2.4 : 1.25);
        // Shorten cooldowns slightly on chant combo flow so 1-3-2-1 feels super snappy!
        if (nextStep === 3 && f.cooldowns[0] > 0.6) f.cooldowns[0] = 0.6;
        if (nextStep >= 4) {
          soundEngine.playBlackFlash?.();
          f.specialCooldown = 0;
        }
      }
    }

    // Handle multi-use (USE TWICE / USE THRICE / USE 4X) follow-up press
    if (f.multiUseSlot && f.multiUseSlot.index === index && f.multiUseSlot.remaining > 0) {
      f.multiUseSlot.remaining -= 1;
      if (f.multiUseSlot.remaining <= 0) {
        f.cooldowns[index] = move.cooldown;
        f.multiUseSlot = null;
      } else {
        f.multiUseSlot.timer = 2.1;
      }

      if (move.directional) {
        if (inp.left) f.facing = -1;
        else if (inp.right) f.facing = 1;
      } else {
        f.facing = foe.x >= f.x ? 1 : -1;
      }

      const customDefFollow = this.getCustomMoveDef(f, index);
      if (customDefFollow?.recipe?.enabled) {
        this.executeCustomMove(f, foe, index, move, customDefFollow.recipe, true);
        return;
      }

      f.activeAction = {
        type: 'move',
        moveId: move.id,
        moveIndex: index,
        moveKind: move.kind,
        elapsed: 0,
        windup: Math.max(0.05, move.windup * 0.75),
        duration: move.duration,
        hasHit: false,
        multiHitCount: 0,
      };
      return;
    }

    // Intercept from-scratch Custom Move Recipe BEFORE any built-in move logic
    const customDef = this.getCustomMoveDef(f, index);
    if (customDef?.recipe?.enabled) {
      if (move.directional) {
        if (inp.left) f.facing = -1;
        else if (inp.right) f.facing = 1;
        else f.facing = foe.x >= f.x ? 1 : -1;
      } else {
        f.facing = foe.x >= f.x ? 1 : -1;
      }
      const hasBfStep = customDef.recipe.steps && customDef.recipe.steps.length > 0
        ? customDef.recipe.steps.some((s) => s.status === 'black-flash-chain')
        : customDef.recipe.status === 'black-flash-chain';
      if (hasBfStep) {
        f.multiUseSlot = {
          index,
          remaining: 3,
          timer: 2.2,
          moveId: move.id,
          label: 'USE 4X',
        };
      } else {
        f.cooldowns[index] = move.cooldown;
      }
      this.executeCustomMove(f, foe, index, move, customDef.recipe, false);
      return;
    }

    // Ryu Heat Vent synergy: Granite Blast always fires, and adds Heat (press R to vent for bonus output!)
    if (move.useTwice && (move.maxUses ?? 2) > 1 && move.kind !== 'divergent-hit') {
      f.multiUseSlot = {
        index,
        remaining: (move.maxUses ?? 2) - 1,
        timer: 2.2,
        moveId: move.id,
        label: move.tag || 'USE AGAIN',
      };
    } else {
      f.cooldowns[index] = move.cooldown;
    }

    if (f.characterId === 'ryu' && (move.id === 'granite-blast' || move.id === 'max-granite-blast')) {
      f.passiveCharge = Math.min(100, f.passiveCharge + (move.id === 'max-granite-blast' ? 20 : 28));
      if (!f.awakened && f.passiveCharge >= 90) {
        this.spawnFloatingText(f.x, f.y - 98, 'MAX HEAT! PRESS R TO VENT', '#38BDF8');
      }
    }

    if (move.directional) {
      if (inp.left) f.facing = -1;
      else if (inp.right) f.facing = 1;
      else f.facing = foe.x >= f.x ? 1 : -1;
    }

    // Choso: Piercing Blood / Slicing Exorcism consumes 1 Blood Orb for faster windup & pressure!
    const chosoOrbBoost =
      f.characterId === 'choso' &&
      (move.id === 'choso-piercing-blood' || move.id === 'slicing-exorcism') &&
      f.bloodOrbs > 0;
    if (chosoOrbBoost) {
      f.bloodOrbs -= 1;
      this.spawnFloatingText(f.x, f.y - 98, 'CONVERGED ORB!', '#DC2626');
    }

    // Yuta: Rika moves manifest Rika behind Yuta
    if (
      f.characterId === 'yuta' &&
      (move.id === 'revolve' ||
        move.id === 'rika-crush' ||
        move.id === 'elbow-rush' ||
        move.id === 'pure-love-beam')
    ) {
      f.rikaTimer = Math.max(f.rikaTimer, 4.5);
    }

    soundEngine.playMoveVoice(f.characterId, move.id);

    if ((move.id === 'crushing-blow' || move.id === 'climax-jumping') && f.grounded) {
      f.vy = move.id === 'climax-jumping' ? -520 : -440;
      f.vx = f.facing * (move.id === 'climax-jumping' ? 280 : 240);
      f.grounded = false;
      this.spawnDust(f.x, GROUND_Y, 8);
    }

    f.activeAction = {
      type: 'move',
      moveId: move.id,
      moveIndex: index,
      moveKind: move.kind,
      elapsed: 0,
      windup: chosoOrbBoost ? move.windup * 0.65 : move.windup,
      duration: move.duration,
      hasHit: false,
      multiHitCount: 0,
      counterActive: move.kind === 'counter',
      isHoldCharging: Boolean(move.holdable && inp.moveHeld[index]),
      holdTime: chosoOrbBoost ? 0.32 : 0,
    };
  }

  private processActiveAction(f: FighterState, foe: FighterState, inp: InputFlags, dt: number) {
    const act = f.activeAction!;
    const cfg = CHARACTERS[f.characterId];

    // Hold-skill charging (Ryu Granite Blast pompadour cannon, Choso Piercing Blood, Mechamaru Ultra Cannon, Nanami Blunt Cut)
    if (act.type === 'move' && act.moveIndex !== undefined && act.isHoldCharging) {
      const idx = act.moveIndex;
      act.holdTime = (act.holdTime || 0) + dt;
      f.vx *= 0.75;
      const isRyuBeam = f.characterId === 'ryu' && (act.moveId === 'granite-blast' || act.moveId === 'max-granite-blast');
      const chargeX = isRyuBeam ? f.x + f.facing * 24 : f.x;
      const chargeY = isRyuBeam ? f.y - 92 : f.y - 50;
      if (Math.random() < (isRyuBeam ? 0.75 : 0.45)) {
        const moves = this.getActiveMoves(f);
        const sx = chargeX + (Math.random() - 0.5) * 85;
        const sy = chargeY + (Math.random() - 0.5) * 70;
        this.particles.push({
          x: sx,
          y: sy,
          vx: (chargeX - sx) * 4.2,
          vy: (chargeY - sy) * 4.2,
          size: isRyuBeam ? 4.5 : 3.5,
          life: 0.22,
          maxLife: 0.22,
          color: Math.random() < 0.35 ? '#FFFFFF' : moves[idx].color,
          shape: 'spark',
        });
      }
      if (!inp.moveHeld[idx] || act.holdTime >= (isRyuBeam ? 0.78 : 0.58)) {
        act.isHoldCharging = false;
        act.elapsed = act.windup; // Fire immediately on release!
      } else {
        return;
      }
    }

    act.elapsed += dt;

    if (
      act.type === 'dash' ||
      act.type === 'special' ||
      act.moveKind === 'rapid-rush' ||
      act.moveKind === 'blitz-tackle' ||
      act.moveKind === 'multi-strike'
    ) {
      if (Math.random() < 0.6) {
        f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.6, color: cfg.primaryColor });
      }
    }

    if (act.type === 'dash') {
      // JJS Front Dash Punch opener when dashing forward into opponent!
      const dashingForward = f.vx * f.facing > 120;
      if (dashingForward && !act.hasHit && act.elapsed >= 0.04 && this.inMeleeRange(f, foe, 94)) {
        act.hasHit = true;
        f.vx *= 0.25;
        soundEngine.playHit(false);
        this.applyHit(f, foe, {
          damage: 6,
          hitstun: 0.48,
          knockbackX: 85 * f.facing,
          knockbackY: 0,
          guardBreak: false,
          heavy: false,
          color: cfg.primaryColor,
          label: 'FRONT DASH',
        });
      }
      if (act.elapsed >= act.duration) {
        f.activeAction = null;
        f.vx *= 0.35;
      }
      return;
    }

    if (act.type === 'awakening') {
      f.vx = 0;
      if (act.elapsed >= act.duration) f.activeAction = null;
      return;
    }

    if (act.type === 'emote') {
      const anyCancelInput =
        inp.left ||
        inp.right ||
        inp.jumpPressed ||
        inp.block ||
        inp.m1Pressed ||
        inp.dashPressed ||
        inp.specialPressed ||
        inp.awakenPressed ||
        inp.movePressed.some(Boolean);
      if (anyCancelInput || act.elapsed >= act.duration) {
        f.activeAction = null;
        return;
      }
      f.vx *= Math.pow(0.05, dt);
      return;
    }

    if (act.type === 'special') {
      if (f.characterId === 'yuji' && !act.hasHit && act.elapsed >= act.windup) {
        if (this.inMeleeRange(f, foe, 128)) {
          act.hasHit = true;
          this.triggerBlackFlash(f, foe, 16);
        }
      } else if (
        (f.characterId === 'sukuna' ||
          f.characterId === 'mahito' ||
          f.characterId === 'mechamaru' ||
          f.characterId === 'locust') &&
        !act.hasHit &&
        act.elapsed >= act.windup
      ) {
        if (this.inMeleeRange(f, foe, 132)) {
          act.hasHit = true;
          soundEngine.playSlash();
          this.applyHit(f, foe, {
            damage: 10,
            hitstun: 0.5,
            knockbackX: 220 * f.facing,
            knockbackY: -120,
            guardBreak: false,
            heavy: false,
            color: cfg.primaryColor,
            label: cfg.specialName.toUpperCase(),
          });
        }
      }
      if (act.elapsed >= act.duration) f.activeAction = null;
      return;
    }

    if (act.type === 'm1' || act.type === 'uppercut' || act.type === 'downslam') {
      if (act.elapsed > act.windup + 0.03) {
        const moves = this.getActiveMoves(f);
        const buf = this.buffers[f.slot];
        for (let i = 0; i < 4; i++) {
          const isMultiFollow = f.multiUseSlot?.index === i && f.multiUseSlot.remaining > 0;
          if ((inp.movePressed[i] || buf.move[i] > 0) && (f.cooldowns[i] <= 0 || isMultiFollow)) {
            buf.move[i] = 0;
            this.startMove(f, foe, i as 0 | 1 | 2 | 3, moves[i], inp);
            return;
          }
        }
        if (inp.specialPressed && f.specialCooldown <= 0 && (f.characterId === 'yuji' || f.characterId === 'todo' || f.characterId === 'naoya')) {
          this.startSpecial(f, foe);
          return;
        }
      }

      if (!act.hasHit && act.elapsed >= act.windup) {
        const isFinal = f.m1Step === 0;

        // Ryu JJS Passive: 3rd M1 fires a 270px Cursed Energy Discharge Ray!
        if (
          f.characterId === 'ryu' &&
          act.type === 'm1' &&
          isFinal &&
          (f.awakened || f.passiveCharge < 90)
        ) {
          act.hasHit = true;
          f.passiveCharge = Math.min(100, f.passiveCharge + 14);
          soundEngine.playHit(true);
          this.projectiles.push({
            id: this.nextProjId++,
            ownerSlot: f.slot,
            moveId: 'ryu-m1-ray',
            kind: 'beam-ray',
            x: f.x + f.facing * 24,
            y: f.y - 92,
            vx: 0,
            vy: 0,
            originX: f.x + f.facing * 24,
            originY: f.y - 92,
            beamDir: f.facing,
            beamLength: 360,
            radius: 24,
            damage: cfg.m1Damage * 2.5,
            guardBreak: f.awakened,
            hitstun: 0.62,
            knockbackX: 460,
            knockbackY: 0,
            life: 0.26,
            maxLife: 0.26,
            color: '#38BDF8',
            accentColor: '#E0F2FE',
            multiHitTick: 0,
            hitTargets: new Set(),
          });
        } else if (
          this.inMeleeRange(
            f,
            foe,
            this.isGiantFighter(f)
              ? 172
              : (f.characterId === 'toji' && (f.tojiWeapon || 'katana') === 'katana') ||
                f.characterId === 'maki' ||
                f.characterId === 'kusakabe' ||
                f.characterId === 'geto' ||
                f.characterId === 'yorozu'
              ? 130
              : 114
          )
        ) {
          act.hasHit = true;
          const isGiant = this.isGiantFighter(f);
          if (isGiant) {
            this.spawnDust(f.x + f.facing * 45, GROUND_Y, 6);
            this.shakeAmount = Math.max(this.shakeAmount, 4);
          }
          const isAirHit = !f.grounded && Math.abs(f.y - GROUND_Y) > 44;

          if (act.type === 'uppercut') {
            if (f.characterId === 'nanami' && foe.critMarkedTimer > 0 && !foe.blocking) {
              this.triggerBlackFlash(f, foe, cfg.m1Damage + 22);
            } else {
              this.applyHit(f, foe, {
                damage: cfg.m1Damage + 6 + (isGiant ? 6 : 0),
                hitstun: 0.78,
                knockbackX: 95 * f.facing,
                knockbackY: -590,
                guardBreak: false,
                heavy: true,
                color: cfg.primaryColor,
                label: 'UPPERCUT',
              });
            }
          } else if (act.type === 'downslam') {
            foe.airHangTimer = 0;
            this.applyHit(f, foe, {
              damage: cfg.m1Damage + 8 + (isGiant ? 6 : 0),
              hitstun: 0.72,
              knockbackX: 160 * f.facing,
              knockbackY: 660,
              guardBreak: true,
              heavy: true,
              color: cfg.primaryColor,
              label: 'AIR DOWNSLAM',
            });
          } else if (isAirHit && !foe.grounded && f.airComboHits < 3) {
            // Brief JJS Air Combo sustain (max 3 hits) without lifting upward
            f.airComboHits += 1;
            f.airHangTimer = 0.16;
            f.vy = Math.min(Math.max(f.vy, -10), 25);
            foe.airHangTimer = 0.18;
            this.applyHit(f, foe, {
              damage: cfg.m1Damage + 1.5 + (isGiant ? 4 : 0),
              hitstun: 0.58,
              knockbackX: 65 * f.facing,
              knockbackY: -90,
              guardBreak: false,
              heavy: false,
              color: cfg.primaryColor,
              label: f.airComboHits > 1 ? `AIR COMBO x${f.airComboHits}` : undefined,
            });
          } else if (f.characterId === 'nanami' && isFinal && foe.critMarkedTimer > 0 && !foe.blocking) {
            this.triggerBlackFlash(f, foe, cfg.m1Damage + 22);
          } else {
            const isNaoyaFinisher = f.characterId === 'naoya' && isFinal;
            const isMahitoClub = f.characterId === 'mahito' && f.mahitoForm === 'club';
            const isTojiPlayful = f.characterId === 'toji' && f.tojiWeapon === 'playful';
            const isTojiSpear = f.characterId === 'toji' && f.tojiWeapon === 'spear';
            const clubDmgBonus = isMahitoClub ? 3 : 0;
            const clubKbBonus = isMahitoClub || isTojiPlayful ? 1.28 : 1;
            this.applyHit(f, foe, {
              damage: (isFinal ? cfg.m1Damage + 5 : cfg.m1Damage) + clubDmgBonus + (isGiant ? 6 : 0),
              hitstun: isFinal ? 0.55 : 0.44,
              knockbackX: (isNaoyaFinisher ? 180 : isFinal ? 460 : 85) * clubKbBonus * f.facing,
              knockbackY: 0,
              guardBreak: Boolean(isTojiSpear && isFinal),
              heavy: isFinal && !isNaoyaFinisher,
              projectionGain: f.characterId === 'naoya' ? (isFinal ? 36 : 12) : 0,
              color: cfg.primaryColor,
              label: isNaoyaFinisher ? 'PROJECTION PALM' : undefined,
            });
          }
        }
      }
      if (act.elapsed >= act.duration) {
        f.activeAction = null;
      }
      return;
    }

    // Yuji Feint & Todo Boogie Woogie can cancel mid-move windup/recovery just like JJS!
    if (
      act.type === 'move' &&
      inp.specialPressed &&
      f.specialCooldown <= 0 &&
      (f.characterId === 'yuji' || f.characterId === 'todo')
    ) {
      this.startSpecial(f, foe);
      return;
    }

    if (act.type === 'move' && act.moveIndex !== undefined) {
      const moves = this.getActiveMoves(f);
      const move = moves[act.moveIndex];
      this.processMoveAction(f, foe, move, act, inp);
      if (act.elapsed >= act.duration) {
        f.activeAction = null;
      }
    }
  }

  private processMoveAction(
    f: FighterState,
    foe: FighterState,
    move: MoveDefinition,
    act: NonNullable<FighterState['activeAction']>,
    inp: InputFlags
  ) {
    const kind = move.kind;
    const holdBoost = 1 + Math.min(0.45, (act.holdTime || 0) * 0.8);

    if (kind === 'rapid-rush' || kind === 'combo-rush' || kind === 'blitz-tackle' || kind === 'swarm-bite') {
      if (act.elapsed >= act.windup) {
        const isSukunaRush = move.id === 'rush' || move.id === 'vessel-rush';
        const isGojoFlurry = move.id === 'rapid-punches';
        const isHakariRush = move.id === 'lucky-rushdown' || move.id === 'overwhelming-luck';
        if (isGojoFlurry && act.multiHitCount === 0 && Math.abs(foe.x - f.x) <= 290) {
          f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.9, color: '#38BDF8' });
          const dest = Math.max(STAGE_LEFT + 35, Math.min(STAGE_RIGHT - 35, foe.x - f.facing * 52));
          f.x = dest;
          f.y = foe.y;
          f.grounded = f.y >= GROUND_Y;
          this.spawnRing(f.x, f.y - 48, '#38BDF8', 68);
        }
        f.vx = f.facing * (isSukunaRush ? 880 : kind === 'blitz-tackle' || kind === 'swarm-bite' ? 720 : isHakariRush ? 540 : 420);
        const totalHits = kind === 'rapid-rush' ? 5 : 3;
        const interval = (act.duration - act.windup) / totalHits;
        const expectedHits = Math.min(totalHits, Math.floor((act.elapsed - act.windup) / interval) + 1);
        if (act.multiHitCount < expectedHits) {
          act.multiHitCount++;
          // Spawn JJS slash/punch/cut streaks on every rush beat
          if (isSukunaRush || move.id === 'feral-blitz' || move.id === 'flash-freezing') {
            const ang = (Math.random() - 0.5) * 2.2;
            const cx = foe.x + (Math.random() - 0.5) * 36;
            const cy = foe.y - 48 + (Math.random() - 0.5) * 32;
            this.particles.push({
              x: cx - Math.cos(ang) * 42,
              y: cy - Math.sin(ang) * 42,
              endX: cx + Math.cos(ang) * 42,
              endY: cy + Math.sin(ang) * 42,
              vx: 0,
              vy: 0,
              size: 4,
              life: 0.22,
              maxLife: 0.22,
              color: move.id === 'flash-freezing' ? '#F59E0B' : move.color,
              shape: 'cut-line',
            });
          } else {
            this.particles.push({
              x: f.x + f.facing * (35 + Math.random() * 25),
              y: f.y - 46 + (Math.random() - 0.5) * 28,
              vx: f.facing * 90,
              vy: 0,
              size: kind === 'blitz-tackle' || kind === 'swarm-bite' ? 46 : 30,
              life: 0.18,
              maxLife: 0.18,
              color: isHakariRush && act.multiHitCount % 2 === 0 ? '#FDE047' : move.color,
              shape: 'slash',
              angle: (Math.random() - 0.5) * 1.4,
            });
          }
          if (this.inMeleeRange(f, foe, isSukunaRush ? Math.max(move.range, 165) : move.range)) {
            const isLast = act.multiHitCount === totalHits;
            if (isSukunaRush && !isLast && !foe.blocking) {
              foe.x = Math.max(STAGE_LEFT + 32, Math.min(STAGE_RIGHT - 32, f.x + f.facing * 46));
              foe.y = f.y;
            }
            if (kind === 'rapid-rush' || kind === 'combo-rush') {
              soundEngine.playHit(isLast);
            } else {
              soundEngine.playSlash();
            }
            if (
              (move.id === 'great-serpent' ||
                kind === 'swarm-bite' ||
                move.id === 'festering-life-blade' ||
                move.id === 'directed-poison') &&
              isLast
            ) {
              foe.poisonTimer = Math.max(foe.poisonTimer, move.id === 'directed-poison' ? 5.5 : 3.8);
              if (move.id === 'directed-poison') {
                f.hp = Math.min(f.maxHp, f.hp + 5);
              }
              this.spawnFloatingText(
                foe.x,
                foe.y - 104,
                move.id === 'directed-poison' ? 'DIRECTED POISON!' : 'CURSED POISON!',
                '#84CC16'
              );
            }
            if (f.characterId === 'jogo' && isLast) {
              foe.burnTimer = Math.max(foe.burnTimer || 0, 4.0);
            }
            if (move.id === 'flash-freezing' && isLast && !foe.blocking) {
              foe.framedTimer = Math.max(foe.framedTimer, 1.35);
              foe.frozenBy = 'naoya';
              this.particles.push({
                x: foe.x,
                y: foe.y - 50,
                vx: 0,
                vy: 0,
                size: 34,
                life: 0.45,
                maxLife: 0.45,
                color: '#F59E0B',
                shape: 'manga-frame',
              });
            }
            this.applyHit(f, foe, {
              damage: move.damage / totalHits,
              hitstun: isLast ? move.hitstun : 0.38,
              knockbackX: (isLast ? move.knockbackX : isGojoFlurry ? 25 : isSukunaRush ? 220 : 90) * f.facing,
              knockbackY: isLast ? move.knockbackY : 0,
              guardBreak: isLast && move.guardBreak,
              unblockable: move.unblockable,
              heavy: isLast,
              projectionGain:
                f.characterId === 'naoya' ? (move.id === 'flash-freezing' && isLast ? 100 : 14) : 0,
              color: move.color,
              label: isLast ? move.name.toUpperCase() : undefined,
            });
          }
        }
      }
      return;
    }

    if (!act.hasHit && act.elapsed >= act.windup) {
      act.hasHit = true;

      if (f.characterId === 'inumaki') {
        const strainGain = f.awakened ? 14 : 22;
        f.passiveCharge = Math.min(100, f.passiveCharge + strainGain);
        if (f.passiveCharge >= 95 && f.hp > 6) {
          f.hp = Math.max(1, f.hp - 4);
          this.spawnFloatingText(f.x, f.y - 104, 'THROAT STRAIN -4', '#F43F5E');
        }
      }

      if (kind === 'domain-cast') {
        this.openDomainFromMove(f, foe, move);
        return;
      }

      if (
        kind === 'pull-orb' ||
        kind === 'repel-blast' ||
        kind === 'volley' ||
        kind === 'slash-wave' ||
        kind === 'beam' ||
        kind === 'hold-beam' ||
        kind === 'world-slash' ||
        kind === 'fuga-arrow' ||
        kind === 'crush-doors' ||
        kind === 'target-swarm' ||
        kind === 'target-pull' ||
        kind === 'supernova-burst' ||
        kind === 'meteor-drop'
      ) {
        this.spawnMoveProjectile(f, foe, move, holdBoost);
        return;
      }

      if (kind === 'speech-freeze') {
        soundEngine.playGuardBreak();
        this.spawnRing(f.x, f.y - 58, '#A855F7', 85);
        this.spawnRing(foe.x, foe.y - 48, move.color, 115);
        this.spawnRing(foe.x, foe.y - 48, '#FFFFFF', 75);
        this.particles.push({
          x: foe.x,
          y: foe.y - 98,
          vx: 0,
          vy: -16,
          size: 36,
          life: 0.72,
          maxLife: 0.72,
          color: '#E879F9',
          shape: 'kanji-stamp',
          text: '止',
        });
        if (Math.abs(foe.x - f.x) <= move.range) {
          foe.vx = 0;
          foe.vy = 0;
          foe.framedTimer = Math.max(foe.framedTimer, move.hitstun * 0.75);
          foe.frozenBy = 'inumaki';
          foe.airHangTimer = Math.max(foe.airHangTimer, move.hitstun * 0.7);
          this.applyHit(f, foe, {
            damage: move.damage,
            hitstun: move.hitstun,
            knockbackX: 0,
            knockbackY: 0,
            guardBreak: move.guardBreak,
            unblockable: move.unblockable,
            heavy: true,
            color: move.color,
            label: move.name.toUpperCase(),
          });
          foe.vx = 0;
          foe.vy = 0;
        }
        return;
      }

      if (kind === 'sky-break') {
        soundEngine.playGuardBreak();
        if (move.id === 'final-punchline') {
          f.hp = Math.min(f.maxHp, f.hp + 14);
          this.triggerCallout('THE ULTIMATE PUNCHLINE!!', '#FACC15', 1.6);
          this.particles.push({
            x: f.x,
            y: f.y - 104,
            vx: 0,
            vy: -30,
            size: 34,
            life: 0.6,
            maxLife: 0.6,
            color: '#FACC15',
            shape: 'kanji-stamp',
            text: 'ENCORE!!',
          });
        }
        if (move.id === 'die-speech') {
          soundEngine.playBlackFlash();
          this.blackFlashInvertTimer = 0.16;
          this.hitstopTimer = 0.14;
          this.shakeAmount = 26;
          this.triggerCallout('CURSED SPEECH: "...DIE!"', '#E879F9', 1.7);
          const tx = foe.x;
          const ty = foe.y - 54;
          this.spawnRing(tx, ty, '#9333EA', 210);
          this.spawnRing(tx, ty, '#F43F5E', 145);
          this.spawnRing(tx, ty, '#FFFFFF', 90);
          this.spawnExplosion(tx, ty, '#9333EA', '#F43F5E', 32);
          this.particles.push({
            x: tx,
            y: ty - 48,
            vx: 0,
            vy: -18,
            size: 46,
            life: 0.85,
            maxLife: 0.85,
            color: '#E879F9',
            shape: 'kanji-stamp',
            text: '死',
          });
          for (let g = 0; g < 10; g++) {
            const ang = (g * Math.PI * 2) / 10 + 0.15;
            this.particles.push({
              x: tx,
              y: ty,
              endX: tx + Math.cos(ang) * 115,
              endY: ty + Math.sin(ang) * 115,
              vx: Math.cos(ang) * 45,
              vy: Math.sin(ang) * 45,
              size: 4.5,
              life: 0.42,
              maxLife: 0.42,
              color: g % 2 === 0 ? '#E879F9' : '#F43F5E',
              shape: 'glass-crack',
            });
          }
          // Canonical Cursed Speech throat recoil
          f.hp = Math.max(1, f.hp - 12);
          this.spawnExplosion(f.x + f.facing * 12, f.y - 68, '#DC2626', '#E879F9', 8);
          if (foe.hp > 0 && Math.abs(foe.x - f.x) <= move.range) {
            if (!foe.activeAction?.counterActive && !foe.hInvulnActive) {
              foe.invulnTimer = 0;
            }
            this.applyHit(f, foe, {
              damage: Math.max(999, foe.hp + 50),
              hitstun: move.hitstun,
              knockbackX: move.knockbackX * (foe.x >= f.x ? 1 : -1),
              knockbackY: move.knockbackY,
              guardBreak: true,
              unblockable: true,
              heavy: true,
              color: '#9333EA',
              label: '"...DIE!" — EXECUTED!',
            });
          }
          return;
        }
        if (move.id === 'glacial-shatter' && Math.abs(foe.x - f.x) <= move.range) {
          foe.framedTimer = Math.max(foe.framedTimer, 0.9);
          foe.frozenBy = 'uraume';
          for (let ic = 0; ic < 8; ic++) {
            this.particles.push({
              x: foe.x + (Math.random() - 0.5) * 44,
              y: foe.y - 48 + (Math.random() - 0.5) * 40,
              vx: (Math.random() - 0.5) * 260,
              vy: -90 - Math.random() * 140,
              size: 9,
              life: 0.5,
              maxLife: 0.5,
              color: '#E0F2FE',
              shape: 'ice-crystal',
              gravity: 340,
            });
          }
        }
        if (move.id === 'final-dessert') {
          f.hp = Math.min(f.maxHp, f.hp + 16);
          soundEngine.playBlackFlash();
          this.shakeAmount = Math.max(this.shakeAmount, 22);
          this.triggerCallout('EVERY LAST DROP!!', '#38BDF8', 1.6);
          this.spawnRing(f.x, f.y - 60, '#38BDF8', 240);
          this.spawnRing(f.x, f.y - 60, '#FFFFFF', 150);
          this.spawnExplosion(f.x, f.y - 60, '#38BDF8', '#FFFFFF', 28);
          this.spawnDebris(f.x, GROUND_Y, 0, 14, '#38BDF8');
          // Twin sky-splitting Granite cannon rays in both directions!
          for (const rayDir of [-1, 1] as const) {
            this.projectiles.push({
              id: this.nextProjId++,
              ownerSlot: f.slot,
              moveId: 'granite-blast',
              kind: 'beam-ray',
              x: f.x + rayDir * 16,
              y: f.y - 76,
              vx: 0,
              vy: 0,
              originX: f.x + rayDir * 16,
              originY: f.y - 76,
              beamDir: rayDir,
              beamLength: 560,
              radius: 52,
              damage: 0,
              guardBreak: true,
              unblockable: true,
              hitstun: 0.5,
              knockbackX: 300,
              knockbackY: -120,
              life: 1.85,
              maxLife: 1.85,
              color: '#38BDF8',
              accentColor: '#FFFFFF',
              multiHitTick: 0,
              hitTargets: new Set([foe.slot]),
            });
          }
          if (Math.abs(foe.x - f.x) <= move.range) {
            this.applyHit(f, foe, {
              damage: move.damage,
              hitstun: move.hitstun,
              knockbackX: move.knockbackX * (foe.x >= f.x ? 1 : -1),
              knockbackY: move.knockbackY,
              guardBreak: true,
              unblockable: true,
              heavy: true,
              color: '#38BDF8',
              label: 'EVERY LAST DROP +16 HP!',
            });
          }
          return;
        }
        const blastX = f.x + f.facing * 72;
        this.spawnRing(blastX, f.y - 52, move.color, 125);
        this.spawnRing(blastX, f.y - 52, '#FFFFFF', 74);
        this.spawnExplosion(blastX, f.y - 52, move.color, move.accentColor, 18);
        for (let g = 0; g < 6; g++) {
          const ang = (g * Math.PI) / 3 + 0.2;
          this.particles.push({
            x: blastX,
            y: f.y - 52,
            endX: blastX + Math.cos(ang) * 76,
            endY: f.y - 52 + Math.sin(ang) * 76,
            vx: Math.cos(ang) * 35,
            vy: Math.sin(ang) * 35,
            size: 3.5,
            life: 0.32,
            maxLife: 0.32,
            color: move.color,
            shape: 'glass-crack',
          });
        }
        if (this.inMeleeRange(f, foe, move.range)) {
          this.applyHit(f, foe, {
            damage: move.damage,
            hitstun: move.hitstun,
            knockbackX: move.knockbackX * f.facing,
            knockbackY: move.knockbackY,
            guardBreak: move.guardBreak,
            unblockable: move.unblockable,
            heavy: true,
            color: move.color,
            label: move.name.toUpperCase(),
          });
        }
        return;
      }

      if (kind === 'target-slash') {
        f.afterimages.push({ x: f.x, y: f.y, facing: f.facing, alpha: 0.9, color: move.color });
        const destX = Math.max(STAGE_LEFT + 35, Math.min(STAGE_RIGHT - 35, foe.x + (foe.facing === 1 ? -65 : 65)));
        f.x = destX;
        f.y = foe.y;
        f.facing = foe.x >= f.x ? 1 : -1;
        f.grounded = f.y >= GROUND_Y;
        soundEngine.playSlash();
        this.spawnRing(f.x, f.y - 45, move.color, 72);
        this.applyHit(f, foe, {
          damage: move.damage,
          hitstun: move.hitstun,
          knockbackX: move.knockbackX * f.facing,
          knockbackY: move.knockbackY,
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          heavy: true,
          color: move.color,
          label: move.name.toUpperCase(),
        });
        return;
      }

      if (kind === 'multi-strike') {
        f.vx = f.facing * 560;
        const isLastUse = !f.multiUseSlot || f.multiUseSlot.index !== act.moveIndex;
        if (this.inMeleeRange(f, foe, move.range)) {
          soundEngine.playHit(isLastUse);
          this.applyHit(f, foe, {
            damage: move.damage * (isLastUse ? 0.65 : 0.5),
            hitstun: move.hitstun,
            knockbackX: (isLastUse ? move.knockbackX : 130) * f.facing,
            knockbackY: isLastUse ? move.knockbackY : 0,
            guardBreak: isLastUse && move.guardBreak,
            unblockable: move.unblockable,
            heavy: isLastUse,
            projectionGain: f.characterId === 'naoya' ? 28 : 0,
            color: move.color,
            label: isLastUse ? move.name.toUpperCase() : `${move.name.toUpperCase()} CHAIN`,
          });
        }
        return;
      }

      if (kind === 'direction-kick') {
        const dir = inp.left ? -1 : inp.right ? 1 : f.facing;
        f.facing = dir;
        f.vx = dir * 640;
        if (!f.grounded) f.vy = Math.max(f.vy, 60);
        if (this.inMeleeRange(f, foe, move.range)) {
          this.applyHit(f, foe, {
            damage: move.damage,
            hitstun: move.hitstun,
            knockbackX: move.knockbackX * dir,
            knockbackY: move.knockbackY,
            guardBreak: move.guardBreak,
            heavy: true,
            color: move.color,
            label: move.name.toUpperCase(),
          });
        }
        return;
      }

      if (kind === 'hold-slash') {
        f.vx = f.facing * 380;
        soundEngine.playSlash();
        if (this.inMeleeRange(f, foe, move.range)) {
          this.applyHit(f, foe, {
            damage: move.damage * holdBoost,
            hitstun: move.hitstun,
            knockbackX: move.knockbackX * f.facing,
            knockbackY: move.knockbackY,
            guardBreak: move.guardBreak,
            unblockable: move.unblockable || holdBoost > 1.25,
            heavy: true,
            color: move.color,
            label: holdBoost > 1.2 ? `CHARGED ${move.name.toUpperCase()}` : move.name.toUpperCase(),
          });
        }
        return;
      }

      if (kind === 'buff-surge') {
        f.buffTimer = 8;
        if (f.characterId === 'mechamaru') {
          f.passiveCharge = Math.min(100, f.passiveCharge + 45);
        }
        f.vx = f.facing * 320;
        this.spawnRing(f.x, f.y - 45, move.color, 90);
        if (this.inMeleeRange(f, foe, move.range)) {
          this.applyHit(f, foe, {
            damage: move.damage,
            hitstun: move.hitstun,
            knockbackX: move.knockbackX * f.facing,
            knockbackY: move.knockbackY,
            guardBreak: move.guardBreak,
            heavy: true,
            color: move.color,
            label: move.name.toUpperCase(),
          });
        } else {
          this.spawnFloatingText(f.x, f.y - 95, `${move.name.toUpperCase()} ON!`, move.color);
        }
        return;
      }

      if (kind === 'launcher-kick' || kind === 'uppercut-surge') {
        f.vx = f.facing * 260;
        const isTwofold = move.id === 'twofold-kick';
        this.particles.push({
          x: f.x + f.facing * 35,
          y: f.y - 54,
          vx: f.facing * 45,
          vy: -140,
          size: 46,
          life: 0.22,
          maxLife: 0.22,
          color: move.color,
          shape: 'slash',
          angle: f.facing * -0.95,
        });
        if (this.inMeleeRange(f, foe, move.range)) {
          this.applyHit(f, foe, {
            damage: isTwofold ? move.damage * 0.45 : move.damage,
            hitstun: move.hitstun,
            knockbackX: (isTwofold ? 95 : move.knockbackX) * f.facing,
            knockbackY: isTwofold ? -280 : move.knockbackY,
            guardBreak: !isTwofold && move.guardBreak,
            heavy: !isTwofold,
            color: move.color,
            label: isTwofold ? 'TWOFOLD I' : move.name.toUpperCase(),
          });
        }
        return;
      }

      if (kind === 'ground-slam' || kind === 'radial-slashes') {
        f.vx = f.facing * 220;
        if (move.id === 'crushing-blow') {
          f.vy = Math.max(f.vy, 620);
        }
        const isMegaSlam =
          move.id === 'mahoraga-earthquake' || move.id === 'summon-mahoraga' || move.id === 'technique-charge';
        this.craterMarks.push({ x: f.x + f.facing * 42, width: isMegaSlam ? 116 : 72, alpha: 0.84 });
        if (this.craterMarks.length > 14) this.craterMarks.shift();
        this.spawnExplosion(f.x + f.facing * 45, GROUND_Y - 12, move.color, move.accentColor, isMegaSlam ? 30 : 22);
        this.spawnDebris(f.x + f.facing * 40, GROUND_Y, 0, isMegaSlam ? 18 : 12, '#475569');

        if (move.id === 'spike-wrath') {
          for (let sp = -3; sp <= 3; sp++) {
            const sx = f.x + sp * 32;
            this.particles.push({
              x: sx,
              y: GROUND_Y,
              endX: sx + sp * 8,
              endY: GROUND_Y - (88 + (3 - Math.abs(sp)) * 18),
              vx: 0,
              vy: 0,
              size: 7,
              life: 0.36,
              maxLife: 0.36,
              color: sp % 2 === 0 ? '#6366F1' : '#E0E7FF',
              shape: 'cut-line',
            });
          }
        } else if (move.id === 'technique-charge') {
          this.spawnRing(f.x, GROUND_Y - 12, '#38BDF8', 210);
          this.spawnRing(f.x, GROUND_Y - 12, '#FFFFFF', 140);
        }

        // Megumi summons & transforms into Playable Divine General Mahoraga!
        if (move.id === 'summon-mahoraga' && f.characterId === 'megumi') {
          f.mahoragaActive = true;
          f.awakened = true;
          f.awakenedTimer = Math.max(f.awakenedTimer, 20);
          f.awakenedMaxTimer = Math.max(f.awakenedMaxTimer, 20);
          f.hp = Math.min(f.maxHp, f.hp + 38);
          f.cooldowns = [0, 0, 0, 0];
          f.invulnTimer = 0.85;
          soundEngine.playBlackFlash();
          this.hitstopTimer = 0.14;
          this.shakeAmount = 22;
          this.spawnRing(f.x, f.y - 180, '#F59E0B', 280);
          this.triggerCallout('WITH THIS TREASURE, I SUMMON... MAHORAGA!', '#F59E0B', 2.4);
        }

        if (kind === 'radial-slashes') {
          for (let s = 0; s < 6; s++) {
            const ang = (s * Math.PI) / 3;
            this.particles.push({
              x: f.x - Math.cos(ang) * 56,
              y: f.y - 46 - Math.sin(ang) * 42,
              endX: f.x + Math.cos(ang) * 68,
              endY: f.y - 46 + Math.sin(ang) * 52,
              vx: 0,
              vy: 0,
              size: 4.5,
              life: 0.28,
              maxLife: 0.28,
              color: s % 2 === 0 ? move.color : move.accentColor,
              shape: 'cut-line',
            });
          }
        }
        this.shakeAmount = Math.max(this.shakeAmount, isMegaSlam ? 20 : 12);
        if (kind === 'radial-slashes') soundEngine.playSlash();
        if (Math.abs(foe.x - f.x) <= move.range && Math.abs(foe.y - f.y) <= (isMegaSlam ? 185 : 135)) {
          if (
            move.id === 'final-black-flash' ||
            move.id === 'ratio-black-flash' ||
            move.id === 'brothers' ||
            move.id === 'resonance-black-flash'
          ) {
            this.triggerBlackFlash(f, foe, move.damage);
          } else {
            this.applyHit(f, foe, {
              damage: move.damage,
              hitstun: move.hitstun,
              knockbackX: move.knockbackX * f.facing,
              knockbackY: move.knockbackY,
              guardBreak: move.guardBreak,
              unblockable: move.unblockable,
              heavy: true,
              color: move.color,
              label: move.name.toUpperCase(),
            });
          }
        }
        return;
      }

      if (kind === 'divergent-hit') {
        f.vx = f.facing * 320;
        if (this.inMeleeRange(f, foe, move.range)) {
          const isYuji4x = f.characterId === 'yuji';
          const slotIdx: 0 | 1 | 2 | 3 = move.key === '1' ? 0 : move.key === '2' ? 1 : move.key === '4' ? 3 : 2;
          const chainMax = isYuji4x ? 4 : 1;
          this.applyHit(f, foe, {
            damage: move.damage * 0.55,
            hitstun: move.hitstun,
            knockbackX: 120 * f.facing,
            knockbackY: -60,
            guardBreak: f.characterId === 'yuta',
            heavy: true,
            color: f.characterId === 'yuta' ? '#EC4899' : '#38BDF8',
            label: isYuji4x ? 'DIVERGENT FIST (PRESS 3 x4!)' : 'BLACK FLASH READY (PRESS 1!)',
          });
          f.pendingDivergent = {
            timer: isYuji4x ? 1.05 : 0.85,
            damage: move.damage * 0.65,
            x: foe.x,
            y: foe.y - 45,
            color: f.characterId === 'yuta' ? '#EC4899' : '#F43F5E',
            canBlackFlash: true,
            slotIndex: slotIdx,
            chainCount: 0,
            chainMax,
          };
          f.multiUseSlot = {
            index: slotIdx,
            remaining: chainMax,
            timer: isYuji4x ? 1.05 : 0.85,
            moveId: move.id,
            label: isYuji4x ? 'BLACK FLASH x4' : 'BLACK FLASH',
          };
        }
        return;
      }

      if (kind === 'dive-kick') {
        f.vx = f.facing * 600;
        if (f.grounded) {
          f.vy = -90;
          f.grounded = false;
        } else {
          f.vy = Math.max(f.vy, 360);
        }
        if (this.inMeleeRange(f, foe, move.range)) {
          this.applyHit(f, foe, {
            damage: move.damage,
            hitstun: move.hitstun,
            knockbackX: move.knockbackX * f.facing,
            knockbackY: move.knockbackY,
            guardBreak: move.guardBreak,
            unblockable: move.unblockable,
            heavy: true,
            color: move.color,
            label: move.name.toUpperCase(),
          });
        }
        return;
      }

      if (kind === 'cleave-grab') {
        f.vx = f.facing * 420;
        if (this.inMeleeRange(f, foe, move.range)) {
          const missingRatio = 1 - foe.hp / foe.maxHp;
          const scaledDmg = move.damage * (1 + missingRatio * 0.38);
          if (f.characterId === 'ryu' && move.id === 'unsatisfied') {
            f.specialCooldown = Math.max(0, f.specialCooldown - 2);
          }
          // Spawn Sukuna / Executioner spiderweb crosshatch cut lines directly on target!
          for (let c = 0; c < 6; c++) {
            const ang = (c * Math.PI) / 3 + 0.35;
            this.particles.push({
              x: foe.x - Math.cos(ang) * 46,
              y: foe.y - 48 - Math.sin(ang) * 46,
              endX: foe.x + Math.cos(ang) * 46,
              endY: foe.y - 48 + Math.sin(ang) * 46,
              vx: 0,
              vy: 0,
              size: 4.5,
              life: 0.3,
              maxLife: 0.3,
              color: c % 2 === 0 ? move.color : '#FFFFFF',
              shape: 'cut-line',
            });
          }
          soundEngine.playSlash();
          this.applyHit(f, foe, {
            damage: scaledDmg,
            hitstun: move.hitstun,
            knockbackX: move.knockbackX * f.facing,
            knockbackY: move.knockbackY,
            guardBreak: move.guardBreak,
            unblockable: move.unblockable,
            heavy: true,
            color: move.color,
            label: move.name.toUpperCase(),
          });
        }
      }
    } else if (kind === 'launcher-kick' && move.id === 'twofold-kick' && act.multiHitCount === 0 && act.elapsed >= act.windup + 0.13) {
      act.multiHitCount = 1;
      f.vx = f.facing * 320;
      this.particles.push({
        x: f.x + f.facing * 42,
        y: f.y - 62,
        vx: f.facing * 70,
        vy: 80,
        size: 56,
        life: 0.22,
        maxLife: 0.22,
        color: '#38BDF8',
        shape: 'slash',
        angle: f.facing * 0.75,
      });
      if (this.inMeleeRange(f, foe, move.range + 15)) {
        soundEngine.playHit(true);
        this.applyHit(f, foe, {
          damage: move.damage * 0.55,
          hitstun: move.hitstun,
          knockbackX: move.knockbackX * f.facing,
          knockbackY: move.knockbackY,
          guardBreak: move.guardBreak,
          heavy: true,
          color: '#38BDF8',
          label: 'TWOFOLD KICK!',
        });
      }
    }
  }

  private spawnMoveProjectile(f: FighterState, foe: FighterState, move: MoveDefinition, holdBoost = 1) {
    const dir = f.facing;
    if (move.kind === 'pull-orb') {
      soundEngine.playDash();
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        moveId: move.id,
        kind: 'pull-orb',
        x: f.x + dir * 70,
        y: f.y - 52,
        vx: dir * 480,
        vy: 0,
        radius: move.id === 'max-blue' ? 46 : 30,
        damage: move.damage,
        guardBreak: move.guardBreak,
        hitstun: move.hitstun,
        knockbackX: move.knockbackX,
        knockbackY: move.knockbackY,
        life: 0.9,
        maxLife: 0.9,
        color: move.color,
        accentColor: move.accentColor,
        multiHitTick: 0,
        hitTargets: new Set(),
      });
    } else if (move.kind === 'repel-blast') {
      soundEngine.playHit(true);
      const isGroundPitch = move.id === 'mahoraga-ground-pitch';
      const isTruckKun = move.id === 'isekai-truck';
      if (isTruckKun) {
        this.triggerCallout('TRUCK-KUN!!', '#FACC15', 1.2);
      }
      const startX = f.x + dir * (isGroundPitch ? 72 : isTruckKun ? 64 : 55);
      const startY = isGroundPitch ? f.y - 98 : isTruckKun ? GROUND_Y - 46 : f.y - 52;
      let shotVx = dir * (isTruckKun ? 880 : isGroundPitch ? 820 : 760);
      let shotVy = isGroundPitch ? 45 : 0;
      if (f.characterId === 'gojo' && (move.id === 'twin-red' || move.id === 'reversal-red')) {
        const blueOrb = this.projectiles.find((pr) => pr.moveId === 'blue-singularity' && pr.ownerSlot === f.slot);
        if (blueOrb && (blueOrb.x - f.x) * dir >= -90) {
          const dxOrb = blueOrb.x - startX;
          const dyOrb = blueOrb.y - startY;
          const dOrb = Math.hypot(dxOrb, dyOrb) || 1;
          shotVx = (dxOrb / dOrb) * 820;
          shotVy = (dyOrb / dOrb) * 820;
        }
      }
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        moveId: move.id,
        kind: 'repel-blast',
        x: startX,
        y: startY,
        vx: shotVx,
        vy: shotVy,
        radius: isTruckKun ? 48 : isGroundPitch ? 44 : move.id === 'twin-red' || move.id === 'body-repel' ? 32 : 22,
        damage: move.damage,
        guardBreak: move.guardBreak,
        unblockable: move.unblockable,
        hitstun: move.hitstun,
        knockbackX: move.knockbackX,
        knockbackY: move.knockbackY,
        life: isTruckKun ? 1.05 : 0.85,
        maxLife: isTruckKun ? 1.05 : 0.85,
        color: move.color,
        accentColor: move.accentColor,
        multiHitTick: 0,
        hitTargets: new Set(),
      });
    } else if (move.kind === 'volley' || move.kind === 'supernova-burst') {
      soundEngine.playDash();
      const isTripleSentence = move.id === 'confiscation-cut';
      const isHomingBlast =
        move.id === 'second-helping' ||
        move.id === 'cannon-barrage' ||
        move.id === 'pigeon-viola' ||
        move.id === 'centipede-flood' ||
        move.id === 'special-grade-tamamo' ||
        move.id === 'max-nail-barrage' ||
        move.id === 'shikigami-school' ||
        move.id === 'glacier-spears';
      const isBirdFlock = move.id === 'bird-control';
      const extraOrbs = move.kind === 'supernova-burst' ? f.bloodOrbs : 0;
      if (move.kind === 'supernova-burst' && f.bloodOrbs > 0) {
        f.bloodOrbs = 0;
      }
      const count =
        (isTripleSentence
          ? 3
          : move.id === 'max-nail-barrage' || move.id === 'glacier-spears'
          ? 6
          : move.kind === 'supernova-burst' || isHomingBlast
          ? 4
          : 3) + extraOrbs;
      const bonusMult = 1 + extraOrbs * 0.16;
      const projKind =
        move.kind === 'supernova-burst'
          ? 'supernova-orb'
          : isHomingBlast
          ? 'homing-blast'
          : isBirdFlock
          ? 'bird-flock'
          : 'volley';
      for (let i = 0; i < count; i++) {
        const isMechPods = isHomingBlast && f.characterId === 'mechamaru' && f.awakened;
        const startX =
          isHomingBlast && f.characterId === 'ryu'
            ? f.x + dir * 16
            : isMechPods
            ? f.x + dir * 26
            : isTripleSentence
            ? f.x + dir * (44 - i * 48)
            : f.x + dir * (36 + i * 16);
        const startY =
          isHomingBlast && f.characterId === 'ryu'
            ? f.y - 96 - (i % 2) * 10
            : isMechPods
            ? f.y - 178 - (i % 2) * 16
            : isTripleSentence
            ? f.y - 52 + (i - 1) * 10
            : f.y - 54 + (i - count / 2) * 14;
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          moveId: move.id,
          kind: projKind,
          x: startX,
          y: startY,
          vx: dir * (isTripleSentence ? 940 : isHomingBlast ? 540 : 620 + i * 55),
          vy: isTripleSentence ? 0 : isHomingBlast ? -140 + i * 45 : (i - count / 2) * 48,
          homing: isHomingBlast || isBirdFlock,
          radius: isTripleSentence ? 22 : move.kind === 'supernova-burst' ? 19 : isHomingBlast || isBirdFlock ? 16 : 14,
          damage: isTripleSentence ? move.damage / 3 : (move.damage * bonusMult) / Math.max(3, count * 0.75),
          guardBreak: move.guardBreak || extraOrbs >= 2,
          unblockable: move.unblockable,
          hitstun: move.hitstun,
          knockbackX: isTripleSentence ? move.knockbackX / 2.2 : move.knockbackX / 2,
          knockbackY: move.knockbackY,
          life: isHomingBlast || isBirdFlock ? 1.35 : 0.95,
          maxLife: isHomingBlast || isBirdFlock ? 1.35 : 0.95,
          color: move.color,
          accentColor: move.accentColor,
          multiHitTick: 0,
          hitTargets: new Set(),
        });
      }
    } else if (move.kind === 'crush-doors') {
      soundEngine.playGuardBreak();
      const targetX = Math.max(STAGE_LEFT + 40, Math.min(STAGE_RIGHT - 40, foe.x));
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        moveId: move.id,
        kind: 'crush-doors',
        x: targetX,
        y: foe.y - 50,
        vx: 0,
        vy: 0,
        radius: 58,
        damage: move.damage,
        guardBreak: move.guardBreak,
        hitstun: move.hitstun,
        knockbackX: move.knockbackX,
        knockbackY: move.knockbackY,
        life: 0.55,
        maxLife: 0.55,
        color: move.color,
        accentColor: move.accentColor,
        multiHitTick: 0,
        hitTargets: new Set(),
      });
    } else if (move.kind === 'target-swarm') {
      soundEngine.playDash();
      if (move.id === 'nue') {
        const startX = Math.max(STAGE_LEFT + 35, Math.min(STAGE_RIGHT - 35, foe.x - dir * 210));
        const startY = Math.max(120, foe.y - 290);
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          moveId: move.id,
          kind: 'nue-swoop',
          x: startX,
          y: startY,
          vx: dir * 560,
          vy: 760,
          radius: 44,
          damage: move.damage,
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          hitstun: move.hitstun,
          knockbackX: move.knockbackX,
          knockbackY: move.knockbackY,
          life: 0.65,
          maxLife: 0.65,
          color: move.color,
          accentColor: move.accentColor,
          multiHitTick: 0,
          hitTargets: new Set(),
        });
      } else {
        const targetX = Math.max(STAGE_LEFT + 35, Math.min(STAGE_RIGHT - 35, foe.x));
        if (move.id === 'kamutoke') {
          soundEngine.playBlackFlash();
          this.shakeAmount = Math.max(this.shakeAmount, 16);
          for (let b = -1; b <= 1; b++) {
            this.particles.push({
              x: targetX + b * 28,
              y: 120,
              endX: targetX + b * 18,
              endY: GROUND_Y,
              vx: 0,
              vy: 0,
              size: 5.5,
              life: 0.34,
              maxLife: 0.34,
              color: b === 0 ? '#FFFFFF' : '#FDE047',
              shape: 'lightning',
            });
          }
        }
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          moveId: move.id,
          kind: 'target-swarm',
          x: targetX,
          y: foe.y - 46,
          vx: 0,
          vy: 0,
          radius: move.id === 'kamutoke' ? 84 : 64,
          damage: move.damage,
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          hitstun: move.hitstun,
          knockbackX: move.knockbackX,
          knockbackY: move.knockbackY,
          life: 0.6,
          maxLife: 0.6,
          color: move.color,
          accentColor: move.accentColor,
          multiHitTick: 0,
          hitTargets: new Set(),
        });
      }
    } else if (move.kind === 'target-pull') {
      soundEngine.playDash();
      const targetX = Math.max(STAGE_LEFT + 35, Math.min(STAGE_RIGHT - 35, foe.x));
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        moveId: move.id,
        kind: 'target-pull',
        x: targetX,
        y: foe.y - 46,
        vx: 0,
        vy: 0,
        radius: 58,
        damage: move.damage,
        guardBreak: move.guardBreak,
        hitstun: move.hitstun,
        knockbackX: move.knockbackX,
        knockbackY: move.knockbackY,
        life: 0.42,
        maxLife: 0.42,
        color: move.color,
        accentColor: move.accentColor,
        multiHitTick: 0,
        hitTargets: new Set(),
      });
    } else if (move.kind === 'slash-wave' || move.kind === 'world-slash') {
      soundEngine.playSlash();
      const isDismantle = move.id === 'dismantle' || move.id === 'vessel-dismantle' || move.id === 'dismantle-net';
      const waveCount = isDismantle ? 2 : 1;
      for (let w = 0; w < waveCount; w++) {
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          moveId: move.id,
          kind: move.kind,
          x: f.x + dir * (50 + w * 26),
          y: f.y - 52 + (w === 1 ? -14 : 0),
          vx: dir * (move.kind === 'world-slash' ? 1050 : 880),
          vy: w === 1 ? 35 : 0,
          radius: move.kind === 'world-slash' ? 68 : 36,
          damage: move.damage / waveCount,
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          hitstun: move.hitstun,
          knockbackX: move.knockbackX,
          knockbackY: move.knockbackY,
          life: 0.95,
          maxLife: 0.95,
          color: move.color,
          accentColor: move.accentColor,
          multiHitTick: 0,
          hitTargets: new Set(),
        });
      }
    } else if (move.kind === 'beam' || move.kind === 'hold-beam' || move.kind === 'fuga-arrow') {
      soundEngine.playBlackFlash();
      this.shakeAmount = 15;
      let mechaBoost = 1;
      if (f.characterId === 'mechamaru' && f.passiveCharge >= 55) {
        mechaBoost = 1.2;
        f.passiveCharge = Math.max(0, f.passiveCharge - 35);
      }
      const isTravelingProjectile = move.kind === 'fuga-arrow' || move.id === 'hollow-purple';
      if (isTravelingProjectile) {
        const isPurple = move.id === 'hollow-purple';
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          moveId: move.id,
          kind: move.kind === 'fuga-arrow' ? 'fuga-arrow' : 'beam',
          x: f.x + dir * 55,
          y: f.y - 54,
          vx: dir * (isPurple ? 880 : 1120),
          vy: 0,
          radius: (move.kind === 'fuga-arrow' ? 58 : isPurple ? 52 : 44) * (holdBoost > 1.2 || mechaBoost > 1 ? 1.25 : 1),
          damage: move.damage * holdBoost * mechaBoost,
          guardBreak: move.guardBreak,
          unblockable: move.unblockable || holdBoost > 1.25,
          hitstun: move.hitstun,
          knockbackX: move.knockbackX,
          knockbackY: move.knockbackY,
          life: isPurple ? 1.15 : 0.9,
          maxLife: isPurple ? 1.15 : 0.9,
          color: move.color,
          accentColor: move.accentColor,
          multiHitTick: 0,
          hitTargets: new Set(),
        });
      } else if (
        move.id === 'cannon-barrage' ||
        move.id === 'sky-lightning-bolt' ||
        move.id === 'soul-resonance' ||
        move.id === 'subzero-pillar' ||
        move.id === 'sketchbook-drop'
      ) {
        // Colossal Sky-to-Ground Beams descending straight onto the opposite fighter!
        const targetX = Math.max(STAGE_LEFT + 35, Math.min(STAGE_RIGHT - 35, foe.x));
        this.shakeAmount = Math.max(this.shakeAmount, 24);
        this.spawnRing(f.x + dir * 20, f.y - 84, move.color, 110);
        this.spawnExplosion(targetX, GROUND_Y - 30, move.color, move.accentColor, 26);
        this.spawnDebris(targetX, GROUND_Y, 0, 14, move.color);
        this.triggerCallout(`${move.name.toUpperCase()}!`, move.color, 1.4);
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          moveId: move.id,
          kind: 'beam-ray',
          x: targetX,
          y: 0,
          vx: 0,
          vy: 0,
          originX: targetX,
          originY: 0,
          beamDir: dir,
          beamLength: GROUND_Y,
          beamVertical: true,
          radius: 74,
          damage: move.damage,
          guardBreak: true,
          unblockable: true,
          hitstun: move.hitstun,
          knockbackX: move.knockbackX,
          knockbackY: move.knockbackY,
          life: 1.7,
          maxLife: 1.7,
          color: move.color,
          accentColor: move.accentColor,
          multiHitTick: 0,
          hitTargets: new Set(),
        });
      } else {
        const isRyuCannon = f.characterId === 'ryu';
        const isMaxGranite = move.id === 'max-granite-blast';
        const isUzumaki = move.id === 'uzumaki-cannon' || move.id === 'mini-uzumaki';
        const isKenjakuBoost = isUzumaki && f.bloodOrbs > 0 ? 1 + f.bloodOrbs * 0.14 : 1;
        if (isUzumaki) f.bloodOrbs = 0;
        const isEpicRay =
          move.id === 'uzumaki-cannon' ||
          move.id === 'tsunami-beam' ||
          move.id === 'max-frost-calm' ||
          move.id === 'fanta-ocean' ||
          move.id === 'amber-soundwave';
        const isMechGiantCannon = f.characterId === 'mechamaru' && f.awakened;
        const isTrueLove = move.id === 'pure-love-beam';
        const ox = isRyuCannon ? f.x + dir * 24 : isMechGiantCannon ? f.x + dir * 58 : f.x + dir * 32;
        const oy = isRyuCannon ? f.y - 90 : isMechGiantCannon ? f.y - 138 : f.y - 54;
        const isThin = move.id.includes('piercing-blood');
        if (isRyuCannon || isEpicRay) {
          f.vx = -dir * (isMaxGranite || move.id === 'uzumaki-cannon' ? 320 : 210);
          this.shakeAmount = Math.max(this.shakeAmount, isMaxGranite || isEpicRay ? 24 : 18);
          this.spawnRing(ox, oy, move.color, isMaxGranite || isEpicRay ? 145 : 105);
          this.spawnDust(f.x, GROUND_Y, 12);
        }
        const beamLife = isMaxGranite ? 2.45 : isEpicRay ? 1.75 : isRyuCannon ? 1.65 : isTrueLove ? 0.65 : 0.48;
        const baseRadius = isThin ? 20 : isMaxGranite ? 74 : isEpicRay ? 64 : isRyuCannon ? 50 : isTrueLove ? 52 : 36;
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          moveId: move.id,
          kind: 'beam-ray',
          x: ox,
          y: oy,
          vx: 0,
          vy: 0,
          originX: ox,
          originY: oy,
          beamDir: dir,
          beamLength: isRyuCannon || isEpicRay ? 1280 : move.range,
          radius:
            baseRadius *
            (holdBoost > 1.18 || mechaBoost > 1 ? 1.25 : 1) *
            (isMechGiantCannon ? 1.35 : 1),
          damage: move.damage * holdBoost * mechaBoost * isKenjakuBoost,
          guardBreak: move.guardBreak,
          unblockable: move.unblockable || holdBoost > 1.18,
          hitstun: move.hitstun,
          knockbackX: move.knockbackX,
          knockbackY: move.knockbackY,
          life: beamLife,
          maxLife: beamLife,
          color: move.color,
          accentColor: move.accentColor,
          multiHitTick: 0,
          hitTargets: new Set(),
        });
      }
    } else if (move.kind === 'meteor-drop') {
      const isBajrang = move.id === 'bajrang-gun' || move.id === 'su-luffy-bajrang-max' || f.characterId === 'luffy';
      soundEngine.playAwaken(isBajrang);
      if (isBajrang) {
        this.transformCinematic = {
          owner: f.slot,
          kind: 'bajrang-gun',
          timer: 1.75,
          maxTimer: 1.75,
        };
        this.shakeAmount = Math.max(this.shakeAmount, 16);
        this.chromaticAmount = Math.max(this.chromaticAmount, 0.85);
      }
      const targetX = Math.max(STAGE_LEFT + 70, Math.min(STAGE_RIGHT - 70, foe.x));
      this.triggerCallout(isBajrang ? 'GOMU GOMU NO... BAJRANG GUN!' : 'MAXIMUM: METEOR!', isBajrang ? '#EF4444' : '#F97316', 2.2);
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        moveId: move.id,
        kind: 'meteor-drop',
        x: targetX,
        y: isBajrang ? -360 : -70,
        vx: 0,
        vy: isBajrang ? 520 : 760,
        radius: isBajrang ? 122 : 92,
        damage: move.damage,
        guardBreak: true,
        unblockable: true,
        hitstun: move.hitstun,
        knockbackX: move.knockbackX,
        knockbackY: move.knockbackY,
        life: isBajrang ? 2.5 : 1.9,
        maxLife: isBajrang ? 2.5 : 1.9,
        color: move.color,
        accentColor: move.accentColor,
        multiHitTick: 0,
        hitTargets: new Set(),
      });
    }
  }

  private openDomainFromMove(f: FighterState, foe: FighterState, move: MoveDefinition) {
    const existing = this.domainActive;
    if (existing && existing.owner !== f.slot) {
      const p1Cfg = CHARACTERS[this.p1.characterId];
      const p2Cfg = CHARACTERS[this.p2.characterId];
      this.domainActive = null;
      this.domainClash = {
        p1Title: p1Cfg.awakeningName,
        p1Color: p1Cfg.primaryColor,
        p1Char: this.p1.characterId,
        p2Title: p2Cfg.awakeningName,
        p2Color: p2Cfg.primaryColor,
        p2Char: this.p2.characterId,
        ratio: 0.5,
        timer: 4.5,
      };
      soundEngine.playBlackFlash();
      this.hitstopTimer = 0.14;
      this.shakeAmount = 24;
      this.chromaticAmount = Math.max(this.chromaticAmount, 1.25);
      this.spawnRing(ARENA_WIDTH / 2, GROUND_Y - 120, '#FDE047', 340);
      this.triggerCallout('DOMAIN CLASH! MASH ATTACK / G TO OVERPOWER!', '#FDE047', 2.4);
      return;
    }

    const domainDuration =
      move.id === 'infinite-void'
        ? f.slot === 'p2' && this.mode === 'vs-ai' && this.aiDifficulty === 'casual'
          ? 6.5
          : 9.0
        : Math.max(12, f.awakenedTimer);
    const hasBarrier = f.characterId !== 'yuji' && f.characterId !== 'sukuna' && f.characterId !== 'megumi';
    this.domainActive = {
      owner: f.slot,
      title: `DOMAIN EXPANSION: ${move.name.toUpperCase()}`,
      color: move.color,
      timer: domainDuration,
      maxTimer: domainDuration,
      hasBarrier,
      openProgress: 0,
      characterId: f.characterId,
    };
    this.domainTickTimer = 0.4;
    soundEngine.playAwaken(false);
    this.hitstopTimer = 0.14;
    this.shakeAmount = 26;
    this.chromaticAmount = Math.max(this.chromaticAmount, 1.28);
    this.spawnRing(f.x, f.y - 48, move.color, 340);
    this.triggerCallout(`DOMAIN EXPANSION: ${move.name.toUpperCase()}`, move.color, 2.4);

    if (foe.characterId === 'toji') {
      this.spawnFloatingText(foe.x, foe.y - 106, 'ZERO CE — SURE-HIT IMMUNE!', '#A855F7');
      return;
    }

    if (move.id === 'infinite-void') {
      foe.blocking = false;
      foe.activeAction = null;
      foe.hitstunTimer = Math.max(foe.hitstunTimer, domainDuration);
      foe.vx = 0;
      foe.vy = 0;
      this.applyHit(f, foe, {
        damage: move.damage,
        hitstun: 1.8,
        knockbackX: 0,
        knockbackY: 0,
        guardBreak: true,
        unblockable: true,
        heavy: true,
        color: '#818CF8',
        label: 'INFINITE VOID!',
      });
    } else if (move.id === 'malevolent-shrine') {
      for (let s = 0; s < 4; s++) {
        this.particles.push({
          x: foe.x + (Math.random() - 0.5) * 60,
          y: foe.y - 46 + (Math.random() - 0.5) * 48,
          vx: 0,
          vy: 0,
          size: 72,
          life: 0.24,
          maxLife: 0.24,
          color: s % 2 === 0 ? '#EF4444' : '#FFFFFF',
          shape: 'slash',
          angle: (Math.random() - 0.5) * 2.8,
        });
      }
      this.applyHit(f, foe, {
        damage: move.damage,
        hitstun: 0.9,
        knockbackX: 160 * f.facing,
        knockbackY: -120,
        guardBreak: true,
        unblockable: true,
        heavy: true,
        color: '#DC2626',
        label: 'MALEVOLENT SHRINE!',
      });
    } else if (move.id === 'self-embodiment') {
      f.superUlt = Math.min(100, (f.superUlt || 0) + 60);
      this.applyHit(f, foe, {
        damage: move.damage,
        hitstun: 0.95,
        knockbackX: 140 * f.facing,
        knockbackY: -120,
        guardBreak: true,
        unblockable: true,
        heavy: true,
        color: '#A855F7',
        label: 'SOUL GRAB!',
      });
    } else if (move.id === 'mutual-love-domain') {
      const targetX = Math.max(STAGE_LEFT + 40, Math.min(STAGE_RIGHT - 40, foe.x));
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        moveId: 'jacobs-ladder',
        kind: 'target-swarm',
        x: targetX,
        y: foe.y - 48,
        vx: 0,
        vy: 0,
        radius: 78,
        damage: move.damage,
        guardBreak: true,
        unblockable: true,
        hitstun: 1.0,
        knockbackX: 220,
        knockbackY: -440,
        life: 0.72,
        maxLife: 0.72,
        color: '#FDE047',
        accentColor: '#EC4899',
        multiHitTick: 0,
        hitTargets: new Set(),
      });
    } else if (move.id === 'moon-palace-domain') {
      foe.framedTimer = 1.65;
      foe.frozenBy = 'naoya';
      foe.vx = 0;
      foe.vy = 0;
      for (let fr = 0; fr < 3; fr++) {
        this.particles.push({
          x: foe.x + (Math.random() - 0.5) * 32,
          y: foe.y - 48 + (Math.random() - 0.5) * 32,
          vx: (Math.random() - 0.5) * 28,
          vy: -18 - Math.random() * 20,
          size: 42 + fr * 8,
          life: 0.45,
          maxLife: 0.45,
          color: '#F59E0B',
          shape: 'manga-frame',
          angle: (Math.random() - 0.5) * 0.2,
        });
      }
      this.applyHit(f, foe, {
        damage: move.damage,
        hitstun: 1.5,
        knockbackX: 0,
        knockbackY: 0,
        guardBreak: true,
        unblockable: true,
        heavy: true,
        color: '#F59E0B',
        label: '24FPS MOON PALACE!',
      });
    }
  }

  private getCustomMoveDef(f: FighterState, index: 0 | 1 | 2 | 3): CustomMoveDef | null {
    const cf = this.customFighters[f.slot];
    if (!cf) return null;
    const list = f.superAwakened
      ? cf.superAwakenedMoves
      : f.awakened
      ? cf.awakenedMoves
      : cf.baseMoves;
    return list[index] ?? null;
  }

  private applyCustomMoveStatus(
    attacker: FighterState,
    target: FighterState,
    status: string,
    color: string,
    damage: number
  ) {
    if (status === 'burn') {
      target.burnTimer = Math.max(target.burnTimer ?? 0, 3.6);
      this.spawnFloatingText(target.x, target.y - 98, 'BURNING!', '#F97316');
    } else if (status === 'poison') {
      target.poisonTimer = Math.max(target.poisonTimer, 4.0);
      this.spawnFloatingText(target.x, target.y - 98, 'POISONED!', '#4ADE80');
    } else if (status === 'freeze') {
      target.framedTimer = Math.max(target.framedTimer, 1.15);
      target.frozenBy = 'uraume';
      this.spawnFloatingText(target.x, target.y - 98, 'FROZEN!', '#38BDF8');
    } else if (status === 'blind-invert') {
      this.blackFlashInvertTimer = Math.max(this.blackFlashInvertTimer, 0.16);
      this.chromaticAmount = Math.max(this.chromaticAmount, 0.95);
      target.facing = (target.facing === 1 ? -1 : 1) as 1 | -1;
      target.hitstunTimer = Math.max(target.hitstunTimer, 0.42);
      this.spawnFloatingText(target.x, target.y - 98, 'DISORIENTED!', '#C084FC');
    } else if (status === 'heal-caster') {
      const amt = Math.max(4, Math.round(damage * 0.65));
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + amt);
      this.spawnRing(attacker.x, attacker.y - 48, '#10B981', 72);
      this.spawnFloatingText(attacker.x, attacker.y - 102, `+${amt} HP`, '#10B981');
    } else if (status === 'guard-shatter') {
      target.guardBrokenTimer = Math.max(target.guardBrokenTimer, 1.15);
      target.blocking = false;
      this.spawnFloatingText(target.x, target.y - 102, 'GUARD SHATTER!', '#EF4444');
    } else if (status === 'pull-in') {
      const dx = attacker.x - target.x;
      target.vx = Math.sign(dx || 1) * Math.min(620, Math.max(260, Math.abs(dx) * 3.1));
      this.spawnRing(attacker.x, attacker.y - 48, color, 82);
    } else if (status === 'black-flash-chain') {
      soundEngine.playBlackFlash();
      this.blackFlashInvertTimer = Math.max(this.blackFlashInvertTimer, 0.12);
      this.chromaticAmount = Math.max(this.chromaticAmount, 1.15);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.1);
      this.shakeAmount = Math.max(this.shakeAmount, 18);
      for (let b = 0; b < 5; b++) {
        const ang = (b * Math.PI * 2) / 5 + Math.random() * 0.4;
        this.particles.push({
          x: target.x,
          y: target.y - 48,
          endX: target.x + Math.cos(ang) * 95,
          endY: target.y - 48 + Math.sin(ang) * 95,
          vx: 0,
          vy: 0,
          size: 5.5,
          life: 0.24,
          maxLife: 0.24,
          color: b % 2 === 0 ? '#09090B' : '#EF4444',
          shape: 'lightning',
        });
      }
      this.spawnFloatingText(target.x, target.y - 118, 'BLACK FLASH!', '#EF4444');
    } else if (status === 'speed-buff') {
      attacker.buffTimer = Math.max(attacker.buffTimer, 4.0);
      this.spawnRing(attacker.x, attacker.y - 48, color, 78);
      this.spawnFloatingText(attacker.x, attacker.y - 102, 'OVERDRIVE!', color);
    }
  }

  private executeCustomMove(
    f: FighterState,
    foe: FighterState,
    index: 0 | 1 | 2 | 3,
    move: MoveDefinition,
    recipe: CustomMoveRecipe,
    isFollowUp: boolean
  ) {
    const col = move.color || '#38BDF8';
    const acc = move.accentColor || '#FFFFFF';
    const hitCount = Math.max(1, Math.min(8, Math.round(recipe.hitCount || 1)));
    const size = Math.max(18, Math.min(145, recipe.size || 42));
    const speed = Math.max(200, Math.min(1400, recipe.speed || 760));
    const dmgTotal = Math.max(1, move.damage || 12);
    const dmgPerHit = hitCount > 1 ? Math.max(1, dmgTotal / hitCount) : dmgTotal;
    const callout = recipe.callout?.trim() || move.name.toUpperCase();
    const shake = Math.max(0, Math.min(30, recipe.shake ?? 8));
    const dir = f.facing;

    // If this move was authored with the From-Scratch Step Composer, run its exact timeline!
    if (Array.isArray(recipe.steps)) {
      if (recipe.steps.length === 0) {
        this.spawnRing(f.x + dir * 28, f.y - 48, col, 48);
        this.spawnFloatingText(f.x, f.y - 104, 'EMPTY — ADD STEPS IN BUILD', '#FBBF24');
        f.cooldowns[index] = Math.min(1.5, move.cooldown);
        return;
      }
      if (recipe.callout?.trim() && !isFollowUp) {
        this.triggerCallout(callout, col, 1.15);
      }
      let maxDelay = 0.25;
      for (const step of recipe.steps) {
        const d = Math.max(0, Math.min(1.5, step.delay || 0));
        if (d > maxDelay) maxDelay = d;
        if (d <= 0.01) {
          this.executeCustomMoveStep(f, foe, move, step);
        } else {
          this.pendingCustomSteps.push({ delay: d, ownerSlot: f.slot, move, step });
        }
      }
      f.activeAction = {
        type: 'move',
        moveId: move.id,
        moveIndex: index,
        moveKind: move.kind,
        elapsed: 0,
        windup: 0.04,
        duration: Math.min(0.65, 0.26 + maxDelay * 0.25),
        hasHit: true,
        multiHitCount: 0,
      };
      return;
    }

    soundEngine.playSlash();
    if (recipe.callout?.trim() && !isFollowUp) {
      this.triggerCallout(callout, col, 1.1);
    } else if (isFollowUp && recipe.status === 'black-flash-chain') {
      this.spawnFloatingText(f.x, f.y - 104, `CHAIN BF!`, '#EF4444');
    }

    const delivery = recipe.delivery;

    if (delivery === 'projectile') {
      const spread = hitCount > 1 ? Math.min(hitCount, 4) : 1;
      const bursts = hitCount > 4 ? hitCount - 3 : 1;
      for (let b = 0; b < spread; b++) {
        const yOff = spread === 1 ? 0 : (b - (spread - 1) / 2) * (size * 0.65);
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          moveId: move.id,
          kind: 'slash-wave',
          x: f.x + dir * (40 + b * 14),
          y: f.y - 52 + yOff,
          vx: dir * speed * (0.94 + b * 0.05),
          vy: 0,
          homing: recipe.homing,
          radius: size * 0.72,
          damage: dmgPerHit * (hitCount > spread ? 1 : 1),
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          hitstun: 0.34,
          knockbackX: recipe.knockbackX,
          knockbackY: recipe.knockbackY,
          life: 1.85,
          maxLife: 1.85,
          color: col,
          accentColor: acc,
          multiHitTick: 0,
          hitTargets: new Set<string>(),
          customMeta: {
            shape: recipe.shape,
            status: recipe.status,
            hitsRemaining: bursts,
            hitInterval: 0.14,
            callout,
            shake,
            hitstop: recipe.hitstop,
          },
        });
      }
      this.spawnRing(f.x + dir * 28, f.y - 52, col, size * 1.15);
    } else if (delivery === 'beam') {
      const beamLen = Math.max(280, Math.min(980, move.range || 720));
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        moveId: move.id,
        kind: 'beam-ray',
        x: f.x + dir * 32,
        y: f.y - 50,
        originX: f.x + dir * 32,
        originY: f.y - 50,
        beamDir: dir,
        beamLength: beamLen,
        vx: 0,
        vy: 0,
        radius: Math.max(22, size * 0.75),
        damage: dmgPerHit,
        guardBreak: move.guardBreak,
        unblockable: move.unblockable,
        hitstun: 0.3,
        knockbackX: recipe.knockbackX,
        knockbackY: recipe.knockbackY,
        life: Math.max(0.45, Math.min(1.5, 0.35 + hitCount * 0.14)),
        maxLife: Math.max(0.45, Math.min(1.5, 0.35 + hitCount * 0.14)),
        color: col,
        accentColor: acc,
        multiHitTick: 0,
        hitTargets: new Set<string>(),
        customMeta: {
          shape: recipe.shape,
          status: recipe.status,
          hitsRemaining: hitCount,
          hitInterval: Math.max(0.08, 0.7 / hitCount),
          callout,
          isBeam: true,
          shake,
          hitstop: recipe.hitstop,
        },
      });
      this.shakeAmount = Math.max(this.shakeAmount, shake * 0.8);
      this.spawnRing(f.x + dir * 34, f.y - 50, acc, size * 1.4);
    } else if (delivery === 'dash-strike') {
      const startX = f.x;
      const dist = Math.min(move.range || 320, Math.max(120, Math.abs(foe.x - f.x) + 36));
      const destX = Math.max(STAGE_LEFT + 18, Math.min(STAGE_RIGHT - 18, f.x + dir * dist));
      f.x = destX;
      f.vx = dir * Math.min(540, speed * 0.55);
      // Afterimage streak
      for (let t = 0; t < 4; t++) {
        this.spawnRing(startX + ((destX - startX) * t) / 4, f.y - 48, col, size * (0.45 + t * 0.12));
      }
      const inRange = Math.abs(foe.x - f.x) <= size * 2.1 + 78 && Math.abs(foe.y - f.y) <= 135;
      if (inRange) {
        const hitApplied = foe.invulnTimer <= 0;
        for (let h = 0; h < hitCount; h++) {
          this.particles.push({
            x: foe.x + (Math.random() - 0.5) * size,
            y: foe.y - 48 + (Math.random() - 0.5) * 44,
            vx: 0,
            vy: 0,
            size: size * 1.25,
            life: 0.26,
            maxLife: 0.26,
            color: h % 2 === 0 ? col : acc,
            shape: recipe.shape === 'cross-slash' ? 'cross-slash' : 'slash',
            angle: (Math.random() - 0.5) * 2.4,
          });
        }
        this.applyHit(f, foe, {
          damage: dmgTotal,
          hitstun: 0.44,
          knockbackX: recipe.knockbackX * dir,
          knockbackY: recipe.knockbackY,
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          heavy: recipe.hitstop || dmgTotal >= 14,
          color: col,
          label: callout,
        });
        if (hitApplied) {
          this.applyCustomMoveStatus(f, foe, recipe.status, col, dmgTotal);
          if (recipe.hitstop) this.hitstopTimer = Math.max(this.hitstopTimer, 0.085);
          this.shakeAmount = Math.max(this.shakeAmount, shake);
        }
      }
    } else if (delivery === 'nova') {
      const blastRadius = Math.max(95, Math.min(340, size * 2.4));
      this.spawnExplosion(f.x, f.y - 48, col, acc, 16 + hitCount * 2);
      this.spawnRing(f.x, f.y - 48, col, blastRadius);
      this.spawnRing(f.x, f.y - 48, acc, blastRadius * 0.65);
      this.shakeAmount = Math.max(this.shakeAmount, shake);
      const dist = Math.hypot(foe.x - f.x, foe.y - f.y);
      if (dist <= blastRadius + 38) {
        const kbDir = foe.x >= f.x ? 1 : -1;
        this.applyHit(f, foe, {
          damage: dmgTotal,
          hitstun: 0.46,
          knockbackX: recipe.knockbackX * kbDir,
          knockbackY: recipe.knockbackY,
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          heavy: recipe.hitstop || true,
          color: col,
          label: callout,
        });
        this.applyCustomMoveStatus(f, foe, recipe.status, col, dmgTotal);
        if (recipe.hitstop) this.hitstopTimer = Math.max(this.hitstopTimer, 0.09);
      }
    } else if (delivery === 'sky-drop') {
      const count = Math.min(hitCount, 4);
      for (let d = 0; d < count; d++) {
        const tx = Math.max(
          STAGE_LEFT + 30,
          Math.min(STAGE_RIGHT - 30, foe.x + (count === 1 ? 0 : (d - (count - 1) / 2) * 76))
        );
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          moveId: move.id,
          kind: 'meteor-drop',
          x: tx,
          y: 40 - d * 95,
          vx: 0,
          vy: Math.max(520, speed * 0.95),
          radius: size * 0.85,
          damage: dmgPerHit,
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          hitstun: 0.4,
          knockbackX: recipe.knockbackX,
          knockbackY: recipe.knockbackY,
          life: 1.8,
          maxLife: 1.8,
          color: col,
          accentColor: acc,
          multiHitTick: 0,
          hitTargets: new Set<string>(),
          customMeta: {
            shape: recipe.shape,
            status: recipe.status,
            hitsRemaining: 1,
            hitInterval: 0.2,
            callout,
            isSkyDrop: true,
            shake,
            hitstop: recipe.hitstop,
          },
        });
      }
    } else if (delivery === 'trap-zone') {
      const tx = Math.max(STAGE_LEFT + 40, Math.min(STAGE_RIGHT - 40, foe.x));
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        moveId: move.id,
        kind: 'pull-orb',
        x: tx,
        y: GROUND_Y - Math.max(42, size * 0.65),
        vx: 0,
        vy: 0,
        radius: Math.max(48, size * 1.45),
        damage: dmgPerHit,
        guardBreak: move.guardBreak,
        unblockable: move.unblockable,
        hitstun: 0.24,
        knockbackX: recipe.knockbackX,
        knockbackY: recipe.knockbackY,
        life: Math.max(1.2, Math.min(3.6, 0.9 + hitCount * 0.35)),
        maxLife: Math.max(1.2, Math.min(3.6, 0.9 + hitCount * 0.35)),
        color: col,
        accentColor: acc,
        multiHitTick: 0,
        hitTargets: new Set<string>(),
        customMeta: {
          shape: recipe.shape,
          status: recipe.status,
          hitsRemaining: hitCount,
          hitInterval: Math.max(0.18, 1.4 / hitCount),
          callout,
          isZone: true,
          shake,
          hitstop: recipe.hitstop,
        },
      });
      this.spawnRing(tx, GROUND_Y - 12, col, size * 1.7);
    } else if (delivery === 'self-aura') {
      f.buffTimer = Math.max(f.buffTimer, 4.5);
      f.invulnTimer = Math.max(f.invulnTimer, 0.38);
      if (recipe.status === 'heal-caster') {
        const healAmt = Math.max(10, Math.round(dmgTotal * 1.35));
        f.hp = Math.min(f.maxHp, f.hp + healAmt);
        this.spawnFloatingText(f.x, f.y - 108, `+${healAmt} HP`, '#10B981');
      } else {
        this.spawnFloatingText(f.x, f.y - 108, callout, col);
      }
      this.spawnRing(f.x, f.y - 48, col, size * 2.1);
      this.spawnRing(f.x, f.y - 48, acc, size * 1.3);
      if (Math.hypot(foe.x - f.x, foe.y - f.y) <= size * 2.1 + 36) {
        const kbDir = foe.x >= f.x ? 1 : -1;
        this.applyHit(f, foe, {
          damage: dmgTotal * 0.75,
          hitstun: 0.38,
          knockbackX: recipe.knockbackX * kbDir,
          knockbackY: recipe.knockbackY,
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          heavy: false,
          color: col,
          label: callout,
        });
        this.applyCustomMoveStatus(f, foe, recipe.status, col, dmgTotal);
      }
    } else if (delivery === 'teleport-ambush') {
      this.spawnRing(f.x, f.y - 48, col, 78);
      const behindX = Math.max(
        STAGE_LEFT + 22,
        Math.min(STAGE_RIGHT - 22, foe.x - foe.facing * 64)
      );
      f.x = behindX;
      f.y = foe.y;
      f.facing = (foe.x >= f.x ? 1 : -1) as 1 | -1;
      this.spawnRing(f.x, f.y - 48, acc, size * 1.5);
      for (let h = 0; h < Math.min(hitCount, 4); h++) {
        this.particles.push({
          x: foe.x + (Math.random() - 0.5) * 46,
          y: foe.y - 48 + (Math.random() - 0.5) * 46,
          vx: 0,
          vy: 0,
          size: size * 1.2,
          life: 0.28,
          maxLife: 0.28,
          color: h % 2 === 0 ? col : acc,
          shape: 'cross-slash',
          angle: Math.random() * Math.PI,
        });
      }
      this.applyHit(f, foe, {
        damage: dmgTotal,
        hitstun: 0.48,
        knockbackX: recipe.knockbackX * f.facing,
        knockbackY: recipe.knockbackY,
        guardBreak: move.guardBreak,
        unblockable: move.unblockable,
        heavy: recipe.hitstop || true,
        color: col,
        label: callout,
      });
      this.applyCustomMoveStatus(f, foe, recipe.status, col, dmgTotal);
      if (recipe.hitstop) this.hitstopTimer = Math.max(this.hitstopTimer, 0.09);
      this.shakeAmount = Math.max(this.shakeAmount, shake);
    }

    f.activeAction = {
      type: 'move',
      moveId: move.id,
      moveIndex: index,
      moveKind: move.kind,
      elapsed: 0,
      windup: 0.04,
      duration: delivery === 'beam' ? 0.42 : 0.26,
      hasHit: true,
      multiHitCount: 0,
    };
  }

  private updatePendingCustomSteps(dt: number) {
    if (this.pendingCustomSteps.length === 0) return;
    for (let i = this.pendingCustomSteps.length - 1; i >= 0; i--) {
      const entry = this.pendingCustomSteps[i];
      entry.delay -= dt;
      if (entry.delay <= 0) {
        this.pendingCustomSteps.splice(i, 1);
        const f = entry.ownerSlot === 'p1' ? this.p1 : this.p2;
        const foe = entry.ownerSlot === 'p1' ? this.p2 : this.p1;
        if (f.hp > 0 && !this.winner) {
          f.facing = foe.x >= f.x ? 1 : -1;
          this.executeCustomMoveStep(f, foe, entry.move, entry.step);
        }
      }
    }
  }

  private executeCustomMoveStep(
    f: FighterState,
    foe: FighterState,
    move: MoveDefinition,
    step: CustomMoveStep
  ) {
    const col = step.color || move.color || '#38BDF8';
    const acc = step.accentColor || move.accentColor || '#FFFFFF';
    const size = Math.max(18, Math.min(150, step.size || 48));
    const speed = Math.max(200, Math.min(1400, step.speed || 820));
    const count = Math.max(1, Math.min(6, Math.round(step.count || 1)));
    const dmg = Math.max(0, Math.min(120, step.damage || 0));
    const dir = f.facing;
    const label = move.name.toUpperCase();

    if (step.action === 'projectile') {
      soundEngine.playSlash();
      for (let b = 0; b < count; b++) {
        const yOff = count === 1 ? 0 : (b - (count - 1) / 2) * (size * 0.55);
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          moveId: move.id,
          kind: 'slash-wave',
          x: f.x + dir * (38 + b * 14),
          y: f.y - 52 + yOff,
          vx: dir * speed * (0.94 + b * 0.04),
          vy: 0,
          homing: Boolean(step.homing),
          radius: size * 0.72,
          damage: Math.max(1, dmg),
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          hitstun: 0.34,
          knockbackX: step.knockbackX,
          knockbackY: step.knockbackY,
          life: 1.9,
          maxLife: 1.9,
          color: col,
          accentColor: acc,
          multiHitTick: 0,
          hitTargets: new Set<string>(),
          customMeta: {
            shape: 'orb',
            status: step.status,
            hitsRemaining: 1,
            hitInterval: 0.14,
            callout: label,
            shake: 8,
            hitstop: dmg >= 22,
          },
        });
      }
      this.spawnRing(f.x + dir * 28, f.y - 52, col, size);
    } else if (step.action === 'beam') {
      soundEngine.playSlash();
      const beamLen = Math.max(320, Math.min(980, move.range || 720));
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        moveId: move.id,
        kind: 'beam-ray',
        x: f.x + dir * 32,
        y: f.y - 50,
        originX: f.x + dir * 32,
        originY: f.y - 50,
        beamDir: dir,
        beamLength: beamLen,
        vx: 0,
        vy: 0,
        radius: Math.max(20, size * 0.72),
        damage: Math.max(1, dmg),
        guardBreak: move.guardBreak,
        unblockable: move.unblockable,
        hitstun: 0.3,
        knockbackX: step.knockbackX,
        knockbackY: step.knockbackY,
        life: Math.max(0.4, 0.3 + count * 0.14),
        maxLife: Math.max(0.4, 0.3 + count * 0.14),
        color: col,
        accentColor: acc,
        multiHitTick: 0,
        hitTargets: new Set<string>(),
        customMeta: {
          shape: 'beam',
          status: step.status,
          hitsRemaining: count,
          hitInterval: Math.max(0.08, 0.55 / count),
          callout: label,
          isBeam: true,
          shake: 14,
          hitstop: dmg >= 20,
        },
      });
      this.shakeAmount = Math.max(this.shakeAmount, 12);
      this.spawnRing(f.x + dir * 32, f.y - 50, acc, size * 1.3);
    } else if (step.action === 'dash-forward') {
      soundEngine.playDash();
      const startX = f.x;
      const dist = Math.min(move.range || 360, Math.max(130, Math.abs(foe.x - f.x) + 34));
      const destX = Math.max(STAGE_LEFT + 18, Math.min(STAGE_RIGHT - 18, f.x + dir * dist));
      f.x = destX;
      f.vx = dir * Math.min(520, speed * 0.55);
      for (let t = 0; t < 4; t++) {
        this.spawnRing(startX + ((destX - startX) * t) / 4, f.y - 48, col, size * (0.4 + t * 0.14));
      }
      if (Math.abs(foe.x - f.x) <= size * 2.1 + 78 && Math.abs(foe.y - f.y) <= 135 && dmg > 0) {
        this.applyHit(f, foe, {
          damage: dmg * count,
          hitstun: 0.42,
          knockbackX: step.knockbackX * dir,
          knockbackY: step.knockbackY,
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          heavy: dmg >= 16,
          color: col,
          label,
        });
        this.applyCustomMoveStatus(f, foe, step.status, col, dmg * count);
      }
    } else if (step.action === 'teleport-behind') {
      soundEngine.playDash();
      this.spawnRing(f.x, f.y - 48, col, 72);
      f.x = Math.max(STAGE_LEFT + 22, Math.min(STAGE_RIGHT - 22, foe.x - foe.facing * 64));
      f.y = foe.y;
      f.facing = (foe.x >= f.x ? 1 : -1) as 1 | -1;
      this.spawnRing(f.x, f.y - 48, acc, size * 1.4);
      if (dmg > 0) {
        this.applyHit(f, foe, {
          damage: dmg * count,
          hitstun: 0.44,
          knockbackX: step.knockbackX * f.facing,
          knockbackY: step.knockbackY,
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          heavy: dmg >= 16,
          color: col,
          label,
        });
        this.applyCustomMoveStatus(f, foe, step.status, col, dmg * count);
      }
    } else if (step.action === 'explosion') {
      soundEngine.playHit(true);
      const tx = Math.abs(foe.x - f.x) < 280 ? foe.x : f.x + dir * 160;
      const ty = Math.abs(foe.x - f.x) < 280 ? foe.y - 48 : f.y - 48;
      const blastRadius = Math.max(85, Math.min(320, size * 2.1));
      this.spawnExplosion(tx, ty, col, acc, 16 + count * 3);
      this.spawnRing(tx, ty, col, blastRadius);
      this.spawnRing(tx, ty, acc, blastRadius * 0.6);
      this.shakeAmount = Math.max(this.shakeAmount, 16);
      if (Math.hypot(foe.x - tx, foe.y - 48 - ty) <= blastRadius + 42 && dmg > 0) {
        const kbDir = foe.x >= tx ? 1 : -1;
        this.applyHit(f, foe, {
          damage: dmg * count,
          hitstun: 0.46,
          knockbackX: step.knockbackX * kbDir,
          knockbackY: step.knockbackY,
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          heavy: true,
          color: col,
          label,
        });
        this.applyCustomMoveStatus(f, foe, step.status, col, dmg * count);
      }
    } else if (step.action === 'sky-bolt') {
      soundEngine.playSlash();
      for (let d = 0; d < count; d++) {
        const tx = Math.max(
          STAGE_LEFT + 30,
          Math.min(STAGE_RIGHT - 30, foe.x + (count === 1 ? 0 : (d - (count - 1) / 2) * 72))
        );
        this.projectiles.push({
          id: this.nextProjId++,
          ownerSlot: f.slot,
          moveId: move.id,
          kind: 'meteor-drop',
          x: tx,
          y: 35 - d * 90,
          vx: 0,
          vy: Math.max(540, speed),
          radius: size * 0.85,
          damage: Math.max(1, dmg),
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          hitstun: 0.4,
          knockbackX: step.knockbackX,
          knockbackY: step.knockbackY,
          life: 1.8,
          maxLife: 1.8,
          color: col,
          accentColor: acc,
          multiHitTick: 0,
          hitTargets: new Set<string>(),
          customMeta: {
            shape: 'lightning',
            status: step.status,
            hitsRemaining: 1,
            hitInterval: 0.2,
            callout: label,
            isSkyDrop: true,
            shake: 14,
            hitstop: dmg >= 16,
          },
        });
      }
    } else if (step.action === 'vortex-pull') {
      const tx = Math.max(STAGE_LEFT + 40, Math.min(STAGE_RIGHT - 40, foe.x));
      this.projectiles.push({
        id: this.nextProjId++,
        ownerSlot: f.slot,
        moveId: move.id,
        kind: 'pull-orb',
        x: tx,
        y: GROUND_Y - Math.max(42, size * 0.65),
        vx: 0,
        vy: 0,
        radius: Math.max(52, size * 1.5),
        damage: Math.max(1, dmg),
        guardBreak: move.guardBreak,
        unblockable: move.unblockable,
        hitstun: 0.22,
        knockbackX: -Math.abs(step.knockbackX || 220),
        knockbackY: step.knockbackY,
        life: Math.max(1.1, 0.9 + count * 0.35),
        maxLife: Math.max(1.1, 0.9 + count * 0.35),
        color: col,
        accentColor: acc,
        multiHitTick: 0,
        hitTargets: new Set<string>(),
        customMeta: {
          shape: 'vortex',
          status: step.status === 'none' ? 'pull-in' : step.status,
          hitsRemaining: Math.max(2, count + 1),
          hitInterval: 0.28,
          callout: label,
          isZone: true,
          shake: 10,
          hitstop: false,
        },
      });
      this.spawnRing(tx, GROUND_Y - 12, col, size * 1.6);
    } else if (step.action === 'cross-slash') {
      soundEngine.playSlash();
      for (let h = 0; h < count; h++) {
        this.particles.push({
          x: foe.x + (Math.random() - 0.5) * 44,
          y: foe.y - 48 + (Math.random() - 0.5) * 44,
          vx: 0,
          vy: 0,
          size: size * 1.35,
          life: 0.28,
          maxLife: 0.28,
          color: h % 2 === 0 ? col : acc,
          shape: 'cross-slash',
          angle: Math.random() * Math.PI,
        });
      }
      if (Math.abs(foe.x - f.x) <= Math.max(320, move.range) && dmg > 0) {
        this.applyHit(f, foe, {
          damage: dmg * count,
          hitstun: 0.42,
          knockbackX: step.knockbackX * dir,
          knockbackY: step.knockbackY,
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          heavy: dmg >= 14,
          color: col,
          label,
        });
        this.applyCustomMoveStatus(f, foe, step.status, col, dmg * count);
      }
    } else if (step.action === 'ring-wave') {
      soundEngine.playHit(true);
      const rad = Math.max(95, Math.min(340, size * 2.2));
      this.spawnRing(f.x, f.y - 48, col, rad);
      this.spawnRing(f.x, f.y - 48, acc, rad * 0.65);
      if (Math.hypot(foe.x - f.x, foe.y - f.y) <= rad + 42 && dmg > 0) {
        const kbDir = foe.x >= f.x ? 1 : -1;
        this.applyHit(f, foe, {
          damage: dmg * count,
          hitstun: 0.42,
          knockbackX: step.knockbackX * kbDir,
          knockbackY: step.knockbackY,
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          heavy: true,
          color: col,
          label,
        });
        this.applyCustomMoveStatus(f, foe, step.status, col, dmg * count);
      }
    } else if (step.action === 'spikes') {
      soundEngine.playHit(true);
      for (let s = 0; s < count; s++) {
        const sx = Math.max(
          STAGE_LEFT + 30,
          Math.min(STAGE_RIGHT - 30, foe.x + (count === 1 ? 0 : (s - (count - 1) / 2) * 58))
        );
        this.spawnExplosion(sx, GROUND_Y - 12, col, acc, 7);
        this.spawnRing(sx, GROUND_Y - 8, col, size * 0.9);
      }
      if (Math.abs(foe.x - f.x) <= Math.max(420, move.range) && dmg > 0) {
        this.applyHit(f, foe, {
          damage: dmg * count,
          hitstun: 0.48,
          knockbackX: step.knockbackX * dir,
          knockbackY: Math.min(-280, step.knockbackY),
          guardBreak: move.guardBreak,
          unblockable: move.unblockable,
          heavy: true,
          color: col,
          label,
        });
        this.applyCustomMoveStatus(f, foe, step.status, col, dmg * count);
      }
    } else if (step.action === 'heal-self') {
      const healAmt = Math.max(8, Math.round(dmg || 20));
      f.hp = Math.min(f.maxHp, f.hp + healAmt);
      f.buffTimer = Math.max(f.buffTimer, 4.0);
      this.spawnRing(f.x, f.y - 48, col, size * 1.6);
      this.spawnRing(f.x, f.y - 48, acc, size * 1.1);
      this.spawnFloatingText(f.x, f.y - 110, `+${healAmt} HP`, '#10B981');
      if (step.status !== 'none' && step.status !== 'heal-caster') {
        this.applyCustomMoveStatus(f, foe, step.status, col, healAmt);
      }
    }
  }

  private updateCustomProjectile(
    p: Projectile,
    attacker: FighterState,
    target: FighterState,
    dt: number
  ): boolean {
    const meta = p.customMeta!;
    const hitInterval = Math.max(0.08, meta.hitInterval || 0.2);

    if (meta.isBeam) {
      const ox = p.originX ?? p.x;
      const oy = p.originY ?? p.y;
      const bDir = p.beamDir ?? 1;
      const bLen = p.beamLength ?? 720;
      const endX = ox + bDir * bLen;
      const minX = Math.min(ox, endX) - 24;
      const maxX = Math.max(ox, endX) + 24;
      const hitX = target.x >= minX && target.x <= maxX;
      const hitY = Math.abs(target.y - 46 - oy) < p.radius + 54;
      p.multiHitTick += dt;
      if (hitX && hitY && meta.hitsRemaining > 0 && p.multiHitTick >= hitInterval) {
        p.multiHitTick = 0;
        meta.hitsRemaining -= 1;
        this.applyHit(attacker, target, {
          damage: p.damage,
          hitstun: p.hitstun,
          knockbackX: p.knockbackX * bDir,
          knockbackY: p.knockbackY,
          guardBreak: p.guardBreak,
          unblockable: p.unblockable,
          heavy: Boolean(meta.hitstop && meta.hitsRemaining === 0),
          color: p.color,
          label: meta.callout,
        });
        this.applyCustomMoveStatus(attacker, target, meta.status, p.color, p.damage);
        this.spawnExplosion(target.x, oy, p.color, p.accentColor, 10);
        if (meta.shake) this.shakeAmount = Math.max(this.shakeAmount, meta.shake * 0.55);
      }
      return p.life <= 0;
    }

    if (meta.isZone) {
      p.multiHitTick += dt;
      const dx = p.x - target.x;
      const dy = p.y - (target.y - 48);
      const dist = Math.hypot(dx, dy);
      if (meta.status === 'pull-in' && dist < p.radius * 1.9 && dist > 12) {
        target.x += Math.sign(dx) * 190 * dt;
      }
      if (dist <= p.radius + 34 && meta.hitsRemaining > 0 && p.multiHitTick >= hitInterval) {
        p.multiHitTick = 0;
        meta.hitsRemaining -= 1;
        this.applyHit(attacker, target, {
          damage: p.damage,
          hitstun: p.hitstun,
          knockbackX: p.knockbackX * (target.x >= p.x ? 1 : -1),
          knockbackY: p.knockbackY,
          guardBreak: p.guardBreak,
          unblockable: p.unblockable,
          heavy: false,
          color: p.color,
          label: meta.callout,
        });
        this.applyCustomMoveStatus(attacker, target, meta.status, p.color, p.damage);
        this.spawnRing(target.x, target.y - 48, p.accentColor, p.radius * 0.85);
      }
      return p.life <= 0;
    }

    // Homing steering for custom projectiles
    if (p.homing && !meta.isSkyDrop) {
      const dx = target.x - p.x;
      const dy = target.y - 48 - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const spd = Math.max(260, Math.hypot(p.vx, p.vy));
      const tvx = (dx / d) * spd;
      const tvy = (dy / d) * spd;
      p.vx += (tvx - p.vx) * Math.min(1, dt * 6.5);
      p.vy += (tvy - p.vy) * Math.min(1, dt * 6.5);
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    if (Math.random() < 0.45) {
      this.particles.push({
        x: p.x + (Math.random() - 0.5) * p.radius * 0.6,
        y: p.y + (Math.random() - 0.5) * p.radius * 0.6,
        vx: -p.vx * 0.12,
        vy: -p.vy * 0.12,
        size: Math.max(3, p.radius * 0.18),
        life: 0.22,
        maxLife: 0.22,
        color: Math.random() < 0.5 ? p.color : p.accentColor,
        shape: 'spark',
      });
    }

    // Sky-drop hits the floor with an explosion
    if (meta.isSkyDrop && p.y >= GROUND_Y - 12) {
      this.spawnExplosion(p.x, GROUND_Y - 14, p.color, p.accentColor, 20);
      this.spawnRing(p.x, GROUND_Y - 10, p.color, p.radius * 2.1);
      if (meta.shake) this.shakeAmount = Math.max(this.shakeAmount, meta.shake);
      if (Math.abs(target.x - p.x) <= p.radius * 1.9 + 34 && target.y >= GROUND_Y - 160) {
        this.applyHit(attacker, target, {
          damage: p.damage,
          hitstun: p.hitstun,
          knockbackX: p.knockbackX * (target.x >= p.x ? 1 : -1),
          knockbackY: p.knockbackY,
          guardBreak: p.guardBreak,
          unblockable: p.unblockable,
          heavy: Boolean(meta.hitstop),
          color: p.color,
          label: meta.callout,
        });
        this.applyCustomMoveStatus(attacker, target, meta.status, p.color, p.damage);
      }
      return true;
    }

    const hitDist = Math.hypot(target.x - p.x, target.y - 48 - p.y);
    p.multiHitTick += dt;
    if (hitDist <= p.radius + 34 && meta.hitsRemaining > 0 && p.multiHitTick >= hitInterval) {
      p.multiHitTick = 0;
      meta.hitsRemaining -= 1;
      const kbDir = p.vx >= 0 ? 1 : -1;
      this.applyHit(attacker, target, {
        damage: p.damage,
        hitstun: p.hitstun,
        knockbackX: p.knockbackX * kbDir,
        knockbackY: p.knockbackY,
        guardBreak: p.guardBreak,
        unblockable: p.unblockable,
        heavy: Boolean(meta.hitstop && meta.hitsRemaining <= 0),
        color: p.color,
        label: meta.callout,
      });
      this.applyCustomMoveStatus(attacker, target, meta.status, p.color, p.damage);
      this.spawnExplosion(p.x, p.y, p.color, p.accentColor, 12);
      if (meta.shake) this.shakeAmount = Math.max(this.shakeAmount, meta.shake * 0.7);
      if (meta.hitstop && meta.hitsRemaining <= 0) {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.08);
      }
      if (meta.hitsRemaining <= 0) return true;
    }

    if (p.x < STAGE_LEFT - 120 || p.x > STAGE_RIGHT + 120 || p.life <= 0) {
      return true;
    }
    return false;
  }

  private executeCustomSureHit(
    owner: FighterState,
    foe: FighterState,
    cDom: CustomDomainDef
  ) {
    const sh = cDom.sureHit!;
    const dmg = Math.max(1, Math.min(35, cDom.sureHitDamage || 6));
    const col = sh.color || cDom.color || '#38BDF8';
    const acc = sh.accentColor || '#FFFFFF';
    const callout = sh.callout?.trim() || cDom.sureHitCallout?.trim() || 'SURE-HIT!';
    const hits = Math.max(1, Math.min(5, Math.round(sh.hitsPerTick || 1)));
    const sz = Math.max(30, Math.min(150, sh.size || 68));
    const statuses: CustomSureHitStatus[] = Array.isArray(sh.statuses) ? sh.statuses : [];

    // 1) TRUE HAND-DRAWN SURE-HIT AND/OR TELEPORT BLITZ (takes highest priority!)
    const hd = sh.handDrawn;
    const hasDrawnStrokes =
      hd &&
      Array.isArray(hd.frames) &&
      hd.frames.some((fr) => Array.isArray(fr) && fr.length > 0);
    const teleportMode =
      hd?.teleportMode && hd.teleportMode !== 'none' ? hd.teleportMode : 'none';
    if (hd && (hasDrawnStrokes || teleportMode !== 'none')) {
      if (hd.healCaster > 0) {
        owner.hp = Math.min(owner.maxHp, owner.hp + hd.healCaster);
        this.spawnFloatingText(owner.x, owner.y - 104, `+${hd.healCaster} HP`, '#10B981');
      }

      // Physically teleport caster behind / in front of enemy every tick!
      let teleportLabel = '';
      if (teleportMode !== 'none' && owner.hp > 0 && foe.hp > 0 && !this.winner) {
        const prevX = owner.x;
        const prevY = owner.y;
        const prevFacing = owner.facing;
        const foeFacing = foe.facing === -1 ? -1 : 1;
        let side: -1 | 1;
        if (teleportMode === 'behind') {
          side = (-foeFacing) as -1 | 1;
          teleportLabel = 'BEHIND';
        } else if (teleportMode === 'front') {
          side = foeFacing as -1 | 1;
          teleportLabel = 'FRONT';
        } else if (teleportMode === 'alternate') {
          const goBehind = this.domainTeleportStep % 2 === 0;
          this.domainTeleportStep += 1;
          side = (goBehind ? -foeFacing : foeFacing) as -1 | 1;
          teleportLabel = goBehind ? 'BEHIND' : 'FRONT';
        } else {
          const goBehind = Math.random() < 0.5;
          side = (goBehind ? -foeFacing : foeFacing) as -1 | 1;
          teleportLabel = goBehind ? 'BEHIND' : 'FRONT';
        }

        const dist = Math.max(48, Math.min(170, hd.teleportDistance || 72));
        const destX = Math.max(STAGE_LEFT + 30, Math.min(STAGE_RIGHT - 30, foe.x + side * dist));
        const destY = foe.y;

        // Departure afterimages & mid-warp trail
        owner.afterimages.push({ x: prevX, y: prevY, facing: prevFacing, alpha: 0.95, color: col });
        owner.afterimages.push({
          x: prevX + (destX - prevX) * 0.45,
          y: prevY + (destY - prevY) * 0.45,
          facing: (destX >= prevX ? 1 : -1) as 1 | -1,
          alpha: 0.65,
          color: acc,
        });
        if (owner.afterimages.length > 10) {
          owner.afterimages.splice(0, owner.afterimages.length - 10);
        }

        owner.x = destX;
        owner.y = destY;
        owner.vx = 0;
        owner.vy = 0;
        owner.facing = (foe.x >= owner.x ? 1 : -1) as 1 | -1;
        owner.m1Step = (owner.m1Step + 1) % 4;
        if (!owner.activeAction) {
          owner.activeAction = {
            type: 'm1',
            elapsed: 0.04,
            windup: 0.02,
            duration: 0.16,
            hasHit: true,
            multiHitCount: 0,
          };
        }

        soundEngine.playDash();
        if (hd.teleportStrikeVisual !== false) {
          soundEngine.playSlash();
          this.spawnRing(prevX, prevY - 46, col, 48);
          this.spawnRing(destX, destY - 46, acc, 62);
          for (let s = 0; s < 2; s++) {
            this.particles.push({
              x: foe.x + (Math.random() - 0.5) * 28,
              y: foe.y - 48 + (Math.random() - 0.5) * 34,
              vx: 0,
              vy: 0,
              size: 76 + Math.random() * 26,
              life: 0.22,
              maxLife: 0.22,
              color: s === 0 ? col : acc,
              shape: 'slash',
              angle: (teleportLabel === 'BEHIND' ? 0.55 : -0.55) + (s === 1 ? 0.9 : 0),
            });
          }
          // Horizontal blink streak flash across the arena through the target
          this.particles.push({
            x: foe.x,
            y: foe.y - 48,
            vx: owner.facing * 240,
            vy: 0,
            size: 108,
            life: 0.14,
            maxLife: 0.14,
            color: acc,
            shape: 'slash',
            angle: 0,
          });
        }
      }

      if (foe.invulnTimer > 0) return;

      if (hasDrawnStrokes) {
        const copies = Math.max(1, Math.min(6, Math.round(hd.copies || 1)));
        const dur = Math.max(0.2, Math.min(1.6, hd.duration || 0.48));
        for (let c = 0; c < copies; c++) {
          let sx = foe.x;
          let sy = foe.y - 48;
          if (hd.spawnOrigin === 'above') {
            sy = Math.max(40, foe.y - 230);
            sx = foe.x + (c - (copies - 1) / 2) * 52;
          } else if (hd.spawnOrigin === 'below') {
            sy = GROUND_Y - 12;
            sx = foe.x + (c - (copies - 1) / 2) * 52;
          } else if (hd.spawnOrigin === 'caster') {
            sx = owner.x + owner.facing * 26;
            sy = owner.y - 48;
          } else if (hd.spawnOrigin === 'around') {
            const ang = (c / Math.max(1, copies)) * Math.PI * 2 + Math.random() * 0.6;
            sx = foe.x + Math.cos(ang) * 86;
            sy = foe.y - 54 + Math.sin(ang) * 62;
          } else if (copies > 1) {
            sx = foe.x + (Math.random() - 0.5) * 90;
            sy = foe.y - 48 + (Math.random() - 0.5) * 70;
          }

          const dir = foe.x >= owner.x ? 1 : -1;
          this.customSureHitVisuals.push({
            frames: hd.frames.filter((fr) => Array.isArray(fr) && fr.length > 0),
            x: sx,
            y: sy,
            vx: (hd.velX || 0) * (hd.spawnOrigin === 'caster' ? dir : 1),
            vy: hd.velY || 0,
            rot: 0,
            spinSpeed: hd.spinSpeed || 0,
            scaleStart: Math.max(0.3, Math.min(3.0, hd.scaleStart || 1)),
            scaleEnd: Math.max(0.3, Math.min(3.5, hd.scaleEnd || 1.4)),
            life: dur,
            maxLife: dur,
          });
        }
        if (this.customSureHitVisuals.length > 36) {
          this.customSureHitVisuals.splice(0, this.customSureHitVisuals.length - 36);
        }
      }

      if (hd.freezeSec > 0) {
        foe.framedTimer = Math.max(foe.framedTimer, hd.freezeSec);
        foe.frozenBy = 'naoya';
      }
      if (hd.burnSec > 0) foe.burnTimer = Math.max(foe.burnTimer ?? 0, hd.burnSec);
      if (hd.poisonSec > 0) foe.poisonTimer = Math.max(foe.poisonTimer, hd.poisonSec);
      if (hd.drainPct > 0 && hd.damage > 0) {
        owner.hp = Math.min(owner.maxHp, owner.hp + Math.round((hd.damage * hd.drainPct) / 100));
      }
      if (hd.invertFlash) {
        this.blackFlashInvertTimer = Math.max(this.blackFlashInvertTimer, 0.12);
        foe.facing = (foe.facing === 1 ? -1 : 1) as 1 | -1;
      }
      if (hd.guardBreak) foe.blocking = false;

      if (hd.damage > 0) {
        this.applyHit(owner, foe, {
          damage: Math.max(0, Math.min(35, hd.damage)),
          hitstun: Math.max(0.05, Math.min(0.9, hd.hitstun || 0.24)),
          knockbackX: hd.knockbackX || 0,
          knockbackY: hd.knockbackY || 0,
          guardBreak: hd.guardBreak,
          unblockable: true,
          heavy: hd.damage >= 14,
          color: col,
          label:
            hd.callout?.trim() ||
            hd.name?.trim() ||
            (teleportLabel ? `BLINK ${teleportLabel}!` : callout),
          skipSound: teleportMode !== 'none',
        });
      }
      return;
    }

    // 2) Custom step sequence fallback!
    if (Array.isArray(sh.steps) && sh.steps.length > 0) {
      if (statuses.includes('auto-heal-caster')) {
        const healAmt = Math.max(2, Math.round(dmg * 0.6));
        owner.hp = Math.min(owner.maxHp, owner.hp + healAmt);
        this.spawnRing(owner.x, owner.y - 48, '#10B981', 72);
        this.spawnFloatingText(owner.x, owner.y - 104, `+${healAmt} HP`, '#10B981');
      }
      for (const step of sh.steps) {
        const d = Math.max(0, Math.min(1.6, step.delay || 0));
        if (d <= 0.01) {
          this.executeCustomSureHitStep(owner, foe, step, callout, statuses);
        } else {
          this.pendingSureHitSteps.push({
            delay: d,
            ownerSlot: owner.slot,
            step,
            callout,
            extraStatuses: statuses,
          });
        }
      }
      return;
    }

    // Self-heal status applies even if opponent has invulnerability
    if (statuses.includes('auto-heal-caster')) {
      const healAmt = Math.max(2, Math.round(dmg * 0.7));
      owner.hp = Math.min(owner.maxHp, owner.hp + healAmt);
      this.spawnRing(owner.x, owner.y - 48, '#10B981', 72);
      this.spawnFloatingText(owner.x, owner.y - 104, `+${healAmt} HP`, '#10B981');
    }

    if (foe.invulnTimer > 0) return;

    // Visual attack form
    if (sh.form === 'slashes') {
      soundEngine.playSlash();
      for (let i = 0; i < Math.max(3, hits * 2); i++) {
        this.particles.push({
          x: foe.x + (Math.random() - 0.5) * sz,
          y: foe.y - 48 + (Math.random() - 0.5) * (sz * 0.75),
          vx: 0,
          vy: 0,
          size: sz * 1.15,
          life: 0.24,
          maxLife: 0.24,
          color: i % 2 === 0 ? col : acc,
          shape: 'slash',
          angle: (Math.random() - 0.5) * 3.0,
        });
      }
    } else if (sh.form === 'bolts') {
      for (let i = 0; i < hits; i++) {
        const bx = foe.x + (Math.random() - 0.5) * sz * 0.9;
        this.particles.push({
          x: bx,
          y: 0,
          endX: bx,
          endY: foe.y - 18,
          vx: 0,
          vy: 0,
          size: 6 + sz * 0.05,
          life: 0.26,
          maxLife: 0.26,
          color: i % 2 === 0 ? col : acc,
          shape: 'lightning',
        });
      }
      this.shakeAmount = Math.max(this.shakeAmount, 7);
    } else if (sh.form === 'beams') {
      this.particles.push({
        x: foe.x,
        y: 0,
        endX: foe.x,
        endY: GROUND_Y,
        vx: 0,
        vy: 0,
        size: sz * 0.7,
        life: 0.34,
        maxLife: 0.34,
        color: col,
        shape: 'pillar',
      });
      this.spawnRing(foe.x, foe.y - 48, acc, sz * 1.25);
    } else if (sh.form === 'pillars') {
      for (let i = 0; i < hits; i++) {
        const px = foe.x + (hits === 1 ? 0 : (i - (hits - 1) / 2) * sz * 0.8);
        this.particles.push({
          x: px,
          y: GROUND_Y - sz * 2.2,
          endX: px,
          endY: GROUND_Y,
          vx: 0,
          vy: 0,
          size: sz * 0.62,
          life: 0.36,
          maxLife: 0.36,
          color: i % 2 === 0 ? col : acc,
          shape: 'pillar',
        });
      }
      this.shakeAmount = Math.max(this.shakeAmount, 8);
    } else if (sh.form === 'orbs') {
      this.spawnExplosion(foe.x, foe.y - 48, col, acc, 8 + hits * 4);
      this.spawnRing(foe.x, foe.y - 48, col, sz * 1.15);
    } else if (sh.form === 'rings') {
      for (let i = 0; i < Math.min(3, hits); i++) {
        this.spawnRing(foe.x, foe.y - 48, i % 2 === 0 ? col : acc, sz * (0.8 + i * 0.45));
      }
    } else if (sh.form === 'spikes') {
      for (let i = 0; i < Math.min(5, hits + 2); i++) {
        const sx = foe.x + (i - 1.5) * 28;
        this.particles.push({
          x: sx,
          y: GROUND_Y,
          endX: sx + (Math.random() - 0.5) * 16,
          endY: foe.y - sz * 1.3,
          vx: 0,
          vy: 0,
          size: 8,
          life: 0.28,
          maxLife: 0.28,
          color: i % 2 === 0 ? col : acc,
          shape: 'cut-line',
        });
      }
    } else if (sh.form === 'bursts') {
      this.spawnExplosion(foe.x, foe.y - 40, col, acc, 14 + hits * 3);
      this.shakeAmount = Math.max(this.shakeAmount, 9);
    } else if (sh.form === 'drain-tether') {
      this.particles.push({
        x: owner.x,
        y: owner.y - 48,
        endX: foe.x,
        endY: foe.y - 48,
        vx: 0,
        vy: 0,
        size: 6,
        life: 0.28,
        maxLife: 0.28,
        color: col,
        shape: 'lightning',
      });
      this.spawnRing(owner.x, owner.y - 48, acc, 60);
    }

    // Apply all selected sure-hit statuses
    let kbX = 0;
    let kbY = 0;
    let hitstun = 0.22;
    let guardBreak = false;

    if (statuses.includes('freeze')) {
      foe.framedTimer = Math.max(foe.framedTimer, 0.55);
      foe.frozenBy = 'naoya';
      hitstun = Math.max(hitstun, 0.42);
    }
    if (statuses.includes('burn')) foe.burnTimer = Math.max(foe.burnTimer ?? 0, 2.8);
    if (statuses.includes('poison')) foe.poisonTimer = Math.max(foe.poisonTimer, 3.0);
    if (statuses.includes('pull')) kbX = Math.sign(owner.x - foe.x || 1) * 160;
    if (statuses.includes('gravity')) {
      foe.vy = Math.max(foe.vy, 620);
      kbY = 200;
    }
    if (statuses.includes('lift')) kbY = -260;
    if (statuses.includes('drain')) {
      owner.hp = Math.min(owner.maxHp, owner.hp + dmg * 0.75);
    }
    if (statuses.includes('invert')) {
      this.blackFlashInvertTimer = Math.max(this.blackFlashInvertTimer, 0.12);
      foe.facing = (foe.facing === 1 ? -1 : 1) as 1 | -1;
    }
    if (statuses.includes('guard-break')) {
      guardBreak = true;
      foe.blocking = false;
    }

    this.applyHit(owner, foe, {
      damage: dmg,
      hitstun,
      knockbackX: kbX,
      knockbackY: kbY,
      guardBreak,
      unblockable: true,
      heavy: sh.form === 'bursts' || sh.form === 'beams' || sh.form === 'pillars',
      color: col,
      label: callout,
    });
  }

  private updatePendingSureHitSteps(dt: number) {
    if (this.pendingSureHitSteps.length === 0) return;
    for (let i = this.pendingSureHitSteps.length - 1; i >= 0; i--) {
      const entry = this.pendingSureHitSteps[i];
      entry.delay -= dt;
      if (entry.delay <= 0) {
        this.pendingSureHitSteps.splice(i, 1);
        const owner = entry.ownerSlot === 'p1' ? this.p1 : this.p2;
        const foe = entry.ownerSlot === 'p1' ? this.p2 : this.p1;
        if (owner.hp > 0 && !this.winner && this.domainActive) {
          this.executeCustomSureHitStep(owner, foe, entry.step, entry.callout, entry.extraStatuses);
        }
      }
    }
  }

  private executeCustomSureHitStep(
    owner: FighterState,
    foe: FighterState,
    step: CustomSureHitStep,
    baseCallout: string,
    extraStatuses: CustomSureHitStatus[]
  ) {
    const col = step.color || '#38BDF8';
    const acc = step.accentColor || '#FFFFFF';
    const sz = Math.max(32, Math.min(160, step.size || 74));
    const hits = Math.max(1, Math.min(5, Math.round(step.hits || 1)));
    const dmg = Math.max(0, Math.min(35, step.damage || 0));
    const label = step.callout?.trim() || baseCallout || 'SURE-HIT!';
    const allStatuses = new Set<CustomSureHitStatus>(extraStatuses);
    if (step.status && step.status !== 'none') allStatuses.add(step.status);

    // Healing Ring targets the caster directly
    if (step.action === 'healing-ring') {
      const healAmt = Math.max(4, dmg || 10);
      owner.hp = Math.min(owner.maxHp, owner.hp + healAmt);
      this.spawnRing(owner.x, owner.y - 48, col, sz * 1.1);
      this.spawnRing(owner.x, owner.y - 48, acc, sz * 0.7);
      this.spawnFloatingText(owner.x, owner.y - 108, `+${healAmt} HP`, col);
      return;
    }

    if (foe.invulnTimer > 0) return;

    // Spawn bespoke visual effect per sure-hit step action
    if (step.action === 'sky-slash') {
      soundEngine.playSlash();
      for (let i = 0; i < Math.max(2, hits * 2); i++) {
        this.particles.push({
          x: foe.x + (Math.random() - 0.5) * sz,
          y: foe.y - 48 + (Math.random() - 0.5) * (sz * 0.8),
          vx: 0,
          vy: 0,
          size: sz * 1.1,
          life: 0.25,
          maxLife: 0.25,
          color: i % 2 === 0 ? col : acc,
          shape: 'slash',
          angle: (Math.random() - 0.5) * 3.1,
        });
      }
    } else if (step.action === 'cross-slash') {
      soundEngine.playSlash();
      for (const ang of [-0.72, 0.72]) {
        this.particles.push({
          x: foe.x,
          y: foe.y - 48,
          vx: 0,
          vy: 0,
          size: sz * 1.65,
          life: 0.3,
          maxLife: 0.3,
          color: ang < 0 ? col : acc,
          shape: 'slash',
          angle: ang,
        });
      }
      this.spawnRing(foe.x, foe.y - 48, acc, sz * 0.9);
      this.shakeAmount = Math.max(this.shakeAmount, 8);
    } else if (step.action === 'lightning-bolt') {
      for (let i = 0; i < hits; i++) {
        const bx = foe.x + (Math.random() - 0.5) * sz * 0.85;
        this.particles.push({
          x: bx,
          y: 0,
          endX: bx,
          endY: foe.y - 16,
          vx: 0,
          vy: 0,
          size: 6 + sz * 0.06,
          life: 0.28,
          maxLife: 0.28,
          color: i % 2 === 0 ? col : acc,
          shape: 'lightning',
        });
      }
      this.spawnRing(foe.x, foe.y - 24, acc, sz * 0.8);
      this.shakeAmount = Math.max(this.shakeAmount, 9);
    } else if (step.action === 'beam-rain') {
      for (let i = 0; i < hits; i++) {
        const px = foe.x + (hits === 1 ? 0 : (i - (hits - 1) / 2) * sz * 0.65);
        this.particles.push({
          x: px,
          y: 0,
          endX: px,
          endY: GROUND_Y,
          vx: 0,
          vy: 0,
          size: sz * 0.56,
          life: 0.36,
          maxLife: 0.36,
          color: i % 2 === 0 ? col : acc,
          shape: 'pillar',
        });
      }
      this.shakeAmount = Math.max(this.shakeAmount, 8);
    } else if (step.action === 'meteor-drop') {
      for (let i = 0; i < hits; i++) {
        const mx = foe.x + (i - (hits - 1) / 2) * sz * 0.55;
        this.spawnExplosion(mx, foe.y - 28, col, acc, 12);
        this.particles.push({
          x: mx + 120,
          y: 0,
          endX: mx,
          endY: GROUND_Y - 18,
          vx: 0,
          vy: 0,
          size: 10 + sz * 0.14,
          life: 0.32,
          maxLife: 0.32,
          color: col,
          shape: 'cut-line',
        });
      }
      this.shakeAmount = Math.max(this.shakeAmount, 12);
    } else if (step.action === 'gravity-crush') {
      this.spawnRing(foe.x, foe.y - 24, col, sz * 1.45);
      this.spawnRing(foe.x, GROUND_Y - 6, acc, sz * 1.2);
      foe.vy = Math.max(foe.vy, 720);
      this.shakeAmount = Math.max(this.shakeAmount, 10);
    } else if (step.action === 'void-eye') {
      this.spawnRing(foe.x, foe.y - 96, col, sz * 1.05);
      this.spawnRing(foe.x, foe.y - 96, acc, sz * 0.52);
      this.blackFlashInvertTimer = Math.max(this.blackFlashInvertTimer, 0.14);
      foe.framedTimer = Math.max(foe.framedTimer, 0.65);
      foe.frozenBy = 'naoya';
    } else if (step.action === 'freeze-spike') {
      for (let i = 0; i < Math.min(5, hits + 2); i++) {
        const sx = foe.x + (i - Math.min(4, hits + 1) / 2) * 26;
        this.particles.push({
          x: sx,
          y: GROUND_Y,
          endX: sx + (Math.random() - 0.5) * 18,
          endY: foe.y - sz * 1.25,
          vx: 0,
          vy: 0,
          size: 9,
          life: 0.32,
          maxLife: 0.32,
          color: i % 2 === 0 ? col : acc,
          shape: 'cut-line',
        });
      }
    } else if (step.action === 'poison-cloud') {
      for (let i = 0; i < 10; i++) {
        this.particles.push({
          x: foe.x + (Math.random() - 0.5) * sz * 1.2,
          y: foe.y - 20 - Math.random() * 70,
          vx: (Math.random() - 0.5) * 90,
          vy: -40 - Math.random() * 60,
          size: 16 + Math.random() * 14,
          life: 0.55,
          maxLife: 0.55,
          color: i % 2 === 0 ? col : acc,
          shape: 'circle',
        });
      }
      foe.poisonTimer = Math.max(foe.poisonTimer, 3.2);
    } else if (step.action === 'soul-drain') {
      this.particles.push({
        x: owner.x,
        y: owner.y - 48,
        endX: foe.x,
        endY: foe.y - 48,
        vx: 0,
        vy: 0,
        size: 8,
        life: 0.32,
        maxLife: 0.32,
        color: col,
        shape: 'lightning',
      });
      this.spawnRing(owner.x, owner.y - 48, acc, 68);
      owner.hp = Math.min(owner.maxHp, owner.hp + Math.max(3, Math.round(dmg * 0.85)));
    } else if (step.action === 'shockwave-ring') {
      for (let i = 0; i < Math.min(3, hits + 1); i++) {
        this.spawnRing(foe.x, foe.y - 48, i % 2 === 0 ? col : acc, sz * (0.85 + i * 0.45));
      }
      this.shakeAmount = Math.max(this.shakeAmount, 7);
    } else if (step.action === 'flame-pillar') {
      this.particles.push({
        x: foe.x,
        y: GROUND_Y - sz * 2.4,
        endX: foe.x,
        endY: GROUND_Y,
        vx: 0,
        vy: 0,
        size: sz * 0.72,
        life: 0.38,
        maxLife: 0.38,
        color: col,
        shape: 'pillar',
      });
      this.spawnExplosion(foe.x, GROUND_Y - 30, col, acc, 12);
      foe.burnTimer = Math.max(foe.burnTimer ?? 0, 2.8);
    } else if (step.action === 'domain-burst') {
      this.spawnExplosion(foe.x, foe.y - 44, col, acc, 18 + hits * 3);
      this.spawnRing(foe.x, foe.y - 44, acc, sz * 1.45);
      this.shakeAmount = Math.max(this.shakeAmount, 13);
    } else if (step.action === 'afterimage-slash') {
      soundEngine.playSlash();
      this.particles.push({
        x: foe.x - sz * 1.15,
        y: foe.y - 48,
        endX: foe.x + sz * 1.15,
        endY: foe.y - 52,
        vx: 0,
        vy: 0,
        size: 12,
        life: 0.24,
        maxLife: 0.24,
        color: col,
        shape: 'cut-line',
      });
      this.particles.push({
        x: foe.x,
        y: foe.y - 50,
        vx: 0,
        vy: 0,
        size: sz * 1.4,
        life: 0.26,
        maxLife: 0.26,
        color: acc,
        shape: 'slash',
        angle: 0,
      });
    }

    let kbX = step.action === 'shockwave-ring' ? Math.sign(foe.x - owner.x || 1) * 260 : 0;
    let kbY = step.action === 'flame-pillar' ? -290 : step.action === 'gravity-crush' ? 220 : 0;
    let hitstun = 0.22;
    let guardBreak = false;

    if (allStatuses.has('freeze')) {
      foe.framedTimer = Math.max(foe.framedTimer, 0.55);
      foe.frozenBy = 'naoya';
      hitstun = Math.max(hitstun, 0.42);
    }
    if (allStatuses.has('burn')) foe.burnTimer = Math.max(foe.burnTimer ?? 0, 2.8);
    if (allStatuses.has('poison')) foe.poisonTimer = Math.max(foe.poisonTimer, 3.0);
    if (allStatuses.has('pull')) kbX = Math.sign(owner.x - foe.x || 1) * 180;
    if (allStatuses.has('gravity')) {
      foe.vy = Math.max(foe.vy, 620);
      kbY = 200;
    }
    if (allStatuses.has('lift')) kbY = -280;
    if (allStatuses.has('drain')) {
      owner.hp = Math.min(owner.maxHp, owner.hp + dmg * 0.75);
    }
    if (allStatuses.has('invert')) {
      this.blackFlashInvertTimer = Math.max(this.blackFlashInvertTimer, 0.12);
      foe.facing = (foe.facing === 1 ? -1 : 1) as 1 | -1;
    }
    if (allStatuses.has('guard-break')) {
      guardBreak = true;
      foe.blocking = false;
    }

    if (dmg > 0) {
      this.applyHit(owner, foe, {
        damage: dmg,
        hitstun,
        knockbackX: kbX,
        knockbackY: kbY,
        guardBreak,
        unblockable: true,
        heavy: step.action === 'domain-burst' || step.action === 'meteor-drop' || step.action === 'beam-rain',
        color: col,
        label,
      });
    }
  }


  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;

      const attacker = p.ownerSlot === 'p1' ? this.p1 : this.p2;
      const target = p.ownerSlot === 'p1' ? this.p2 : this.p1;

      if (p.customMeta) {
        const remove = this.updateCustomProjectile(p, attacker, target, dt);
        if (remove) this.projectiles.splice(i, 1);
        continue;
      }

      if (p.kind === 'beam-ray') {
        const ox = p.originX ?? p.x;
        const oy = p.originY ?? p.y;
        const bDir = p.beamDir ?? 1;
        const bLen = p.beamLength ?? 700;
        const endX = ox + bDir * bLen;
        const minX = Math.min(ox, endX) - 24;
        const maxX = Math.max(ox, endX) + 24;
        const isTargetGiant = this.isGiantFighter(target);
        const hitX = p.beamVertical
          ? Math.abs(target.x - ox) < p.radius + (isTargetGiant ? 48 : 28)
          : target.x >= minX && target.x <= maxX;
        const hitY = p.beamVertical
          ? target.y >= oy && target.y <= GROUND_Y + 24
          : Math.abs(target.y - (isTargetGiant ? 112 : 46) - oy) < p.radius + (isTargetGiant ? 112 : 54);
        if (Math.random() < 0.78) {
          const sparkX = p.beamVertical
            ? ox + (Math.random() - 0.5) * p.radius * 1.3
            : Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, endX)) + (Math.random() - 0.5) * 28;
          const sparkY = p.beamVertical ? GROUND_Y - 8 : oy + (Math.random() - 0.5) * p.radius;
          const isIceBeam =
            p.moveId === 'frost-calm' || p.moveId === 'max-frost-calm' || p.moveId === 'subzero-pillar';
          this.particles.push({
            x: sparkX,
            y: sparkY,
            vx: p.beamVertical ? (Math.random() - 0.5) * 340 : -bDir * (140 + Math.random() * 220),
            vy: p.beamVertical ? -140 - Math.random() * 260 : (Math.random() - 0.5) * 260,
            size: isIceBeam ? 7 + Math.random() * 5 : 4.5 + Math.random() * 4,
            life: isIceBeam ? 0.36 : 0.24,
            maxLife: isIceBeam ? 0.36 : 0.24,
            color: Math.random() < 0.4 ? '#FFFFFF' : p.color,
            shape: isIceBeam ? 'ice-crystal' : 'spark',
            gravity: isIceBeam ? 240 : undefined,
          });
        }
        if (!p.hitTargets.has(target.slot) && hitX && hitY && p.damage > 0) {
          p.hitTargets.add(target.slot);
          if (p.moveId === 'frost-calm' || p.moveId === 'max-frost-calm' || p.moveId === 'subzero-pillar') {
            target.framedTimer = Math.max(target.framedTimer, p.moveId === 'frost-calm' ? 0.95 : 1.35);
            target.frozenBy = 'uraume';
            for (let ic = 0; ic < 10; ic++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 90 + Math.random() * 210;
              this.particles.push({
                x: target.x + (Math.random() - 0.5) * 24,
                y: target.y - 48 + (Math.random() - 0.5) * 32,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 90,
                size: 7 + Math.random() * 6,
                life: 0.48,
                maxLife: 0.48,
                color: ic % 2 === 0 ? '#E0F2FE' : '#38BDF8',
                shape: 'ice-crystal',
                angle: Math.random() * Math.PI,
                gravity: 280,
              });
            }
          }
          this.applyHit(attacker, target, {
            damage: p.damage,
            hitstun: p.hitstun,
            knockbackX: p.beamVertical ? p.knockbackX * (target.x >= ox ? 1 : -1) : p.knockbackX * bDir,
            knockbackY: p.knockbackY,
            guardBreak: p.guardBreak,
            unblockable: p.unblockable,
            heavy: true,
            color: p.color,
            label:
              p.moveId === 'cannon-barrage'
                ? 'METEORIC SKY BEAM!'
                : p.moveId === 'granite-blast' || p.moveId === 'max-granite-blast'
                ? 'GRANITE BLAST'
                : p.moveId === 'uzumaki-cannon' || p.moveId === 'mini-uzumaki'
                ? 'UZUMAKI!'
                : p.moveId === 'frost-calm' || p.moveId === 'max-frost-calm'
                ? 'FROST CALM FREEZE!'
                : p.moveId === 'subzero-pillar'
                ? 'SUBZERO PILLAR!'
                : p.moveId === 'ryu-m1-ray'
                ? 'ENERGY RAY'
                : undefined,
          });
          this.spawnExplosion(target.x, p.beamVertical ? target.y - 45 : oy, p.color, p.accentColor, 26);
          this.spawnRing(target.x, p.beamVertical ? target.y - 45 : oy, '#FFFFFF', p.radius * 2.1);
        } else if (
          p.hitTargets.has(target.slot) &&
          hitX &&
          hitY &&
          p.damage > 0 &&
          p.life > 0.12 &&
          (p.moveId === 'granite-blast' ||
            p.moveId === 'max-granite-blast' ||
            p.moveId === 'cannon-barrage' ||
            p.moveId === 'uzumaki-cannon' ||
            p.moveId === 'tsunami-beam' ||
            p.moveId === 'max-frost-calm' ||
            p.moveId === 'fanta-ocean' ||
            p.moveId === 'sky-lightning-bolt' ||
            p.moveId === 'soul-resonance' ||
            p.moveId === 'subzero-pillar' ||
            p.moveId === 'sketchbook-drop')
        ) {
          p.multiHitTick += dt;
          if (p.multiHitTick >= 0.34 && target.invulnTimer <= 0) {
            p.multiHitTick = 0;
            this.applyHit(attacker, target, {
              damage: p.moveId === 'granite-blast' ? 3 : 4.2,
              hitstun: 0.28,
              knockbackX: p.beamVertical ? 0 : 180 * bDir,
              knockbackY: p.beamVertical ? -90 : 0,
              guardBreak: false,
              unblockable: p.unblockable,
              heavy: false,
              color: p.color,
            });
            this.spawnExplosion(target.x, p.beamVertical ? target.y - 45 : oy, p.color, '#FFFFFF', 10);
          }
        }
        if (p.life <= 0) {
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      if (p.homing) {
        const tx = target.x - p.x;
        const ty = target.y - 48 - p.y;
        const d = Math.hypot(tx, ty) || 1;
        const spd = Math.hypot(p.vx, p.vy) || 620;
        const desiredVx = (tx / d) * spd;
        const desiredVy = (ty / d) * spd;
        const turnRate = Math.min(1, dt * 5.2);
        p.vx += (desiredVx - p.vx) * turnRate;
        p.vy += (desiredVy - p.vy) * turnRate;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.kind === 'bird-flock' && Math.random() < 0.42) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 12,
          y: p.y + (Math.random() - 0.5) * 12,
          vx: -p.vx * 0.12 + (Math.random() - 0.5) * 60,
          vy: 20 + Math.random() * 50,
          size: 7 + Math.random() * 4,
          life: 0.42,
          maxLife: 0.42,
          color: Math.random() < 0.5 ? '#18181B' : '#A855F7',
          shape: 'feather',
          angle: Math.random() * Math.PI,
          gravity: 135,
        });
      } else if ((p.moveId === 'ice-lances' || p.moveId === 'glacier-spears') && Math.random() < 0.48) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 14,
          y: p.y + (Math.random() - 0.5) * 14,
          vx: -p.vx * 0.08 + (Math.random() - 0.5) * 45,
          vy: -20 + Math.random() * 40,
          size: 6 + Math.random() * 4,
          life: 0.34,
          maxLife: 0.34,
          color: Math.random() < 0.5 ? '#E0F2FE' : '#38BDF8',
          shape: 'ice-crystal',
          angle: Math.random() * Math.PI,
          gravity: 200,
        });
      } else if ((p.kind === 'nue-swoop' || attacker.characterId === 'kashimo') && Math.random() < 0.45) {
        this.particles.push({
          x: p.x,
          y: p.y,
          endX: p.x + (Math.random() - 0.5) * 34,
          endY: p.y + (Math.random() - 0.5) * 34,
          vx: 0,
          vy: 0,
          size: 3,
          life: 0.16,
          maxLife: 0.16,
          color: attacker.characterId === 'kashimo' ? '#67E8F9' : '#FDE047',
          shape: 'lightning',
        });
      }

      if ((p.kind === 'volley' || p.kind === 'supernova-orb' || p.kind === 'homing-blast' || p.kind === 'bird-flock') && p.y >= GROUND_Y - 14) {
        p.y = GROUND_Y - 14;
        p.vy = -Math.abs(p.vy) * 0.5 - 80;
      }

      const isTargetGiant = this.isGiantFighter(target);
      const targetCenterY = target.y - (isTargetGiant ? 112 : 46);
      const dist = Math.hypot(target.x - p.x, (targetCenterY - p.y) * (isTargetGiant ? 0.55 : 1));

      if (p.kind === 'meteor-drop') {
        const isBajrang =
          p.moveId === 'bajrang-gun' || p.moveId === 'su-luffy-bajrang-max' || p.moveId === 'super-luffy';
        if (Math.random() < 0.72) {
          this.particles.push({
            x: p.x + (Math.random() - 0.5) * (isBajrang ? 140 : 90),
            y: p.y - (isBajrang ? 48 : 30),
            vx: (Math.random() - 0.5) * (isBajrang ? 160 : 90),
            vy: -130 - Math.random() * 140,
            size: isBajrang ? 9 + Math.random() * 8 : 7 + Math.random() * 6,
            life: 0.35,
            maxLife: 0.35,
            color: isBajrang
              ? Math.random() < 0.45 ? '#FFFFFF' : Math.random() < 0.7 ? '#EF4444' : '#09090B'
              : Math.random() < 0.5 ? '#F97316' : '#FEF08A',
            shape: isBajrang && Math.random() < 0.45 ? 'lightning' : 'circle',
            endX: isBajrang ? p.x + (Math.random() - 0.5) * 190 : undefined,
            endY: isBajrang ? p.y - 20 + (Math.random() - 0.5) * 120 : undefined,
          });
        }
        if (p.y >= GROUND_Y - 40 || (!p.hitTargets.has(target.slot) && dist < p.radius + 32)) {
          p.hitTargets.add(target.slot);
          p.life = 0;
          soundEngine.playBlackFlash();
          this.hitstopTimer = isBajrang ? 0.17 : 0.14;
          this.shakeAmount = isBajrang ? 32 : 28;
          this.blackFlashInvertTimer = isBajrang ? 0.12 : this.blackFlashInvertTimer;
          this.craterMarks.push({ x: p.x, width: isBajrang ? 210 : 148, alpha: 0.95 });
          if (this.craterMarks.length > 14) this.craterMarks.shift();
          this.spawnExplosion(p.x, GROUND_Y - 30, isBajrang ? '#EF4444' : '#EA580C', isBajrang ? '#FFFFFF' : '#FEF08A', isBajrang ? 38 : 36);
          this.spawnDebris(p.x, GROUND_Y, 0, isBajrang ? 26 : 20, '#475569');
          this.spawnRing(p.x, GROUND_Y - 30, isBajrang ? '#EF4444' : '#F97316', isBajrang ? 340 : 260);
          if (isBajrang) {
            this.spawnRing(p.x, GROUND_Y - 30, '#FFFFFF', 240);
            this.spawnRing(p.x, GROUND_Y - 30, '#FDE047', 160);
          }
          if (Math.abs(target.x - p.x) <= (isBajrang ? 280 : 240) && target.invulnTimer <= 0) {
            target.burnTimer = Math.max(target.burnTimer || 0, 5.0);
            const kbDir = target.x >= p.x ? 1 : -1;
            this.applyHit(attacker, target, {
              damage: p.damage,
              hitstun: p.hitstun,
              knockbackX: p.knockbackX * kbDir,
              knockbackY: p.knockbackY,
              guardBreak: true,
              unblockable: true,
              heavy: true,
              color: p.color,
              label: isBajrang ? 'BAJRANG GUN!' : 'MAXIMUM: METEOR!',
              skipSound: true,
            });
          }
        }
        if (p.life <= 0) {
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      if (p.kind === 'beam' && p.moveId === 'hollow-purple' && Math.random() < 0.72) {
        this.spawnRing(p.x, p.y, '#A855F7', p.radius * 1.45);
        this.spawnDebris(p.x, GROUND_Y, Math.sign(p.vx) || 1, 2, '#475569');
      }

      if (p.moveId === 'yuki-super-black-hole') {
        p.vx = 0;
        p.vy = 0;
        if (dist <= p.radius + 90) {
          const pullDx = p.x - target.x;
          const pullDy = p.y - targetCenterY;
          const pullD = Math.hypot(pullDx, pullDy) || 1;
          target.x += (pullDx / pullD) * Math.min(pullD, 620 * dt);
          target.y += (pullDy / pullD) * Math.min(pullD, 480 * dt);
          target.grounded = target.y >= GROUND_Y;
        }
        if (Math.random() < 0.72) {
          const ang = Math.random() * Math.PI * 2;
          const rad = 110 + Math.random() * 170;
          const sx = p.x + Math.cos(ang) * rad;
          const sy = p.y + Math.sin(ang) * rad;
          this.particles.push({
            x: sx,
            y: sy,
            vx: (p.x - sx) * 4.4,
            vy: (p.y - sy) * 4.4,
            size: 4.5 + Math.random() * 3,
            life: 0.28,
            maxLife: 0.28,
            color: Math.random() < 0.5 ? '#EC4899' : '#F59E0B',
            shape: 'spark',
          });
        }
        p.multiHitTick -= dt;
        if (!p.hitTargets.has(target.slot) && dist <= p.radius) {
          p.hitTargets.add(target.slot);
          this.applyHit(attacker, target, {
            damage: p.damage,
            hitstun: 1.4,
            knockbackX: 0,
            knockbackY: -120,
            guardBreak: true,
            unblockable: true,
            heavy: true,
            color: '#EC4899',
            label: 'BLACK HOLE!',
            skipSound: false,
          });
        }
        if (p.life <= 0) {
          this.spawnRing(p.x, p.y, '#F59E0B', 380);
          this.spawnExplosion(p.x, p.y, '#EC4899', '#FFFFFF', 22);
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      if (p.moveId === 'blue-singularity') {
        p.vx = 0;
        p.vy = 0;
        if (Math.random() < 0.42) {
          const ang = Math.random() * Math.PI * 2;
          const sx = p.x + Math.cos(ang) * 85;
          const sy = p.y + Math.sin(ang) * 85;
          this.particles.push({
            x: sx,
            y: sy,
            vx: (p.x - sx) * 5.2,
            vy: (p.y - sy) * 5.2,
            size: 4.5,
            life: 0.24,
            maxLife: 0.24,
            color: Math.random() < 0.5 ? '#38BDF8' : '#E0F2FE',
            shape: 'spark',
          });
        }
        if (p.life <= 0) {
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      if (p.kind === 'repel-blast' && (p.moveId === 'twin-red' || p.moveId === 'reversal-red')) {
        const blueOrb = this.projectiles.find((pr) => pr.moveId === 'blue-singularity' && pr.ownerSlot === p.ownerSlot);
        if (blueOrb && Math.hypot(p.x - blueOrb.x, p.y - blueOrb.y) <= 88) {
          const cx = blueOrb.x;
          const cy = blueOrb.y;
          p.life = 0;
          blueOrb.life = 0;
          soundEngine.playBlackFlash();
          soundEngine.playVoiceLine('gojo', 'Nine ropes, polarized light! Unlimited Hollow: 200% Purple!', 'high');
          this.hitstopTimer = 0.22;
          this.shakeAmount = 34;
          this.triggerCallout('UNLIMITED HOLLOW · 200% PURPLE!!', '#E879F9', 2.4);
          this.spawnExplosion(cx, cy, '#A855F7', '#38BDF8', 24);
          this.spawnRing(cx, cy, '#A855F7', 380);
          this.spawnRing(cx, cy, '#38BDF8', 300);
          this.spawnDebris(cx, GROUND_Y, 0, 14, '#475569');
          this.craterMarks.push({ x: cx, width: 220, alpha: 0.95 });
          if (this.craterMarks.length > 14) this.craterMarks.shift();
          if (Math.hypot(target.x - cx, targetCenterY - cy) <= 420 && target.invulnTimer <= 0) {
            const kbDir = target.x >= cx ? 1 : -1;
            this.applyHit(attacker, target, {
              damage: attacker.superAwakened ? 225 : 185,
              hitstun: 1.35,
              knockbackX: kbDir * 920,
              knockbackY: -540,
              guardBreak: true,
              unblockable: true,
              heavy: true,
              color: '#A855F7',
              label: '200% PURPLE!',
              skipSound: true,
            });
          }
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (p.kind === 'pull-orb') {
        p.vx *= Math.pow(0.18, dt);
        const pullRadius = p.moveId === 'max-blue' ? 280 : 185;
        if (dist < pullRadius && !target.blocking) {
          const pullDir = p.x >= target.x ? 1 : -1;
          target.x += pullDir * 440 * dt;
          target.y += (p.y - (target.y - 45)) * 6.5 * dt;
          target.grounded = target.y >= GROUND_Y;
          if (Math.random() < 0.5) {
            const ang = Math.random() * Math.PI * 2;
            const sx = p.x + Math.cos(ang) * 75;
            const sy = p.y + Math.sin(ang) * 75;
            this.particles.push({
              x: sx,
              y: sy,
              vx: (p.x - sx) * 5,
              vy: (p.y - sy) * 5,
              size: 4,
              life: 0.22,
              maxLife: 0.22,
              color: '#7DD3FC',
              shape: 'spark',
            });
          }
        }
        p.multiHitTick -= dt;
        if (dist < p.radius + 54 && p.multiHitTick <= 0) {
          p.multiHitTick = 0.2;
          const isFinalTick = p.life <= 0.22;
          const prevHp = target.hp;
          this.applyHit(attacker, target, {
            damage: p.damage / 3.5,
            hitstun: 0.45,
            knockbackX: isFinalTick ? p.knockbackX * attacker.facing : (p.x - target.x) * 2.2,
            knockbackY: isFinalTick ? p.knockbackY : -140,
            guardBreak: p.guardBreak,
            heavy: isFinalTick,
            color: p.color,
            label: isFinalTick ? (p.moveId === 'max-blue' ? 'BLUE MAX!' : 'LAPSE BLUE!') : undefined,
          });
          if (
            prevHp > 0 &&
            target.hp <= 0 &&
            attacker.characterId === 'gojo' &&
            (attacker.awakened || attacker.superAwakened) &&
            (p.moveId === 'max-blue' || p.moveId === 'lapse-blue')
          ) {
            for (let k = this.projectiles.length - 1; k >= 0; k--) {
              if (this.projectiles[k].moveId === 'blue-singularity' && this.projectiles[k].ownerSlot === attacker.slot) {
                this.projectiles.splice(k, 1);
              }
            }
            const orbY = Math.min(GROUND_Y - 125, target.y - 75);
            this.projectiles.push({
              id: this.nextProjId++,
              ownerSlot: attacker.slot,
              moveId: 'blue-singularity',
              kind: 'pull-orb',
              x: target.x,
              y: orbY,
              vx: 0,
              vy: 0,
              radius: 52,
              damage: 0,
              guardBreak: false,
              hitstun: 0,
              knockbackX: 0,
              knockbackY: 0,
              life: 11,
              maxLife: 11,
              color: '#0EA5E9',
              accentColor: '#E0F2FE',
              multiHitTick: 0,
              hitTargets: new Set(),
            });
            this.spawnRing(target.x, orbY, '#38BDF8', 110);
            this.triggerCallout('LAPSE BLUE KILL! SHOOT RED [2] AT BLUE ORB → 200% PURPLE!', '#38BDF8', 2.6);
          }
        }
      } else if (p.kind === 'target-pull' && !p.hitTargets.has(target.slot) && dist < p.radius + 40) {
        p.hitTargets.add(target.slot);
        const pullToX = attacker.x + attacker.facing * 75;
        const dirToAttacker = pullToX >= target.x ? 1 : -1;
        this.applyHit(attacker, target, {
          damage: p.damage,
          hitstun: p.hitstun,
          knockbackX: dirToAttacker * Math.min(540, Math.abs(pullToX - target.x) * 3.4),
          knockbackY: 0,
          guardBreak: p.guardBreak,
          heavy: true,
          color: p.color,
          label: attacker.characterId === 'toji' ? 'CHAIN PULL!' : attacker.characterId === 'uro' ? 'SKY PULL!' : 'TOAD PULL!',
        });
        this.spawnExplosion(p.x, p.y, p.color, p.accentColor, 14);
      } else if (!p.hitTargets.has(target.slot) && dist < p.radius + 38) {
        p.hitTargets.add(target.slot);
        const dir = p.vx !== 0 ? Math.sign(p.vx) : attacker.facing;
        if (attacker.characterId === 'ryu' && p.moveId === 'second-helping') {
          attacker.specialCooldown = Math.max(0, attacker.specialCooldown - 1.2);
        }
        if (attacker.characterId === 'jogo') {
          target.burnTimer = Math.max(target.burnTimer || 0, 4.0);
        } else if (attacker.characterId === 'kuro') {
          target.poisonTimer = Math.max(target.poisonTimer, 3.6);
        }
        if (p.kind === 'fuga-arrow' && p.moveId !== 'kamikaze-crow') {
          // Colossal JJS Furnace / Open Flame Pillar eruption!
          soundEngine.playBlackFlash();
          this.hitstopTimer = 0.14;
          this.shakeAmount = 26;
          this.craterMarks.push({ x: p.x, width: 138, alpha: 0.9 });
          if (this.craterMarks.length > 14) this.craterMarks.shift();
          this.particles.push({
            x: p.x,
            y: GROUND_Y,
            vx: 0,
            vy: 0,
            size: 118,
            life: 0.72,
            maxLife: 0.72,
            color: '#F97316',
            shape: 'pillar',
          });
          this.spawnRing(p.x, GROUND_Y - 24, '#FEF08A', 260);
          p.life = 0;
        } else if (p.kind === 'nue-swoop') {
          for (let b = 0; b < 3; b++) {
            this.particles.push({
              x: p.x + (b - 1) * 24,
              y: p.y - 90,
              endX: p.x + (b - 1) * 32,
              endY: GROUND_Y,
              vx: 0,
              vy: 0,
              size: 4,
              life: 0.28,
              maxLife: 0.28,
              color: '#FDE047',
              shape: 'lightning',
            });
          }
        } else if (p.kind === 'target-swarm') {
          if (p.moveId === 'icefall-smash') {
            target.framedTimer = Math.max(target.framedTimer, 0.95);
            target.frozenBy = 'uraume';
            for (let ic = 0; ic < 12; ic++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 110 + Math.random() * 220;
              this.particles.push({
                x: target.x + (Math.random() - 0.5) * 32,
                y: target.y - 52 + (Math.random() - 0.5) * 36,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 100,
                size: 8 + Math.random() * 6,
                life: 0.52,
                maxLife: 0.52,
                color: ic % 2 === 0 ? '#E0F2FE' : '#38BDF8',
                shape: 'ice-crystal',
                angle: Math.random() * Math.PI,
                gravity: 300,
              });
            }
          } else if (p.moveId === 'hairpin-detonation') {
            target.critMarkedTimer = 4.5;
            target.critSource = 'nobara';
            this.particles.push({
              x: target.x,
              y: target.y - 84,
              vx: 0,
              vy: -35,
              size: 16,
              life: 0.55,
              maxLife: 0.55,
              color: '#F43F5E',
              shape: 'kanji-stamp',
              text: '簪 HAIRPIN!',
            });
          } else if (p.moveId === 'spark-discharge') {
            for (let b = -1; b <= 2; b++) {
              this.particles.push({
                x: target.x + b * 24,
                y: 85,
                endX: target.x + b * 14,
                endY: target.y - 18,
                vx: 0,
                vy: 0,
                size: 5,
                life: 0.34,
                maxLife: 0.34,
                color: b % 2 === 0 ? '#67E8F9' : '#FFFFFF',
                shape: 'lightning',
              });
            }
          } else if (p.moveId === 'comedy-spotlight') {
            this.particles.push({
              x: target.x,
              y: target.y - 96,
              vx: 0,
              vy: -35,
              size: 17,
              life: 0.55,
              maxLife: 0.55,
              color: '#FDE047',
              shape: 'kanji-stamp',
              text: 'ENCORE!!',
            });
          }
        }
        this.applyHit(attacker, target, {
          damage: p.damage,
          hitstun: p.hitstun,
          knockbackX: p.knockbackX * dir,
          knockbackY: p.knockbackY,
          guardBreak: p.guardBreak,
          unblockable: p.unblockable,
          heavy: true,
          color: p.color,
          label:
            p.kind === 'fuga-arrow'
              ? p.moveId === 'kamikaze-crow'
                ? 'BIRD STRIKE'
                : 'FUGA · DIVINE FLAME!'
              : p.kind === 'world-slash'
              ? 'WORLD SLASH'
              : p.kind === 'nue-swoop'
              ? 'NUE LIGHTNING'
              : p.moveId === 'icefall-smash'
              ? 'ICEFALL FREEZE!'
              : p.moveId === 'spark-discharge'
              ? 'RETURN STROKE!'
              : p.moveId === 'hairpin-detonation'
              ? 'HAIRPIN!'
              : p.moveId === 'death-swarm-flood'
              ? 'DEATH SWARM!'
              : p.moveId === 'comedy-spotlight'
              ? 'SPOTLIGHT SMASH!'
              : undefined,
        });
        this.spawnExplosion(p.x, p.y, p.color, p.accentColor, 18);
        if (
          p.kind === 'repel-blast' ||
          p.kind === 'volley' ||
          p.kind === 'supernova-orb' ||
          p.kind === 'homing-blast' ||
          p.kind === 'bird-flock' ||
          p.kind === 'nue-swoop'
        ) {
          p.life = 0;
        }
      } else if (p.kind === 'nue-swoop' && p.y >= GROUND_Y - 12) {
        for (let b = 0; b < 3; b++) {
          this.particles.push({
            x: p.x + (b - 1) * 24,
            y: GROUND_Y - 120,
            endX: p.x + (b - 1) * 30,
            endY: GROUND_Y,
            vx: 0,
            vy: 0,
            size: 4,
            life: 0.28,
            maxLife: 0.28,
            color: '#FDE047',
            shape: 'lightning',
          });
        }
        this.spawnExplosion(p.x, GROUND_Y - 12, '#F59E0B', '#FEF08A', 16);
        p.life = 0;
      }

      if (p.life <= 0 || p.x < -120 || p.x > ARENA_WIDTH + 120) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateDomainClash(dt: number, p1Input: InputFlags, p2Input: InputFlags) {
    if (!this.domainClash) return;
    const clash = this.domainClash;
    clash.timer -= dt;

    if (
      p1Input.m1Pressed ||
      p1Input.awakenPressed ||
      p1Input.specialPressed ||
      p1Input.movePressed.some(Boolean)
    ) {
      this.pushDomainClash('p1');
    }
    if (
      p2Input.m1Pressed ||
      p2Input.awakenPressed ||
      p2Input.specialPressed ||
      p2Input.movePressed.some(Boolean)
    ) {
      this.pushDomainClash('p2');
    }

    if (Math.random() < 0.45) {
      const seamX = ARENA_WIDTH * clash.ratio;
      this.particles.push({
        x: seamX + (Math.random() - 0.5) * 20,
        y: 80 + Math.random() * (GROUND_Y - 100),
        vx: (Math.random() - 0.5) * 220,
        vy: (Math.random() - 0.5) * 140,
        size: 4,
        life: 0.28,
        maxLife: 0.28,
        color: Math.random() < 0.5 ? clash.p1Color : clash.p2Color,
        shape: 'spark',
      });
    }

    if (clash.timer <= 0 || clash.ratio >= 0.9 || clash.ratio <= 0.1) {
      const winnerSlot: 'p1' | 'p2' = clash.ratio >= 0.5 ? 'p1' : 'p2';
      const winner = winnerSlot === 'p1' ? this.p1 : this.p2;
      const loser = winnerSlot === 'p1' ? this.p2 : this.p1;
      const wCfg = CHARACTERS[winner.characterId];

      this.domainClash = null;
      loser.awakened = false;
      loser.awakenedTimer = 0;
      loser.ult = 0;

      // Shatter shockwave + massive ground fissure + screen shake!
      const shatterX = ARENA_WIDTH * 0.5;
      this.spawnRing(shatterX, GROUND_Y - 120, wCfg.awakeningColor, 360);
      this.spawnRing(shatterX, GROUND_Y - 120, '#FFFFFF', 240);
      this.spawnExplosion(shatterX, GROUND_Y - 120, wCfg.awakeningColor, '#FFFFFF', 26);
      this.craterMarks.push({ x: shatterX, width: 280, alpha: 1.0, color: wCfg.awakeningColor, seed: 7.7 });
      if (this.craterMarks.length > 16) this.craterMarks.shift();
      this.shakeAmount = Math.max(this.shakeAmount, 22);
      this.chromaticAmount = Math.max(this.chromaticAmount, 0.85);

      this.domainActive = {
        owner: winnerSlot,
        title: wCfg.awakeningTitle,
        color: wCfg.awakeningColor,
        timer: wCfg.awakeningDuration,
        maxTimer: wCfg.awakeningDuration,
        hasBarrier: wCfg.hasDomain,
        openProgress: 0.2,
        characterId: winner.characterId,
      };
      this.domainTickTimer = 0.65;

      soundEngine.playBlackFlash();
      this.hitstopTimer = 0.16;
      this.shakeAmount = 28;
      this.chromaticAmount = Math.max(this.chromaticAmount, 1.35);
      this.spawnExplosion(loser.x, loser.y - 45, wCfg.primaryColor, '#FFFFFF', 26);
      this.spawnRing(ARENA_WIDTH / 2, GROUND_Y - 120, wCfg.primaryColor, 420);
      this.triggerCallout(
        `DOMAIN SHATTER! ${wCfg.name.toUpperCase()} WINS CLASH!`,
        wCfg.primaryColor,
        2.5
      );
      this.applyHit(winner, loser, {
        damage: 18,
        hitstun: 1.0,
        knockbackX: 520 * (loser.x >= winner.x ? 1 : -1),
        knockbackY: -340,
        guardBreak: true,
        unblockable: true,
        heavy: true,
        color: wCfg.primaryColor,
        label: 'DOMAIN SHATTER!',
        skipSound: true,
      });
    }
  }

  private updateDomainEffects(dt: number) {
    if (!this.domainActive) return;
    const dom = this.domainActive;
    const owner = dom.owner === 'p1' ? this.p1 : this.p2;
    const foe = dom.owner === 'p1' ? this.p2 : this.p1;
    const hdMeta = dom.customSureHit?.sureHit?.handDrawn;
    const untilKo = Boolean(hdMeta?.untilKo);

    if (untilKo && foe.hp > 0 && owner.hp > 0 && !this.winner) {
      dom.timer = dom.maxTimer;
      owner.awakenedTimer = Math.max(owner.awakenedTimer, 6);
    } else {
      dom.timer -= dt;
    }
    dom.openProgress = Math.min(1, dom.openProgress + dt * 2.4);
    if (dom.timer <= 0 || (untilKo && (foe.hp <= 0 || owner.hp <= 0))) {
      this.domainActive = null;
      return;
    }

    this.domainTickTimer -= dt;
    if (this.domainTickTimer > 0) return;

    // Toji & Maki Passive: Zero Cursed Energy grants immunity to Domain sure-hit effects!
    if (!this.customFighters[foe.slot] && (foe.characterId === 'toji' || foe.characterId === 'maki')) {
      this.domainTickTimer = 2.6;
      this.spawnRing(foe.x, foe.y - 48, '#10B981', 58);
      this.spawnFloatingText(foe.x, foe.y - 102, 'ZERO CE IMMUNE', '#10B981');
      return;
    }

    // Custom Domain Sure-Hit execution: hand-drawn/teleport blitz first, step sequence second, legacy fallback third
    if (dom.customSureHit) {
      const cDom = dom.customSureHit;
      const isTeleportBlitz = Boolean(hdMeta?.teleportMode && hdMeta.teleportMode !== 'none');
      const minInterval = isTeleportBlitz ? 0.12 : 0.32;
      const rawInterval = hdMeta?.interval ?? cDom.sureHitInterval ?? 0.75;
      this.domainTickTimer = Math.max(minInterval, Math.min(2.4, rawInterval));
      const dmg = Math.max(1, Math.min(35, cDom.sureHitDamage || 6));
      const col = cDom.color || dom.color;
      const callout = cDom.sureHitCallout?.trim() || 'SURE-HIT!';

      if (cDom.sureHit) {
        this.executeCustomSureHit(owner, foe, cDom);
        return;
      }

      if (cDom.sureHitType === 'heal-aura') {
        owner.hp = Math.min(owner.maxHp, owner.hp + dmg * 1.4);
        owner.buffTimer = Math.max(owner.buffTimer, 1.5);
        this.spawnRing(owner.x, owner.y - 48, col, 95);
        this.spawnFloatingText(owner.x, owner.y - 104, `+${Math.round(dmg * 1.4)} ${callout}`, col);
        return;
      }

      if (foe.invulnTimer > 0) return;

      if (cDom.sureHitType === 'slash-barrage') {
        soundEngine.playSlash();
        for (let s = 0; s < 5; s++) {
          this.particles.push({
            x: foe.x + (Math.random() - 0.5) * 68,
            y: foe.y - 46 + (Math.random() - 0.5) * 56,
            vx: 0,
            vy: 0,
            size: 68 + Math.random() * 26,
            life: 0.2,
            maxLife: 0.2,
            color: s % 2 === 0 ? col : '#FFFFFF',
            shape: 'slash',
            angle: (Math.random() - 0.5) * 2.8,
          });
        }
        this.applyHit(owner, foe, {
          damage: dmg,
          hitstun: 0.16,
          knockbackX: 0,
          knockbackY: 0,
          guardBreak: false,
          unblockable: true,
          heavy: false,
          color: col,
          label: callout,
        });
      } else if (cDom.sureHitType === 'void-freeze') {
        foe.framedTimer = Math.max(foe.framedTimer, 0.55);
        foe.frozenBy = 'naoya';
        this.spawnRing(foe.x, foe.y - 48, col, 86);
        this.applyHit(owner, foe, {
          damage: dmg,
          hitstun: 0.42,
          knockbackX: 0,
          knockbackY: 0,
          guardBreak: true,
          unblockable: true,
          heavy: false,
          color: col,
          label: callout,
        });
      } else if (cDom.sureHitType === 'meteor-rain') {
        this.spawnExplosion(foe.x, foe.y - 36, col, '#FEF08A', 16);
        this.spawnRing(foe.x, foe.y - 24, col, 125);
        this.shakeAmount = Math.max(this.shakeAmount, 9);
        this.applyHit(owner, foe, {
          damage: dmg,
          hitstun: 0.3,
          knockbackX: (foe.x >= owner.x ? 1 : -1) * 140,
          knockbackY: -180,
          guardBreak: true,
          unblockable: true,
          heavy: true,
          color: col,
          label: callout,
        });
      } else if (cDom.sureHitType === 'lightning-strike') {
        this.particles.push({
          x: foe.x,
          y: 0,
          endX: foe.x,
          endY: foe.y - 24,
          vx: 0,
          vy: 0,
          size: 7,
          life: 0.24,
          maxLife: 0.24,
          color: col,
          shape: 'lightning',
        });
        this.spawnRing(foe.x, foe.y - 48, col, 90);
        this.shakeAmount = Math.max(this.shakeAmount, 8);
        this.applyHit(owner, foe, {
          damage: dmg,
          hitstun: 0.28,
          knockbackX: 0,
          knockbackY: -90,
          guardBreak: false,
          unblockable: true,
          heavy: false,
          color: col,
          label: callout,
        });
      } else if (cDom.sureHitType === 'soul-drain') {
        owner.hp = Math.min(owner.maxHp, owner.hp + dmg * 0.85);
        this.spawnRing(foe.x, foe.y - 48, col, 78);
        this.spawnRing(owner.x, owner.y - 48, col, 64);
        this.applyHit(owner, foe, {
          damage: dmg,
          hitstun: 0.18,
          knockbackX: Math.sign(owner.x - foe.x) * 90,
          knockbackY: 0,
          guardBreak: false,
          unblockable: true,
          heavy: false,
          color: col,
          label: callout,
        });
      } else if (cDom.sureHitType === 'gravity-crush') {
        foe.vy = Math.max(foe.vy, 680);
        this.spawnRing(foe.x, GROUND_Y - 6, col, 130);
        this.shakeAmount = Math.max(this.shakeAmount, 7);
        this.applyHit(owner, foe, {
          damage: dmg,
          hitstun: 0.26,
          knockbackX: 0,
          knockbackY: 220,
          guardBreak: true,
          unblockable: true,
          heavy: false,
          color: col,
          label: callout,
        });
      } else if (cDom.sureHitType === 'poison-bloom') {
        foe.poisonTimer = Math.max(foe.poisonTimer, 3.2);
        this.spawnExplosion(foe.x, foe.y - 45, '#4ADE80', col, 12);
        this.applyHit(owner, foe, {
          damage: dmg,
          hitstun: 0.14,
          knockbackX: 0,
          knockbackY: 0,
          guardBreak: false,
          unblockable: true,
          heavy: false,
          color: col,
          label: callout,
        });
      }
      return;
    }

    if (dom.characterId === 'sukuna' || dom.characterId === 'yuji') {
      this.domainTickTimer = 0.42;
      soundEngine.playSlash();
      for (let s = 0; s < 4; s++) {
        this.particles.push({
          x: foe.x + (Math.random() - 0.5) * 62,
          y: foe.y - 46 + (Math.random() - 0.5) * 52,
          vx: 0,
          vy: 0,
          size: 64 + Math.random() * 28,
          life: 0.18,
          maxLife: 0.18,
          color: s % 2 === 0 ? '#EF4444' : '#FFFFFF',
          shape: 'slash',
          angle: (Math.random() - 0.5) * 2.8,
        });
      }
      if (foe.invulnTimer <= 0) {
        this.applyHit(owner, foe, {
          damage: foe.blocking ? 1.5 : 3.0,
          hitstun: 0.14,
          knockbackX: 0,
          knockbackY: 0,
          guardBreak: false,
          unblockable: foe.blocking,
          heavy: false,
          color: '#DC2626',
        });
      }
    } else if (dom.characterId === 'mahito') {
      this.domainTickTimer = 1.1;
      if (foe.invulnTimer <= 0) {
        this.spawnRing(foe.x, foe.y - 45, '#818CF8', 72);
        if (!foe.blocking) {
          this.applyHit(owner, foe, {
            damage: 4.5,
            hitstun: 0.22,
            knockbackX: Math.sign(owner.x - foe.x) * 85,
            knockbackY: 0,
            guardBreak: false,
            heavy: false,
            color: '#818CF8',
            label: 'SOUL RESONANCE',
          });
        }
      }
    } else if (dom.characterId === 'yuta') {
      this.domainTickTimer = 1.25;
      this.spawnRing(foe.x, foe.y - 45, '#EC4899', 64);
      this.particles.push({
        x: foe.x,
        y: foe.y - 48,
        vx: 0,
        vy: 0,
        size: 70,
        life: 0.24,
        maxLife: 0.24,
        color: '#EC4899',
        shape: 'slash',
        angle: -0.7,
      });
      if (!foe.blocking && foe.invulnTimer <= 0) {
        this.applyHit(owner, foe, {
          damage: 4,
          hitstun: 0.18,
          knockbackX: 40 * owner.facing,
          knockbackY: 0,
          guardBreak: false,
          heavy: false,
          color: '#EC4899',
        });
      }
    } else if (dom.characterId === 'megumi') {
      this.domainTickTimer = 1.25;
      if (foe.grounded && !foe.blocking && foe.invulnTimer <= 0) {
        this.spawnExplosion(foe.x, GROUND_Y - 12, '#0EA5E9', '#090b10', 10);
        this.applyHit(owner, foe, {
          damage: 4,
          hitstun: 0.2,
          knockbackX: 0,
          knockbackY: 0,
          guardBreak: false,
          heavy: false,
          color: '#38BDF8',
        });
      }
    } else if (dom.characterId === 'hanami') {
      this.domainTickTimer = 1.25;
      owner.hp = Math.min(owner.maxHp, owner.hp + 2);
      if (!foe.blocking && foe.invulnTimer <= 0) {
        this.spawnExplosion(foe.x, GROUND_Y - 16, '#22C55E', '#F472B6', 12);
        this.applyHit(owner, foe, {
          damage: 4.5,
          hitstun: 0.22,
          knockbackX: 0,
          knockbackY: 0,
          guardBreak: false,
          heavy: false,
          color: '#22C55E',
          label: 'ROOT SURGE',
        });
      }
    } else if (dom.characterId === 'gojo') {
      this.domainTickTimer = 1.65;
      if (foe.invulnTimer <= 0 && !foe.hInvulnActive) {
        foe.blocking = false;
        foe.hitstunTimer = Math.max(foe.hitstunTimer, 1.7);
        if (foe.ragdollTimer <= 0) foe.vx = 0;
        foe.hp = Math.max(0, foe.hp - 2.5);
        this.spawnRing(foe.x, foe.y - 48, '#818CF8', 82);
        this.spawnFloatingText(foe.x, foe.y - 102, 'VOID OVERLOAD!', '#818CF8');
      }
    } else if (dom.characterId === 'naoya') {
      this.domainTickTimer = 0.85;
      if (Math.abs(foe.vx) > 65 && !foe.blocking && foe.invulnTimer <= 0) {
        owner.projectionMeter = Math.min(99, owner.projectionMeter + 24);
        this.spawnRing(foe.x, foe.y - 48, '#F59E0B', 72);
        this.applyHit(owner, foe, {
          damage: 4,
          hitstun: 0.2,
          knockbackX: 0,
          knockbackY: 0,
          guardBreak: false,
          heavy: false,
          color: '#F59E0B',
          label: '24FPS VIOLATION',
        });
      }
    } else if (dom.characterId === 'uro') {
      this.domainTickTimer = 1.1;
      if (foe.invulnTimer <= 0) {
        this.spawnRing(foe.x, foe.y - 48, '#7DD3FC', 84);
        this.spawnRing(foe.x, foe.y - 48, '#FFFFFF', 46);
        if (!foe.blocking) {
          this.applyHit(owner, foe, {
            damage: 4.5,
            hitstun: 0.22,
            knockbackX: 0,
            knockbackY: -60,
            guardBreak: false,
            heavy: false,
            color: '#7DD3FC',
            label: 'THIN ICE SURE-HIT',
          });
        }
      }
    } else if (dom.characterId === 'jogo') {
      this.domainTickTimer = 1.15;
      if (foe.invulnTimer <= 0) {
        foe.burnTimer = Math.max(foe.burnTimer || 0, 2.8);
        this.spawnExplosion(foe.x, GROUND_Y - 14, '#EA580C', '#FEF08A', 12);
        if (!foe.blocking) {
          this.applyHit(owner, foe, {
            damage: 4.5,
            hitstun: 0.2,
            knockbackX: 0,
            knockbackY: -65,
            guardBreak: false,
            heavy: false,
            color: '#F97316',
            label: 'COFFIN HEAT',
          });
        }
      }
    } else if (dom.characterId === 'kenjaku') {
      this.domainTickTimer = 1.05;
      if (foe.invulnTimer <= 0) {
        this.spawnRing(foe.x, GROUND_Y - 12, '#9333EA', 92);
        this.spawnExplosion(foe.x, foe.y - 46, '#9333EA', '#F59E0B', 10);
        if (!foe.blocking) {
          this.applyHit(owner, foe, {
            damage: 4.5,
            hitstun: 0.24,
            knockbackX: 0,
            knockbackY: 240,
            guardBreak: false,
            heavy: false,
            color: '#9333EA',
            label: 'WOMB GRAVITY',
          });
        }
      }
    } else if (dom.characterId === 'dagon') {
      this.domainTickTimer = 0.95;
      if (foe.invulnTimer <= 0) {
        this.spawnRing(foe.x, foe.y - 48, '#06B6D4', 82);
        this.spawnExplosion(foe.x, foe.y - 48, '#06B6D4', '#E0F2FE', 10);
        if (!foe.blocking) {
          this.applyHit(owner, foe, {
            damage: 4.5,
            hitstun: 0.2,
            knockbackX: 40 * (foe.x >= owner.x ? -1 : 1),
            knockbackY: -45,
            guardBreak: false,
            heavy: false,
            color: '#06B6D4',
            label: 'DEATH SWARM!',
          });
        }
      }
    }
  }

  private triggerBlackFlash(attacker: FighterState, target: FighterState, baseDamage: number) {
    soundEngine.playBlackFlash();
    soundEngine.playVoiceLine(attacker.characterId, 'Black Flash!', 'high');
    this.hitstopTimer = 0.13;
    this.blackFlashInvertTimer = 0.14;
    this.shakeAmount = 26;
    this.chromaticAmount = Math.max(this.chromaticAmount, 1.2);
    attacker.ult = Math.min(100, attacker.ult + 16);
    attacker.buffTimer = Math.max(attacker.buffTimer, 8);
    this.spawnExplosion(target.x, target.y - 45, '#EF4444', '#09090B', 30);
    this.spawnRing(target.x, target.y - 45, '#EF4444', 210);
    for (let b = 0; b < 6; b++) {
      const ang = (b * Math.PI) / 3 + 0.25;
      this.particles.push({
        x: target.x,
        y: target.y - 48,
        endX: target.x + Math.cos(ang) * 145,
        endY: target.y - 48 + Math.sin(ang) * 135,
        vx: 0,
        vy: 0,
        size: 5,
        life: 0.28,
        maxLife: 0.28,
        color: b % 2 === 0 ? '#DC2626' : '#09090B',
        shape: 'lightning',
      });
    }
    this.triggerCallout('BLACK FLASH!', '#EF4444', 1.3);
    this.applyHit(attacker, target, {
      damage: baseDamage * 1.45,
      hitstun: 0.85,
      knockbackX: 600 * attacker.facing,
      knockbackY: -360,
      guardBreak: true,
      unblockable: true,
      heavy: true,
      color: '#EF4444',
      label: 'BLACK FLASH!',
      skipSound: true,
    });
  }

  private inMeleeRange(attacker: FighterState, foe: FighterState, range: number): boolean {
    const anyGiant = this.isGiantFighter(attacker) || this.isGiantFighter(foe);
    const effectiveRange = this.isGiantFighter(attacker) ? Math.max(range, 165) : range;
    const dx = foe.x - attacker.x;
    const facingMatch =
      attacker.facing === 1 ? dx >= -42 && dx <= effectiveRange : dx <= 42 && dx >= -effectiveRange;
    const dy = Math.abs(foe.y - attacker.y);
    return facingMatch && dy <= (anyGiant ? 185 : 115);
  }

  private applyHit(
    attacker: FighterState,
    target: FighterState,
    opts: {
      damage: number;
      hitstun: number;
      knockbackX: number;
      knockbackY: number;
      guardBreak: boolean;
      unblockable?: boolean;
      heavy: boolean;
      projectionGain?: number;
      color: string;
      label?: string;
      skipSound?: boolean;
    }
  ) {
    if (target.invulnTimer > 0 || target.hInvulnActive) return;

    // Apply active Form/Emerald damage multiplier
    const activeForm = this.getActiveForm(attacker);
    if (activeForm && activeForm.damageMult !== 1) {
      opts = { ...opts, damage: opts.damage * activeForm.damageMult };
    }

    if (target.activeAction?.counterActive) {
      const counterMoveId = target.activeAction.moveId;
      const isHeadSplitter = counterMoveId === 'head-splitter';
      target.activeAction = null;
      soundEngine.playBlackFlash();
      this.hitstopTimer = isHeadSplitter ? 0.16 : 0.1;
      this.shakeAmount = isHeadSplitter ? 24 : 14;
      if (isHeadSplitter) {
        this.blackFlashInvertTimer = 0.12;
        for (let c = 0; c < 4; c++) {
          const ang = (c * Math.PI) / 4;
          this.particles.push({
            x: attacker.x - Math.cos(ang) * 78,
            y: attacker.y - 52 - Math.sin(ang) * 78,
            endX: attacker.x + Math.cos(ang) * 78,
            endY: attacker.y - 52 + Math.sin(ang) * 78,
            vx: 0,
            vy: 0,
            size: 6,
            life: 0.34,
            maxLife: 0.34,
            color: c % 2 === 0 ? '#A855F7' : '#FFFFFF',
            shape: 'cut-line',
          });
        }
      }
      const tCfg = CHARACTERS[target.characterId];
      this.spawnRing(target.x, target.y - 45, isHeadSplitter ? '#A855F7' : tCfg.primaryColor, isHeadSplitter ? 210 : 140);
      let counterDamage = 16;
      let counterKbX = 480;
      let counterKbY = -320;
      let counterLabel: string | undefined;
      if (isHeadSplitter) {
        counterDamage = 40;
        counterKbX = 880;
        counterKbY = -460;
        counterLabel = 'HEAD SPLITTER!';
        this.triggerCallout('HEAD SPLITTER!', '#C084FC', 1.4);
      } else if (counterMoveId === 'lucky-parry' || counterMoveId === 'pen-spear-counter') {
        counterDamage = 25;
        counterKbX = 540;
        counterLabel = counterMoveId === 'lucky-parry' ? 'MIRACLE COUNTER!' : 'FORESIGHT PARRY!';
      } else if (counterMoveId === 'manji-kick' || counterMoveId === 'defense-response') {
        counterDamage = 18;
        counterLabel = counterMoveId === 'manji-kick' ? 'MANJI KICK!' : 'DEFENSE RESPONSE!';
      } else if (target.characterId === 'hakari') {
        target.ult = Math.min(100, target.ult + 22);
        this.spawnFloatingText(target.x, target.y - 95, 'FEVER COUNTER +22% ULT', '#10B981');
      } else if (target.mahoragaActive) {
        counterDamage = 22;
        target.hp = Math.min(target.maxHp, target.hp + 18);
        this.spawnRing(target.x, target.y - 185, '#F59E0B', 110);
        this.spawnFloatingText(target.x, target.y - 210, 'MAHORAGA ADAPTED! +18 HP', '#F59E0B');
      } else {
        this.spawnFloatingText(target.x, target.y - 95, `${tCfg.specialName.toUpperCase()}!`, tCfg.primaryColor);
      }
      this.applyHit(target, attacker, {
        damage: counterDamage,
        hitstun: isHeadSplitter ? 1.1 : 0.8,
        knockbackX: counterKbX * (attacker.x >= target.x ? 1 : -1),
        knockbackY: counterKbY,
        guardBreak: true,
        unblockable: isHeadSplitter,
        heavy: true,
        color: isHeadSplitter ? '#C084FC' : tCfg.primaryColor,
        label: counterLabel,
      });
      return;
    }

    const isFacingAttacker =
      (target.facing === 1 && attacker.x >= target.x - 24) || (target.facing === -1 && attacker.x <= target.x + 24);
    if (target.blocking && isFacingAttacker && !opts.unblockable) {
      if (opts.guardBreak) {
        target.blocking = false;
        target.guardBrokenTimer = 1.15;
        target.hitstunTimer = 1.15;
        target.hp = Math.max(0, target.hp - opts.damage * 0.7);
        soundEngine.playGuardBreak();
        this.hitstopTimer = 0.085;
        this.shakeAmount = 12;
        this.spawnExplosion(target.x, target.y - 45, '#EF4444', '#FFFFFF', 14);
        this.spawnFloatingText(target.x, target.y - 102, 'GUARD BREAK!', '#EF4444');
        this.triggerCallout('GUARD BREAK!', '#EF4444', 1.0);
        return;
      } else {
        target.hp = Math.max(0, target.hp - opts.damage * 0.12);
        target.vx = Math.sign(opts.knockbackX || attacker.facing) * 130;
        soundEngine.playBlock();
        this.spawnRing(target.x + target.facing * 18, target.y - 48, '#38BDF8', 42);
        this.spawnFloatingText(target.x, target.y - 92, 'BLOCKED', '#94A3B8');
        return;
      }
    }

    let finalDamage = opts.damage;
    if (attacker.buffTimer > 0) finalDamage *= 1.15;
    if (attacker.characterId === 'ryu' && attacker.awakened) finalDamage *= 1.18;
    if (
      this.domainActive?.customSureHit?.world &&
      this.domainActive.owner === attacker.slot &&
      this.domainActive.customSureHit.world.damageBuff > 1
    ) {
      finalDamage *= Math.min(2.2, this.domainActive.customSureHit.world.damageBuff);
    }
    if (target.critMarkedTimer > 0) {
      finalDamage *= 1.35;
      const src = target.critSource ?? (attacker.characterId === 'charles' ? 'charles' : attacker.characterId === 'nobara' ? 'nobara' : 'nanami');
      target.critMarkedTimer = 0;
      target.critSource = undefined;
      if (src === 'nanami') {
        for (let r = 0; r < 2; r++) {
          this.particles.push({
            x: target.x - 42,
            y: target.y - 52 + (r - 0.5) * 20,
            endX: target.x + 42,
            endY: target.y - 52 - (r - 0.5) * 20,
            vx: 0,
            vy: 0,
            size: 3.5,
            life: 0.34,
            maxLife: 0.34,
            color: '#FBBF24',
            shape: 'ratio-line',
          });
        }
      }
      this.spawnFloatingText(
        target.x,
        target.y - 112,
        src === 'charles' ? 'FORESIGHT CRIT!' : src === 'nobara' ? 'RESONANCE CRIT!' : '7:3 CRITICAL!',
        src === 'nobara' ? '#F43F5E' : src === 'charles' ? '#F97316' : '#FBBF24'
      );
    }

    // Gojo Infinity passive barrier mitigation against non-unblockable hits when charged
    if (
      target.characterId === 'gojo' &&
      target.passiveCharge >= 60 &&
      !opts.unblockable &&
      !opts.guardBreak &&
      target.guardBrokenTimer <= 0
    ) {
      target.passiveCharge = Math.max(0, target.passiveCharge - 35);
      finalDamage *= 0.6;
      this.spawnRing(target.x, target.y - 48, '#38BDF8', 58);
    }

    // Hanami Bark Shell mitigation
    if (target.characterId === 'hanami' && target.shellHp > 0 && !opts.unblockable) {
      const absorbed = Math.min(target.shellHp, finalDamage * 0.45);
      target.shellHp -= absorbed;
      finalDamage -= absorbed;
      if (target.shellHp <= 0.1) {
        target.shellHp = 0;
        this.spawnFloatingText(target.x, target.y - 108, 'BARK SHELL BROKEN!', '#22C55E');
      }
    }

    // Giant Mechamaru & Divine General Mahoraga Heavy Armor
    if (this.isGiantFighter(target)) {
      finalDamage *= 0.82;
    }

    // Universal Stage-2 Super Awakened Power Surge
    if (attacker.superAwakened) {
      finalDamage *= 1.2;
    }

    // Naoya Frame Shatter when hitting an already-frozen target!
    let customLabel = opts.label;
    if (target.framedTimer > 0 && attacker.characterId === 'naoya') {
      if (opts.heavy) {
        target.framedTimer = 0;
        target.frozenBy = undefined;
        finalDamage *= 2.15;
        customLabel = 'FRAME SHATTER!';
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.11);
        this.shakeAmount = Math.max(this.shakeAmount, 15);
        this.spawnDebris(target.x, target.y - 45, Math.sign(opts.knockbackX) || attacker.facing, 12, '#38BDF8');
        this.spawnRing(target.x, target.y - 48, '#F59E0B', 110);
      } else {
        // Light M1 keeps them framed briefly for clean JJS combo extension!
        target.framedTimer = Math.max(0.2, target.framedTimer - 0.35);
      }
    }

    // Naoya builds Projection Meter and triggers 24FPS Freeze Frame at 100%!
    if (attacker.characterId === 'naoya' && target.framedTimer <= 0) {
      const pGain = opts.projectionGain ?? (opts.heavy ? 38 : 16);
      attacker.projectionMeter += pGain;
      if (attacker.projectionMeter >= 100) {
        attacker.projectionMeter = 0;
        target.framedTimer = 1.65;
        target.frozenBy = 'naoya';
        target.vx = 0;
        target.vy = 0;
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.08);
        soundEngine.playGuardBreak();
        this.spawnRing(target.x, target.y - 48, '#38BDF8', 88);
        for (let fr = 0; fr < 3; fr++) {
          this.particles.push({
            x: target.x + (Math.random() - 0.5) * 30,
            y: target.y - 48 + (Math.random() - 0.5) * 30,
            vx: (Math.random() - 0.5) * 24,
            vy: -16 - Math.random() * 18,
            size: 40 + fr * 8,
            life: 0.45,
            maxLife: 0.45,
            color: '#F59E0B',
            shape: 'manga-frame',
            angle: (Math.random() - 0.5) * 0.2,
          });
        }
        this.spawnFloatingText(target.x, target.y - 114, '24FPS FREEZE FRAME!', '#F59E0B');
      }
    }

    // Charles Foresight Ink gauge gain -> auto-applies Foresight Read at 100%
    if (attacker.characterId === 'charles') {
      attacker.projectionMeter += finalDamage * 2.4;
      if (attacker.projectionMeter >= 100) {
        attacker.projectionMeter = 0;
        target.critMarkedTimer = 4.5;
        target.critSource = 'charles';
        this.particles.push({
          x: target.x,
          y: target.y - 54,
          vx: 0,
          vy: -12,
          size: 44,
          life: 0.45,
          maxLife: 0.45,
          color: '#F97316',
          shape: 'manga-frame',
          angle: 0.06,
        });
        this.spawnFloatingText(target.x, target.y - 114, 'FORESIGHT READ!', '#F97316');
      }
    }

    // Nanami 7:3 Ratio build -> auto-marks opponent at 100%
    if (attacker.characterId === 'nanami' && target.critMarkedTimer <= 0) {
      attacker.passiveCharge += 26;
      if (attacker.passiveCharge >= 100) {
        attacker.passiveCharge = 0;
        target.critMarkedTimer = 5.5;
        target.critSource = 'nanami';
        this.particles.push({
          x: target.x - 36,
          y: target.y - 52,
          endX: target.x + 36,
          endY: target.y - 52,
          vx: 0,
          vy: 0,
          size: 3.5,
          life: 0.4,
          maxLife: 0.4,
          color: '#FBBF24',
          shape: 'ratio-line',
        });
        this.particles.push({
          x: target.x,
          y: target.y - 88,
          vx: 0,
          vy: -30,
          size: 16,
          life: 0.5,
          maxLife: 0.5,
          color: '#FBBF24',
          shape: 'kanji-stamp',
          text: '7:3!',
        });
        this.spawnFloatingText(target.x, target.y - 114, '7:3 RATIO LOCKED!', '#FBBF24');
      }
    }

    // Sukuna Shrine charge gain, Mei Mei Crow charge, Kashimo Static, Nobara Resonance
    if (attacker.characterId === 'sukuna') {
      attacker.passiveCharge = Math.min(100, attacker.passiveCharge + 18);
    } else if (attacker.characterId === 'meimei') {
      attacker.passiveCharge = Math.min(100, attacker.passiveCharge + 16);
    } else if (attacker.characterId === 'kashimo') {
      attacker.passiveCharge = Math.min(100, attacker.passiveCharge + 18);
    } else if (attacker.characterId === 'nobara') {
      attacker.passiveCharge = Math.min(100, attacker.passiveCharge + 22);
    }

    // Locust Guy Awakening: Directed Poison DoT + Lifesteal!
    if (attacker.characterId === 'locust' && attacker.awakened) {
      target.poisonTimer = 4.5;
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + 3);
    }

    // Haruta Miracle Save OR Kuro Parthenogenesis Rebirth on fatal blow
    if (target.hp - finalDamage <= 0 && target.characterId === 'haruta' && target.miracles > 0) {
      target.miracles -= 1;
      target.hp = 28;
      target.invulnTimer = 0.85;
      this.spawnRing(target.x, target.y - 48, '#C084FC', 110);
      this.triggerCallout(`HARUTA MIRACLE SAVED! (${target.miracles} LEFT)`, '#C084FC', 1.4);
    } else if (target.hp - finalDamage <= 0 && target.characterId === 'kuro' && !target.parthenogenesisUsed) {
      target.parthenogenesisUsed = true;
      target.hp = 45;
      target.invulnTimer = 0.95;
      this.spawnExplosion(target.x, target.y - 48, '#84CC16', '#18181B', 22);
      this.spawnRing(target.x, target.y - 48, '#A3E635', 135);
      this.triggerCallout('KURO PARTHENOGENESIS REBIRTH!', '#84CC16', 1.5);
    } else {
      target.hp = Math.max(0, target.hp - finalDamage);
    }

    target.activeAction = null;
    target.blocking = false;
    target.hitstunTimer = Math.max(target.hitstunTimer, opts.hitstun);
    if (target.framedTimer <= 0) {
      const ragdollThresholdX = this.isGiantFighter(target) ? 520 : 380;
      const ragdollThresholdY = this.isGiantFighter(target) ? -380 : -330;
      if (Math.abs(opts.knockbackX) > ragdollThresholdX || opts.knockbackY < ragdollThresholdY) {
        target.ragdollTimer = Math.max(target.ragdollTimer, opts.hitstun * 0.85);
      }
      target.vx = opts.knockbackX;
      if (opts.knockbackY !== 0) {
        target.vy = opts.knockbackY;
        if (opts.knockbackY < -30) target.grounded = false;
      }
    } else {
      target.vx = 0;
      target.vy = 0;
    }

    target.comboHitsTaken += 1;
    target.comboDamageTaken += finalDamage;
    target.comboResetTimer = 1.75;
    if (attacker.slot === 'p1' && target.comboHitsTaken > this.bestCombo) {
      this.bestCombo = target.comboHitsTaken;
    }

    // Balanced ult gain for 365–430 HP fights (plus universal Stage-2 Super Ultimate charge!)
    if (!attacker.awakened) {
      attacker.ult = Math.min(100, attacker.ult + finalDamage * 0.92);
    } else if (!attacker.superAwakened) {
      const prevSuper = attacker.superUlt || 0;
      attacker.superUlt = Math.min(100, prevSuper + finalDamage * 2.8);
      if (prevSuper < 100 && attacker.superUlt >= 100) {
        const su = SUPER_ULTIMATES[attacker.characterId];
        this.spawnFloatingText(attacker.x, attacker.y - 108, 'SUPER ULT READY — PRESS G!', su.color);
      }
    }
    if (!target.awakened) {
      target.ult = Math.min(100, target.ult + finalDamage * 0.52);
    }

    if (!opts.skipSound) {
      soundEngine.playHit(opts.heavy);
    }

    this.hitstopTimer = Math.max(this.hitstopTimer, opts.heavy ? 0.068 : 0.022);
    this.shakeAmount = Math.max(this.shakeAmount, opts.heavy ? 14 : opts.damage >= 18 ? 8 : 4.5);
    const kickDir = Math.sign(opts.knockbackX || target.x - attacker.x || 1);
    this.shakeDirX = kickDir * (opts.heavy ? 14 : 6);
    this.shakeDirY = Math.sign(opts.knockbackY || -1) * (opts.heavy ? 8 : 3);
    const hitChroma = opts.guardBreak || opts.damage >= 34 ? 0.82 : opts.heavy ? 0.48 : 0.16;
    this.chromaticAmount = Math.max(this.chromaticAmount, hitChroma);

    this.spawnExplosion(target.x, target.y - 48, opts.color, '#FFFFFF', opts.heavy ? 14 : 7);
    this.spawnRing(target.x, target.y - 48, opts.color, opts.heavy ? 76 : 42);

    // Per-character JJS hit feedback bursts across all 31 characters
    const cid = attacker.characterId;
    const hitY = target.y - 48;
    if (
      cid === 'sukuna' ||
      cid === 'yuta' ||
      cid === 'toji' ||
      cid === 'maki' ||
      cid === 'higuruma' ||
      cid === 'kuro' ||
      cid === 'charles' ||
      cid === 'nanami' ||
      cid === 'haruta'
    ) {
      this.particles.push({
        x: target.x + (Math.random() - 0.5) * 18,
        y: hitY + (Math.random() - 0.5) * 16,
        vx: 0,
        vy: 0,
        size: opts.heavy ? 48 : 30,
        life: 0.24,
        maxLife: 0.24,
        color: cid === 'sukuna' ? '#EF4444' : opts.color,
        shape: 'cross-slash',
        angle: (Math.random() - 0.5) * 1.1,
      });
    } else if (cid === 'uro') {
      for (let g = 0; g < (opts.heavy ? 4 : 2); g++) {
        const ang = Math.random() * Math.PI * 2;
        this.particles.push({
          x: target.x,
          y: hitY,
          endX: target.x + Math.cos(ang) * (opts.heavy ? 54 : 34),
          endY: hitY + Math.sin(ang) * (opts.heavy ? 54 : 34),
          vx: Math.cos(ang) * 28,
          vy: Math.sin(ang) * 28,
          size: 3,
          life: 0.26,
          maxLife: 0.26,
          color: '#7DD3FC',
          shape: 'glass-crack',
        });
      }
    } else if (cid === 'uraume') {
      const count = opts.heavy ? 6 : 3;
      for (let ic = 0; ic < count; ic++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 140;
        this.particles.push({
          x: target.x,
          y: hitY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 65,
          size: 6 + Math.random() * 4,
          life: 0.4,
          maxLife: 0.4,
          color: ic % 2 === 0 ? '#E0F2FE' : '#38BDF8',
          shape: 'ice-crystal',
          angle: Math.random() * Math.PI,
          gravity: 290,
        });
      }
    } else if (cid === 'kashimo') {
      const count = opts.heavy ? 4 : 2;
      for (let b = 0; b < count; b++) {
        const ang = Math.random() * Math.PI * 2;
        this.particles.push({
          x: target.x,
          y: hitY,
          endX: target.x + Math.cos(ang) * (opts.heavy ? 68 : 42),
          endY: hitY + Math.sin(ang) * (opts.heavy ? 68 : 42),
          vx: 0,
          vy: 0,
          size: opts.heavy ? 4 : 2.8,
          life: 0.22,
          maxLife: 0.22,
          color: b % 2 === 0 ? '#67E8F9' : '#FFFFFF',
          shape: 'lightning',
        });
      }
    } else if (cid === 'meimei') {
      const count = opts.heavy ? 5 : 2;
      for (let fIdx = 0; fIdx < count; fIdx++) {
        this.particles.push({
          x: target.x + (Math.random() - 0.5) * 20,
          y: hitY,
          vx: (Math.random() - 0.5) * 150,
          vy: -80 - Math.random() * 90,
          size: 7 + Math.random() * 4,
          life: 0.48,
          maxLife: 0.48,
          color: fIdx % 2 === 0 ? '#18181B' : '#A855F7',
          shape: 'feather',
          angle: Math.random() * Math.PI,
          gravity: 165,
        });
      }
    } else if (cid === 'hakari' && opts.heavy) {
      this.particles.push({
        x: target.x + (Math.random() - 0.5) * 22,
        y: hitY - 26,
        vx: (Math.random() - 0.5) * 40,
        vy: -55,
        size: 15,
        life: 0.42,
        maxLife: 0.42,
        color: attacker.awakened ? '#FDE047' : '#10B981',
        shape: 'kanji-stamp',
        text: attacker.awakened ? '777!' : 'FEVER!',
      });
    } else if (cid === 'takaba' && opts.heavy) {
      const gags = ['POW!', 'WHAM!', 'BONK!', 'HAHA!'];
      this.particles.push({
        x: target.x + (Math.random() - 0.5) * 26,
        y: hitY - 24,
        vx: (Math.random() - 0.5) * 50,
        vy: -60,
        size: 16,
        life: 0.45,
        maxLife: 0.45,
        color: '#FDE047',
        shape: 'kanji-stamp',
        text: gags[Math.floor(Math.random() * gags.length)],
      });
    } else if (cid === 'nobara') {
      this.particles.push({
        x: target.x,
        y: hitY,
        vx: 0,
        vy: 0,
        size: opts.heavy ? 44 : 28,
        life: 0.2,
        maxLife: 0.2,
        color: '#F43F5E',
        shape: 'cross-slash',
        angle: 0.45,
      });
    } else if (opts.heavy) {
      this.particles.push({
        x: target.x,
        y: hitY,
        vx: attacker.facing * 45,
        vy: 0,
        size: 56,
        life: 0.2,
        maxLife: 0.2,
        color: opts.color,
        shape: 'slash',
        angle: attacker.facing * -0.4,
      });
    }

    this.spawnFloatingText(
      target.x + (Math.random() - 0.5) * 26,
      target.y - 84,
      customLabel ? `${customLabel} -${Math.round(finalDamage)}` : `-${Math.round(finalDamage)}`,
      opts.color
    );
  }

  private spawnExplosion(x: number, y: number, color: string, accent: string, count: number) {
    const capped = Math.min(20, Math.max(4, Math.round(count * 0.68)));
    for (let i = 0; i < capped; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 420;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3 + Math.random() * 4,
        life: 0.25 + Math.random() * 0.22,
        maxLife: 0.45,
        color: i % 3 === 0 ? accent : color,
        shape: i % 2 === 0 ? 'spark' : 'circle',
      });
    }
    if (this.particles.length > 150) {
      this.particles.splice(0, this.particles.length - 150);
    }
  }

  private spawnRing(x: number, y: number, color: string, size: number) {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size,
      life: 0.24,
      maxLife: 0.24,
      color,
      shape: 'ring',
    });
  }

  private spawnDust(x: number, y: number, count: number) {
    const capped = Math.min(6, count);
    for (let i = 0; i < capped; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 32,
        y: y - 4,
        vx: (Math.random() - 0.5) * 180,
        vy: -25 - Math.random() * 75,
        size: 5 + Math.random() * 8,
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55,
        color: '#64748B',
        shape: 'circle',
      });
    }
  }

  private spawnDebris(x: number, y: number, dirX: number, count: number, color: string) {
    const capped = Math.min(12, count);
    for (let i = 0; i < capped; i++) {
      this.debris.push({
        x: x + (Math.random() - 0.5) * 28,
        y: y - 6,
        vx: dirX !== 0 ? dirX * (120 + Math.random() * 220) : (Math.random() - 0.5) * 360,
        vy: -220 - Math.random() * 320,
        w: 6 + Math.random() * 8,
        h: 5 + Math.random() * 7,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 14,
        color,
        life: 1.0,
      });
    }
    if (this.debris.length > 40) {
      this.debris.splice(0, this.debris.length - 40);
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string) {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: -55,
      size: 16,
      life: 0.65,
      maxLife: 0.65,
      color,
      shape: 'text',
      text,
    });
  }

  private updateShadowClones(dt: number) {
    for (let i = this.shadowClones.length - 1; i >= 0; i--) {
      const c = this.shadowClones[i];
      c.life -= dt;
      c.animTime += dt * 11;
      if (c.attackCd > 0) c.attackCd -= dt;
      if (c.life <= 0 || c.hp <= 0) {
        this.spawnRing(c.x, c.y - 44, c.kurama ? '#FACC15' : '#E2E8F0', 58);
        this.shadowClones.splice(i, 1);
        continue;
      }
      const foe = c.ownerSlot === 'p1' ? this.p2 : this.p1;
      const dx = foe.x - c.x;
      c.facing = dx >= 0 ? 1 : -1;
      if (Math.abs(dx) > 68) {
        const moveSpd = c.kurama ? 340 : 285;
        c.vx += (c.facing * moveSpd - c.vx) * Math.min(1, dt * 12);
      } else {
        c.vx *= 0.8;
        if (c.attackCd <= 0 && foe.invulnTimer <= 0 && !foe.hInvulnActive) {
          c.attackCd = c.kurama ? 0.55 : 0.78;
          const owner = c.ownerSlot === 'p1' ? this.p1 : this.p2;
          const dmg = c.kurama ? 14 : 9;
          foe.hp = Math.max(0, foe.hp - dmg);
          foe.hitstunTimer = Math.max(foe.hitstunTimer, 0.18);
          foe.vx = c.facing * (c.kurama ? 160 : 105);
          owner.ult = Math.min(100, owner.ult + 2.5);
          soundEngine.playHit(c.kurama);
          this.spawnExplosion(foe.x, foe.y - 48, c.kurama ? '#F59E0B' : '#38BDF8', '#FFFFFF', 5);
          this.spawnFloatingText(foe.x + (Math.random() - 0.5) * 20, foe.y - 84, `CLONE -${dmg}`, c.kurama ? '#FDE047' : '#CBD5E1');
        }
      }
      c.vy += GRAVITY * dt;
      c.x = Math.max(STAGE_LEFT + 20, Math.min(STAGE_RIGHT - 20, c.x + c.vx * dt));
      c.y += c.vy * dt;
      if (c.y >= GROUND_Y) {
        c.y = GROUND_Y;
        c.vy = 0;
        if (foe.y < GROUND_Y - 120 && Math.abs(dx) < 160 && Math.random() < dt * 2.5) {
          c.vy = -590;
        }
      }
    }
  }

  private updateParticles(dt: number) {
    if (this.particles.length > 95) {
      this.particles.splice(0, this.particles.length - 95);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.gravity) {
        p.vy += p.gravity * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.shape === 'feather') {
        p.x += Math.sin(p.life * 14 + p.size) * 28 * dt;
        p.angle = (p.angle ?? 0) + 2.6 * dt;
      } else if (p.shape === 'ice-crystal') {
        p.angle = (p.angle ?? 0) + 3.8 * dt;
      } else if (p.shape === 'spark' || p.shape === 'circle') {
        p.vx *= Math.pow(0.2, dt);
        p.vy *= Math.pow(0.2, dt);
      }
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      d.vy += GRAVITY * 0.85 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vrot * dt;
      if (d.y > GROUND_Y) {
        d.y = GROUND_Y;
        d.vy = -d.vy * 0.35;
        d.vx *= 0.6;
      }
      if (d.life <= 0) this.debris.splice(i, 1);
    }

    for (let i = this.craterMarks.length - 1; i >= 0; i--) {
      this.craterMarks[i].alpha -= dt * 0.08;
      if (this.craterMarks[i].alpha <= 0) this.craterMarks.splice(i, 1);
    }

    for (let i = this.customSureHitVisuals.length - 1; i >= 0; i--) {
      const v = this.customSureHitVisuals[i];
      v.life -= dt;
      v.x += v.vx * dt;
      v.y += v.vy * dt;
      v.rot += v.spinSpeed * dt;
      if (v.life <= 0) this.customSureHitVisuals.splice(i, 1);
    }
  }

  private getSpecialMeterInfo(f: FighterState): { meter: number; label: string } {
    const cfg = this.getFighterConfig(f);
    const foe = f.slot === 'p1' ? this.p2 : this.p1;
    const specReady = Math.max(0, 1 - f.specialCooldown / Math.max(1, cfg.specialCooldown)) * 100;

    if (f.characterId === 'gojo') {
      return { meter: f.passiveCharge, label: f.passiveCharge >= 60 ? 'INFINITY ACTIVE' : 'INFINITY' };
    }
    if (f.characterId === 'yuji') {
      return f.buffTimer > 0
        ? { meter: (f.buffTimer / 8) * 100, label: 'BLACK FLASH ZONE' }
        : { meter: specReady, label: 'FEINT / FOCUS' };
    }
    if (f.characterId === 'hakari') {
      if (f.awakened) {
        return f.jackpotSpinTimer > 0
          ? { meter: Math.min(100, ((2.4 - f.jackpotSpinTimer) / 2.4) * 100), label: 'ROLLING 7-X-7' }
          : { meter: 100, label: 'JACKPOT 777!' };
      }
      return { meter: specReady, label: 'FEVER PARRY' };
    }
    if (f.characterId === 'sukuna') {
      return { meter: f.passiveCharge, label: 'SHRINE SLASH' };
    }
    if (f.characterId === 'mahito') {
      return {
        meter: specReady,
        label: f.mahitoForm === 'blade' ? 'BLADE FORM' : 'CLUB FORM',
      };
    }
    if (f.characterId === 'megumi') {
      if (f.mahoragaActive) return { meter: 100, label: 'DIVINE GENERAL' };
      return f.shadowPoolTimer > 0
        ? { meter: (f.shadowPoolTimer / 0.5) * 100, label: 'SHADOW SWIM' }
        : { meter: specReady, label: 'TEN SHADOWS' };
    }
    if (f.characterId === 'choso') return { meter: (f.bloodOrbs / 4) * 100, label: `ORBS ${f.bloodOrbs}/4` };
    if (f.characterId === 'todo') {
      if (f.awakened || f.superAwakened) {
        return { meter: 100, label: 'INF SWAP (VIBRASLAP)' };
      }
      return f.buffTimer > 0
        ? { meter: (f.buffTimer / 2.5) * 100, label: '530K IQ SWAP' }
        : { meter: specReady, label: 'BOOGIE WOOGIE' };
    }
    if (f.characterId === 'naoya') {
      return foe.framedTimer > 0
        ? { meter: 100, label: 'FRAMED FOE!' }
        : { meter: f.projectionMeter, label: 'PROJECTION' };
    }
    if (f.characterId === 'nanami') {
      return foe.critMarkedTimer > 0
        ? { meter: (foe.critMarkedTimer / 5.5) * 100, label: '7:3 MARKED!' }
        : { meter: f.passiveCharge, label: '7:3 RATIO' };
    }
    if (f.characterId === 'mechamaru') {
      return { meter: f.passiveCharge, label: f.passiveCharge >= 55 ? 'RESERVES BOOST' : 'RESERVES' };
    }
    if (f.characterId === 'yuta') {
      return f.rikaTimer > 0
        ? { meter: Math.min(100, (f.rikaTimer / 4.5) * 100), label: 'RIKA MANIFEST' }
        : { meter: specReady, label: 'RIKA GUARD' };
    }
    if (f.characterId === 'higuruma') {
      return f.awakened
        ? { meter: 100, label: 'EXECUTIONER SWORD' }
        : { meter: specReady, label: 'VERDICT PARRY' };
    }
    if (f.characterId === 'hanami') return { meter: (f.shellHp / 35) * 100, label: 'BARK SHELL' };
    if (f.characterId === 'ryu') {
      return {
        meter: f.passiveCharge,
        label: f.awakened ? 'MAX OUTPUT' : f.passiveCharge >= 95 ? 'OVERHEATED (PRESS R)' : 'OVERHEAT',
      };
    }
    if (f.characterId === 'meimei') return { meter: f.passiveCharge, label: 'CROWS' };
    if (f.characterId === 'haruta') return { meter: (f.miracles / 6) * 100, label: `MIRACLES ${f.miracles}` };
    if (f.characterId === 'charles') return { meter: f.projectionMeter, label: 'FORESIGHT' };
    if (f.characterId === 'locust') {
      return f.awakened
        ? { meter: 100, label: 'DIRECTED POISON' }
        : { meter: specReady, label: 'WING BURST' };
    }
    if (f.characterId === 'toji') {
      const toolLabel =
        f.tojiWeapon === 'spear'
          ? 'INVERTED SPEAR'
          : f.tojiWeapon === 'playful'
          ? 'PLAYFUL CLOUD'
          : 'SPLIT SOUL';
      return { meter: specReady, label: toolLabel };
    }
    if (f.characterId === 'uro') return { meter: specReady, label: 'SKY SURFACE' };
    if (f.characterId === 'kuro') {
      return {
        meter: f.parthenogenesisUsed ? specReady : 100,
        label: f.parthenogenesisUsed ? 'SWARM BURST' : 'REBIRTH READY',
      };
    }
    if (f.characterId === 'inumaki') {
      return {
        meter: f.passiveCharge,
        label: f.passiveCharge >= 85 ? 'STRAIN HIGH (PRESS R)' : 'THROAT STRAIN',
      };
    }
    if (f.characterId === 'jogo') return { meter: specReady, label: 'VOLCANO TRAP' };
    if (f.characterId === 'kenjaku') return { meter: (f.bloodOrbs / 4) * 100, label: `CURSES ${f.bloodOrbs}/4` };
    if (f.characterId === 'kashimo') return { meter: f.passiveCharge, label: f.awakened ? 'MYTHICAL AMBER' : 'STATIC CHARGE' };
    if (f.characterId === 'nobara') return { meter: f.passiveCharge, label: 'RESONANCE' };
    if (f.characterId === 'maki') return { meter: specReady, label: 'AIR STEP (ZERO CE)' };
    if (f.characterId === 'dagon') return { meter: specReady, label: 'TIDAL SHIELD' };
    if (f.characterId === 'uraume') return { meter: specReady, label: 'FROST GLIDE' };
    if (f.characterId === 'takaba') return { meter: f.buffTimer > 0 ? 100 : specReady, label: f.buffTimer > 0 ? 'COMEDY ZONE!' : 'SOUL COMEDY' };
    if (f.characterId === 'meguna') {
      return (f.agitoTimer ?? 0) > 0
        ? { meter: Math.min(100, ((f.agitoTimer ?? 0) / 16) * 100), label: `AGITO ${Math.ceil(f.agitoTimer ?? 0)}S` }
        : { meter: specReady, label: 'SUMMON AGITO [R]' };
    }
    if (f.characterId === 'heian_sukuna') {
      const step = f.heianChantStep ?? 0;
      const dmg = f.superAwakened ? 360 : f.awakened ? 280 : 200;
      return {
        meter: step >= 4 ? 100 : (step / 4) * 100,
        label: step >= 4 ? `PRESS R · WCS (${dmg} DMG)!` : `CHANT ${step}/4 · 1-3-2-1-R`,
      };
    }
    return { meter: specReady, label: cfg.specialName.toUpperCase() };
  }

  public getHudSnapshot(): HudSnapshot {
    const p1Spec = this.getSpecialMeterInfo(this.p1);
    return {
      p1: {
        hp: this.p1.hp,
        maxHp: this.p1.maxHp,
        ult: this.p1.ult,
        awakened: this.p1.awakened,
        awakenedTimer: this.p1.awakenedTimer,
        awakenedMaxTimer: this.p1.awakenedMaxTimer,
        superAwakened: Boolean(this.p1.superAwakened),
        superUlt: this.p1.superUlt || 0,
        blackHoleCharge: this.p1.blackHoleCharge || 0,
        blackHoleUsed: Boolean(this.p1.blackHoleUsed),
        cooldowns: [...this.p1.cooldowns] as [number, number, number, number],
        specialCooldown: this.p1.specialCooldown,
        dashCooldown: this.p1.dashCooldown,
        dashCharges: this.p1.dashCharges ?? 3,
        maxDashCharges: this.p1.maxDashCharges ?? 3,
        evasiveCooldown: this.p1.evasiveCooldown,
        evasiveCharges: this.p1.evasiveCharges ?? 3,
        maxEvasiveCharges: this.p1.maxEvasiveCharges ?? 3,
        specialMeter: p1Spec.meter,
        specialLabel: p1Spec.label,
        blocking: this.p1.blocking,
        guardBroken: this.p1.guardBrokenTimer > 0,
        comboDealt: this.p2.comboHitsTaken,
        comboDamageDealt: this.p2.comboDamageTaken,
        useTwiceReady: Boolean(this.p1.pendingDivergent?.canBlackFlash),
        multiUseSlot: this.p1.multiUseSlot
          ? {
              index: this.p1.multiUseSlot.index,
              remaining: this.p1.multiUseSlot.remaining,
              label: this.p1.multiUseSlot.label,
            }
          : null,
        buffActive: this.p1.buffTimer > 0,
        airComboHits: this.p1.airComboHits,
        mahoragaActive: Boolean(this.p1.mahoragaActive),
        heianChantStep: this.p1.heianChantStep ?? 0,
        heianChantReady: (this.p1.heianChantStep ?? 0) >= 4,
        activeFormId: this.p1.activeFormId ?? null,
        cloneCooldown: this.p1.cloneCooldown ?? 0,
        activeClones: this.shadowClones.filter((c) => c.ownerSlot === 'p1').length,
      },
      p2: {
        hp: this.p2.hp,
        maxHp: this.p2.maxHp,
        ult: this.p2.ult,
        awakened: this.p2.awakened,
        awakenedTimer: this.p2.awakenedTimer,
        awakenedMaxTimer: this.p2.awakenedMaxTimer,
        superAwakened: Boolean(this.p2.superAwakened),
        blocking: this.p2.blocking,
        guardBroken: this.p2.guardBrokenTimer > 0,
        framed: this.p2.framedTimer > 0,
        cooldowns: [...this.p2.cooldowns] as [number, number, number, number],
        mahoragaActive: Boolean(this.p2.mahoragaActive),
      },
      domainActive: this.domainActive
        ? {
            owner: this.domainActive.owner,
            title: this.domainActive.title,
            color: this.domainActive.color,
            timer: this.domainActive.timer,
            maxTimer: this.domainActive.maxTimer,
            hasBarrier: this.domainActive.hasBarrier,
            characterId: this.domainActive.characterId,
            untilKo: Boolean(this.domainActive.customSureHit?.sureHit?.handDrawn?.untilKo),
          }
        : null,
      domainClash: this.domainClash
        ? {
            p1Title: this.domainClash.p1Title,
            p1Color: this.domainClash.p1Color,
            p1Char: this.domainClash.p1Char,
            p2Title: this.domainClash.p2Title,
            p2Color: this.domainClash.p2Color,
            p2Char: this.domainClash.p2Char,
            ratio: this.domainClash.ratio,
            timer: this.domainClash.timer,
          }
        : null,
      calloutText: this.calloutText,
      calloutColor: this.calloutColor,
      superUltEvent: this.superUltEvent,
      matchTimer: this.matchTimer,
      winner: this.winner,
      bestCombo: this.bestCombo,
    };
  }
}

import { CharacterConfig, FighterState } from './types';

export interface SignaturePoseOffsets {
  floatY: number;
  bodyTilt: number;
  headTilt: number;
  armAngle: number;
  legSpread: number;
  extraArms?: boolean;
}

export function isSignatureAnimating(f: FighterState): boolean {
  return f.activeAction?.type === 'awakening' || f.activeAction?.type === 'emote';
}

export function getSignatureProgress(f: FighterState): number {
  if (!f.activeAction) return 0;
  return Math.max(0, Math.min(1, f.activeAction.elapsed / Math.max(0.1, f.activeAction.duration)));
}

export function getSignaturePoseOffsets(f: FighterState): SignaturePoseOffsets {
  if (!isSignatureAnimating(f)) {
    return { floatY: 0, bodyTilt: 0, headTilt: 0, armAngle: 0, legSpread: 0 };
  }
  const ap = getSignatureProgress(f);
  const bell = Math.sin(ap * Math.PI);
  const snap = ap < 0.35 ? ap / 0.35 : 1;

  switch (f.characterId) {
    case 'gojo':
      // "Throughout Heaven and Earth, I alone am the Honored One" levitation
      return {
        floatY: -54 * bell,
        bodyTilt: -0.26 * bell,
        headTilt: -0.32 * bell,
        armAngle: -1.45 * bell,
        legSpread: 0.25 * bell,
      };
    case 'yuji':
      // Hunches clutching face/curse, then snaps upright into fierce stance
      return {
        floatY: ap > 0.55 ? -10 * Math.sin((ap - 0.55) * 7) : 0,
        bodyTilt: ap < 0.45 ? 0.26 * (ap / 0.45) : -0.14 * ((ap - 0.45) / 0.55),
        headTilt: ap < 0.45 ? 0.3 : -0.15,
        armAngle: ap < 0.45 ? -1.85 : -0.45,
        legSpread: 0.22,
      };
    case 'hakari': {
      // Iconic Hakari / Tucker Fever Dance!
      const sway = Math.sin(ap * Math.PI * 6);
      const bounce = Math.abs(Math.sin(ap * Math.PI * 6)) * -14;
      return {
        floatY: bounce,
        bodyTilt: sway * 0.18,
        headTilt: -sway * 0.16,
        armAngle: -0.8 + sway * 0.75,
        legSpread: 0.28 + sway * 0.35,
      };
    }
    case 'sukuna':
      // Arms spread wide unveiling Malevolent Shrine / Heian extra arms
      return {
        floatY: -12 * bell,
        bodyTilt: -0.14 * bell,
        headTilt: -0.2 * bell,
        armAngle: ap < 0.3 ? -1.5 : -0.35 + Math.sin(ap * 6) * 0.15,
        legSpread: 0.24,
        extraArms: true,
      };
    case 'mahito':
      // Spine arches wildly as Soul / ISBODK claws burst out
      return {
        floatY: -22 * bell,
        bodyTilt: -0.32 * bell,
        headTilt: -0.35 * bell,
        armAngle: -1.65 * bell,
        legSpread: 0.18,
      };
    case 'megumi':
      // Drops low into Chimera Shadow Pool forming Ten Shadows hand sign
      return {
        floatY: 8 * bell,
        bodyTilt: 0.2 * bell,
        headTilt: 0.12 * bell,
        armAngle: -1.35 * snap,
        legSpread: 0.38 * bell,
      };
    case 'choso':
      // Presses palms together for Convergence, then sweeps arms open as Blood Wings erupt!
      return {
        floatY: ap > 0.45 ? -26 * Math.sin(((ap - 0.45) / 0.55) * Math.PI) : 0,
        bodyTilt: ap < 0.45 ? 0.15 : -0.22 * ((ap - 0.45) / 0.55),
        headTilt: ap < 0.45 ? 0.12 : -0.2,
        armAngle: ap < 0.45 ? -0.4 : -1.55,
        legSpread: 0.2,
      };
    case 'todo': {
      // Heroic flex into Boogie Woogie CLAP!
      const clapWave = ap > 0.45 ? Math.exp(-(ap - 0.45) * 6) : 0;
      return {
        floatY: -14 * clapWave,
        bodyTilt: -0.12 * bell,
        headTilt: -0.1,
        armAngle: ap < 0.45 ? -1.45 + (ap / 0.45) * 1.15 : -0.35,
        legSpread: 0.3,
      };
    }
    case 'naoya':
      // Stepped 24FPS Mach speed stance
      return {
        floatY: -6 * (Math.floor(ap * 10) % 2),
        bodyTilt: 0.28 * Math.sin(ap * Math.PI * 3),
        headTilt: -0.08,
        armAngle: -0.85 * Math.cos(ap * Math.PI * 3),
        legSpread: 0.34,
      };
    case 'nanami':
      // Calm upright Overtime tie-loosen & 7:3 cleaver draw
      return {
        floatY: 0,
        bodyTilt: -0.06 * bell,
        headTilt: 0.08 * Math.sin(ap * Math.PI * 2),
        armAngle: -1.2 * Math.sin(ap * Math.PI),
        legSpread: 0.1,
      };
    case 'mechamaru':
      // Reactor overload surge
      return {
        floatY: -10 * bell,
        bodyTilt: -0.15 * bell,
        headTilt: -0.18 * bell,
        armAngle: -1.1 * bell,
        legSpread: 0.26,
      };
    case 'yuta':
      // Raises ring hand skyward summoning colossal Rika
      return {
        floatY: -10 * bell,
        bodyTilt: -0.12 * bell,
        headTilt: -0.18 * bell,
        armAngle: -1.68 * snap,
        legSpread: 0.18,
      };
    case 'higuruma':
      // Raises gavel/Executioner Sword high then slams courtroom stand!
      return {
        floatY: ap < 0.5 ? -10 * (ap / 0.5) : 0,
        bodyTilt: ap < 0.5 ? -0.16 : 0.24 * Math.max(0, 1 - (ap - 0.5) * 3),
        headTilt: -0.08,
        armAngle: ap < 0.5 ? -1.9 : 0.45,
        legSpread: 0.24,
      };
    case 'hanami':
      // Unwraps shoulder flower opening wide
      return {
        floatY: -8 * bell,
        bodyTilt: -0.18 * bell,
        headTilt: -0.22 * bell,
        armAngle: -1.35 * bell,
        legSpread: 0.2,
      };
    case 'ryu':
      // Pompadour slick-back then leans forward firing crown flare!
      return {
        floatY: 0,
        bodyTilt: ap < 0.45 ? -0.18 : 0.24 * Math.sin(((ap - 0.45) / 0.55) * Math.PI),
        headTilt: ap < 0.45 ? -0.2 : 0.34 * Math.sin(((ap - 0.45) / 0.55) * Math.PI),
        armAngle: ap < 0.45 ? -1.65 : 0.35,
        legSpread: 0.25,
      };
    case 'meimei':
      // Giant Battle Axe 360 overhead twirl
      return {
        floatY: -16 * bell,
        bodyTilt: -0.08 * bell,
        headTilt: -0.08,
        armAngle: -1.5 + ap * Math.PI * 2,
        legSpread: 0.22,
      };
    case 'haruta':
      // Cocky lean-back tossing his Hand-Sword skyward
      return {
        floatY: 0,
        bodyTilt: -0.25 * bell,
        headTilt: -0.22 * bell,
        armAngle: -1.75 * Math.sin(ap * Math.PI),
        legSpread: 0.2,
      };
    case 'charles':
      // Sweeps G-Warstaff painting manga panels
      return {
        floatY: -12 * bell,
        bodyTilt: 0.14 * Math.sin(ap * Math.PI * 3),
        headTilt: -0.06,
        armAngle: -0.6 + Math.sin(ap * Math.PI * 4) * 1.1,
        legSpread: 0.28,
      };
    case 'locust':
      // Four-arm bodybuilder flex ("I Am Clever!")
      return {
        floatY: -14 * Math.abs(Math.sin(ap * Math.PI * 4)),
        bodyTilt: -0.14 * bell,
        headTilt: -0.12,
        armAngle: -1.15 * Math.sin(ap * Math.PI * 2),
        legSpread: 0.4,
        extraArms: true,
      };
    case 'toji':
      // Reaches into Inventory Worm mouth then whips weapon out in a razor-sharp horizontal cut
      return {
        floatY: 0,
        bodyTilt: ap < 0.45 ? -0.1 : 0.26 * Math.sin(((ap - 0.45) / 0.55) * Math.PI),
        headTilt: 0.08,
        armAngle: ap < 0.45 ? -1.8 : 0.55,
        legSpread: 0.34,
      };
    case 'uro':
      // Weightless floating pulling sky curtain down
      return {
        floatY: -36 * bell,
        bodyTilt: -0.16 * bell,
        headTilt: -0.12,
        armAngle: -1.55 + ap * 1.4,
        legSpread: 0.12,
      };
    case 'kuro':
      // Raises Festering Life Blade summoning cockroach cyclone
      return {
        floatY: -18 * bell,
        bodyTilt: 0.18 * bell,
        headTilt: -0.18,
        armAngle: -1.62 * snap,
        legSpread: 0.28,
      };
    case 'inumaki':
      // Slowly unzips collar revealing Snake Fangs & emits Cursed Speech waves
      return {
        floatY: 0,
        bodyTilt: ap > 0.5 ? -0.14 * Math.sin(((ap - 0.5) / 0.5) * Math.PI) : 0.06,
        headTilt: ap > 0.5 ? -0.18 : 0.05,
        armAngle: ap < 0.45 ? -1.25 : -0.3,
        legSpread: 0.12,
      };
    case 'jogo':
      // Caldera eruption roaring flames skyward
      return {
        floatY: -10 * bell,
        bodyTilt: -0.22 * bell,
        headTilt: -0.32 * bell,
        armAngle: -1.35 * bell,
        legSpread: 0.3,
      };
    case 'kenjaku':
      // Smoothly tilts head popping forehead stitch-seal as Womb Profusion & Uzumaki swirl!
      return {
        floatY: -14 * bell,
        bodyTilt: -0.1 * bell,
        headTilt: -0.26 * bell,
        armAngle: ap < 0.45 ? -1.4 : -0.45,
        legSpread: 0.16,
      };
    case 'kashimo':
      // Mythical Beast Amber: electric hover & crossing Nyoi Staff skyward!
      return {
        floatY: -22 * bell,
        bodyTilt: -0.18 * bell,
        headTilt: -0.18 * bell,
        armAngle: -1.6 + Math.sin(ap * Math.PI * 4) * 0.4,
        legSpread: 0.34,
      };
    case 'nobara':
      // Swings hammer onto floating Straw Doll, snapping nail forward!
      return {
        floatY: -8 * bell,
        bodyTilt: ap < 0.5 ? -0.15 : 0.22 * Math.sin(((ap - 0.5) / 0.5) * Math.PI),
        headTilt: -0.06,
        armAngle: ap < 0.5 ? -1.85 : 0.45,
        legSpread: 0.24,
      };
    case 'maki':
      // Wipes Split Soul Katana cleanly across shoulder & drops into Mach 3 crouch!
      return {
        floatY: 0,
        bodyTilt: ap < 0.45 ? -0.08 : 0.28 * bell,
        headTilt: 0.08,
        armAngle: ap < 0.45 ? -1.65 : 0.6,
        legSpread: 0.38,
      };
    case 'dagon':
      // Levitates serenely atop surging ocean tide summoning Death Swarm!
      return {
        floatY: -28 * bell,
        bodyTilt: -0.12 * bell,
        headTilt: -0.14 * bell,
        armAngle: -1.35 * snap,
        legSpread: 0.18,
      };
    case 'uraume':
      // Serene one-hand Frost Calm breath beneath the Ice Moon!
      return {
        floatY: -12 * bell,
        bodyTilt: -0.06 * bell,
        headTilt: 0.08 * bell,
        armAngle: -1.15 * snap,
        legSpread: 0.1,
      };
    case 'takaba': {
      // Hilarious one-legged theatrical comedian stage bow!
      const bounce = Math.sin(ap * Math.PI * 5);
      return {
        floatY: -18 * Math.abs(bounce),
        bodyTilt: bounce * 0.25,
        headTilt: -bounce * 0.22,
        armAngle: -1.6 + bounce * 0.8,
        legSpread: 0.42,
      };
    }
    case 'yuki':
      return {
        floatY: -18 * bell,
        bodyTilt: -0.14 * bell,
        headTilt: -0.1 * bell,
        armAngle: -1.4 * snap,
        legSpread: 0.34,
      };
    case 'geto':
      return {
        floatY: -22 * bell,
        bodyTilt: -0.1 * bell,
        headTilt: -0.12 * bell,
        armAngle: -1.55 * snap,
        legSpread: 0.24,
      };
    case 'yorozu':
      return {
        floatY: -36 * bell,
        bodyTilt: -0.18 * bell,
        headTilt: -0.15 * bell,
        armAngle: -1.45 * bell,
        legSpread: 0.28,
      };
    case 'kusakabe':
      return {
        floatY: 4 * bell,
        bodyTilt: 0.22 * bell,
        headTilt: 0.1 * bell,
        armAngle: -1.25 * snap,
        legSpread: 0.4,
      };
    default:
      return {
        floatY: -14 * bell,
        bodyTilt: -0.1 * bell,
        headTilt: -0.1 * bell,
        armAngle: -1.2 * bell,
        legSpread: 0.2,
      };
  }
}

/**
 * Drawn in fighter-local space (already translated to (f.x, f.y) and scaled by f.facing)
 * BEFORE the fighter body so silhouettes, wings, shrines, and domains frame the character!
 */
export function drawSignatureAnimationBack(
  ctx: CanvasRenderingContext2D,
  f: FighterState,
  cfg: CharacterConfig,
  ap: number
) {
  const bell = Math.sin(ap * Math.PI);
  const pCol = f.superAwakened ? '#A855F7' : cfg.awakeningColor || cfg.primaryColor;

  ctx.save();

  // Subtle cohesive ground aura ring for all characters
  ctx.globalAlpha = 0.55 * (1 - ap * 0.45);
  ctx.strokeStyle = pCol;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 28 + ap * 74, 8 + ap * 18, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (f.mahoragaActive) {
    // Giant Dharma Wheel Halo spin behind Mahoraga
    ctx.save();
    ctx.translate(0, -180);
    ctx.rotate(ap * Math.PI * 3);
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 48 + bell * 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return;
  }

  switch (f.characterId) {
    case 'gojo': {
      // Honored One heavenly spotlight beam + converging Infinity rings
      ctx.globalAlpha = 0.42 * bell;
      const beam = ctx.createLinearGradient(-46, 0, 46, 0);
      beam.addColorStop(0, 'rgba(56,189,248,0)');
      beam.addColorStop(0.5, '#E0F2FE');
      beam.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = beam;
      ctx.fillRect(-52, -320, 104, 320);

      ctx.globalAlpha = 0.78 * bell;
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, -96 * bell - 20, 38 + ap * 32, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'hakari': {
      // Twin emerald Train Shutter Doors + golden 7-7-7 pachinko banner behind Hakari!
      ctx.globalAlpha = 0.85 * bell;
      ctx.fillStyle = '#064E3B';
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 3;
      const slide = (1 - Math.min(1, ap * 2.4)) * 22;
      ctx.fillRect(-54 + slide, -135, 34, 130);
      ctx.strokeRect(-54 + slide, -135, 34, 130);
      ctx.fillRect(20 - slide, -135, 34, 130);
      ctx.strokeRect(20 - slide, -135, 34, 130);

      ctx.fillStyle = '#FDE047';
      ctx.font = '900 24px Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('7 7 7', 0, -148);
      break;
    }

    case 'sukuna': {
      // Looming vermilion Malevolent Shrine torii & bull-skull silhouette
      ctx.globalAlpha = 0.72 * bell;
      ctx.fillStyle = '#450A0A';
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 3;
      // Shrine pillars & roof eaves
      ctx.fillRect(-44, -140, 12, 135);
      ctx.fillRect(32, -140, 12, 135);
      ctx.beginPath();
      ctx.moveTo(-64, -136);
      ctx.lineTo(0, -172);
      ctx.lineTo(64, -136);
      ctx.lineTo(48, -124);
      ctx.lineTo(-48, -124);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'mahito': {
      // Giant stitched ghostly purple soul hands fanning open like a lotus!
      ctx.globalAlpha = 0.78 * bell;
      const handCount = 5;
      for (let h = 0; h < handCount; h++) {
        const ang = -1.35 + (h / (handCount - 1)) * 2.7;
        ctx.save();
        ctx.translate(0, -64);
        ctx.rotate(ang);
        ctx.fillStyle = f.superAwakened ? '#4C1D95' : '#6366F1';
        ctx.strokeStyle = '#E9D5FF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-8, -96 * bell, 16, 42, 6);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'megumi': {
      // Bubbling deep liquid shadow pool + towering Chimera shadow silhouette & glowing eyes
      ctx.globalAlpha = 0.85 * bell;
      ctx.fillStyle = '#090D16';
      ctx.strokeStyle = '#0EA5E9';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 2, 58 * bell + 12, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Shadow tendrils & glowing wolf eyes
      ctx.fillStyle = 'rgba(2, 132, 199, 0.25)';
      ctx.beginPath();
      ctx.moveTo(-42, 0);
      ctx.quadraticCurveTo(-56, -110 * bell, -18, -155 * bell);
      ctx.quadraticCurveTo(0, -120 * bell, 18, -155 * bell);
      ctx.quadraticCurveTo(56, -110 * bell, 42, 0);
      ctx.fill();

      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(-14, -122 * bell, 4, 0, Math.PI * 2);
      ctx.arc(14, -122 * bell, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'choso': {
      // Twin colossal crimson Blood Wings erupting after ap > 0.4!
      if (ap > 0.4) {
        const wingP = Math.min(1, (ap - 0.4) / 0.35);
        ctx.globalAlpha = 0.88 * Math.min(1, (1 - ap) * 3.5);
        ctx.fillStyle = '#991B1B';
        ctx.strokeStyle = '#FCA5A5';
        ctx.lineWidth = 2.5;
        for (const side of [-1, 1]) {
          for (const wy of [-78, -58, -38]) {
            ctx.beginPath();
            ctx.moveTo(side * 8, wy);
            ctx.quadraticCurveTo(
              side * (62 * wingP),
              wy - 34 * wingP,
              side * (88 * wingP),
              wy + 12
            );
            ctx.lineTo(side * 12, wy + 12);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        }
      }
      break;
    }

    case 'yuta': {
      // Towering Queen of Curses Rika unfurling behind Yuta in glowing magenta!
      ctx.globalAlpha = 0.85 * bell;
      ctx.fillStyle = '#3B0764';
      ctx.strokeStyle = '#EC4899';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(-28, -112 * Math.min(1, ap * 2), 34, 48, -0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Rika giant glowing eye & claws embracing forward
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-16, -124 * Math.min(1, ap * 2), 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F9A8D4';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-10, -96);
      ctx.quadraticCurveTo(18, -104, 24, -84);
      ctx.moveTo(-10, -86);
      ctx.quadraticCurveTo(22, -92, 26, -72);
      ctx.stroke();
      break;
    }

    case 'higuruma': {
      // Towering blindfolded Judgeman + Golden Scales of Justice!
      ctx.globalAlpha = 0.84 * bell;
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(-28, -118, 22, 40, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Golden scales crossbar
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-58, -138);
      ctx.lineTo(2, -138);
      ctx.stroke();
      // Scale pans
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.arc(-58, -122, 9, 0, Math.PI);
      ctx.arc(2, -122, 9, 0, Math.PI);
      ctx.fill();
      break;
    }

    case 'hanami': {
      // Giant crimson-gold lotus flower & wooden roots blooming wide behind Hanami!
      ctx.globalAlpha = 0.85 * bell;
      const r = 56 * Math.min(1, ap * 2.2);
      for (let p = 0; p < 8; p++) {
        const ang = (p * Math.PI) / 4 + ap * 0.6;
        ctx.fillStyle = p % 2 === 0 ? '#F472B6' : '#FB7185';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(
          Math.cos(ang) * r * 0.65,
          -62 + Math.sin(ang) * r * 0.65,
          20,
          10,
          ang,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, -62, 14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'uro': {
      // Iridescent warped sky-curtain shards pulled diagonally across the air!
      ctx.globalAlpha = 0.65 * bell;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-48, -150);
      ctx.quadraticCurveTo(8, -95 + ap * 30, 52, -130 + ap * 24);
      ctx.lineTo(38, -12);
      ctx.quadraticCurveTo(-8, -32, -52, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'jogo': {
      // Mt. Fuji volcanic caldera eruption plume behind Jogo
      ctx.globalAlpha = 0.85 * bell;
      const g = ctx.createLinearGradient(0, -90, 0, -240);
      g.addColorStop(0, '#EA580C');
      g.addColorStop(0.5, '#FACC15');
      g.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-16, -90);
      ctx.lineTo(-42, -230 * bell - 60);
      ctx.lineTo(42, -230 * bell - 60);
      ctx.lineTo(16, -90);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'kenjaku': {
      // Towering dark-gold Womb Profusion spirit totem & swirling Uzumaki spiral vortex!
      ctx.globalAlpha = 0.85 * bell;
      ctx.fillStyle = '#3B0764';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-24, -172 * Math.min(1, ap * 2), 48, 170 * Math.min(1, ap * 2), 14);
      ctx.fill();
      ctx.stroke();

      // Spiraling Maximum Uzumaki rings behind head
      ctx.save();
      ctx.translate(0, -108);
      ctx.rotate(ap * Math.PI * 5);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.5;
      for (let r = 1; r <= 3; r++) {
        ctx.beginPath();
        ctx.arc(0, 0, r * 18, 0, Math.PI * 1.45);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'kashimo': {
      // Radiant Mythical Beast Amber halo & crackling sky-bolt arc!
      ctx.globalAlpha = 0.82 * bell;
      const ambGrad = ctx.createRadialGradient(0, -68, 8, 0, -68, 84);
      ambGrad.addColorStop(0, 'rgba(34, 211, 238, 0.55)');
      ambGrad.addColorStop(0.6, 'rgba(168, 85, 247, 0.35)');
      ambGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ambGrad;
      ctx.beginPath();
      ctx.arc(0, -68, 84, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'dagon': {
      // Surging sunlit ocean wave crest behind Dagon!
      ctx.globalAlpha = 0.82 * bell;
      ctx.fillStyle = '#0891B2';
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-68, 0);
      ctx.quadraticCurveTo(-52, -110 * bell, 0, -124 * bell);
      ctx.quadraticCurveTo(52, -110 * bell, 68, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'uraume': {
      // Giant luminous pale-cyan Ice Moon hovering behind Uraume!
      ctx.globalAlpha = 0.78 * bell;
      const moonGrad = ctx.createRadialGradient(0, -96, 8, 0, -96, 56);
      moonGrad.addColorStop(0, '#FFFFFF');
      moonGrad.addColorStop(0.55, '#BAE6FD');
      moonGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = moonGrad;
      ctx.beginPath();
      ctx.arc(0, -96, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -96, 40, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'takaba': {
      // Bright yellow comedy stage spotlight beam beaming down from overhead!
      ctx.globalAlpha = 0.5 * bell;
      const spot = ctx.createLinearGradient(0, -240, 0, 0);
      spot.addColorStop(0, 'rgba(250, 204, 21, 0)');
      spot.addColorStop(0.45, 'rgba(250, 204, 21, 0.52)');
      spot.addColorStop(1, 'rgba(236, 72, 153, 0.25)');
      ctx.fillStyle = spot;
      ctx.beginPath();
      ctx.moveTo(-18, -240);
      ctx.lineTo(18, -240);
      ctx.lineTo(74, 4);
      ctx.lineTo(-74, 4);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

/**
 * Drawn in fighter-local space AFTER the fighter body so front effects, kanji,
 * film frames, swords, speech rings, and muzzle bursts shine crisply over the fighter!
 */
export function drawSignatureAnimationFront(
  ctx: CanvasRenderingContext2D,
  f: FighterState,
  cfg: CharacterConfig,
  ap: number
) {
  const bell = Math.sin(ap * Math.PI);

  ctx.save();

  if (f.mahoragaActive) {
    // Golden adaptation roar shockwave rings!
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 4;
    ctx.globalAlpha = 1 - ap;
    ctx.beginPath();
    ctx.arc(0, -140, 28 + ap * 145, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  switch (f.characterId) {
    case 'gojo': {
      // Blindfold fluttering away + glowing Six Eyes lens flare!
      ctx.globalAlpha = Math.max(0, 1 - ap * 1.2);
      ctx.fillStyle = '#090b10';
      ctx.save();
      ctx.translate(-18 - ap * 44, -108 - ap * 48);
      ctx.rotate(-0.6 - ap * 1.6);
      ctx.fillRect(-14, -4, 28, 8);
      ctx.restore();

      ctx.globalAlpha = bell;
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(6, -86 - 54 * bell, 6 + bell * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(6, -86 - 54 * bell, 2.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'yuji': {
      // Black Flash crimson-black lightning crackling across Yuji!
      ctx.globalAlpha = bell;
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 3;
      for (let b = 0; b < 5; b++) {
        const ang = (b * Math.PI * 2) / 5 + ap * 4;
        ctx.beginPath();
        ctx.moveTo(0, -54);
        ctx.lineTo(Math.cos(ang) * 32, -54 + Math.sin(ang) * 32);
        ctx.lineTo(Math.cos(ang + 0.25) * 60, -54 + Math.sin(ang + 0.25) * 58);
        ctx.stroke();
      }
      break;
    }

    case 'hakari': {
      // Emerald fever sparkles bursting around dance!
      ctx.globalAlpha = bell;
      for (let s = 0; s < 6; s++) {
        const ang = ap * 8 + (s * Math.PI) / 3;
        ctx.fillStyle = s % 2 === 0 ? '#10B981' : '#FDE047';
        ctx.fillRect(Math.cos(ang) * 42 - 3, -58 + Math.sin(ang) * 32 - 3, 6, 6);
      }
      break;
    }

    case 'sukuna': {
      // Diagonal crimson-black Shrine dismantle slash lines ripping around Sukuna!
      ctx.globalAlpha = bell;
      for (let s = 0; s < 6; s++) {
        const ox = Math.sin(s * 2.1 + ap * 4) * 44;
        const oy = -18 - s * 16;
        ctx.strokeStyle = s % 2 === 0 ? '#EF4444' : '#09090B';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(ox - 28, oy - 16);
        ctx.lineTo(ox + 28, oy + 16);
        ctx.stroke();
      }
      break;
    }

    case 'mahito': {
      // Violet Soul distortion ring & jagged bone-spike burst
      ctx.globalAlpha = 1 - ap;
      ctx.strokeStyle = f.superAwakened ? '#C084FC' : '#818CF8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -58, 22 + ap * 76, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case 'choso': {
      if (ap <= 0.45) {
        // Spinning Convergence blood orb between palms!
        const r = 10 + Math.sin(ap * 24) * 3;
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.arc(16, -62, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FECACA';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      break;
    }

    case 'todo': {
      // Boogie Woogie CLAP! shockwave + pink Takada idol stars!
      if (ap >= 0.42) {
        const cp = Math.min(1, (ap - 0.42) / 0.58);
        ctx.globalAlpha = 1 - cp;
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(12, -58, 18 + cp * 105, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#F472B6';
        ctx.font = 'bold 18px Impact, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CLAP!', 12, -98 - cp * 24);
        for (let st = 0; st < 4; st++) {
          const ang = st * 1.57 + cp * 2;
          ctx.fillStyle = '#FDE047';
          ctx.fillRect(12 + Math.cos(ang) * (28 + cp * 48), -58 + Math.sin(ang) * (28 + cp * 48), 6, 6);
        }
      }
      break;
    }

    case 'naoya': {
      // 3 crisp 24FPS golden projection film frames + speed clones!
      ctx.globalAlpha = bell;
      for (let fIdx = -1; fIdx <= 1; fIdx++) {
        const fx = fIdx * 36 * Math.sin(ap * Math.PI * 2);
        ctx.strokeStyle = fIdx === 0 ? '#F59E0B' : '#38BDF8';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(fx - 22, -104, 44, 98);
        // Film sprocket notches
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(fx - 22, -96, 4, 6);
        ctx.fillRect(fx + 18, -96, 4, 6);
      }
      ctx.fillStyle = '#FDE047';
      ctx.font = '900 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('24 FPS', 0, -114);
      break;
    }

    case 'nanami': {
      // Golden 7:3 Ratio line locking cleanly across target plane!
      ctx.globalAlpha = bell;
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-48, -62);
      ctx.lineTo(54, -62);
      ctx.stroke();
      // Ratio notch at 7:3 split
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(22, -74, 5, 24);
      ctx.fillStyle = '#FDE047';
      ctx.font = '900 15px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('7 : 3', 24, -84);
      break;
    }

    case 'mechamaru': {
      // Glowing cyan/red Absolute Reactor burst rings & steam vents!
      ctx.globalAlpha = 1 - ap * 0.7;
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(4, -52, 16 + ap * 64, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      for (let v = -1; v <= 1; v += 2) {
        ctx.beginPath();
        ctx.arc(v * (20 + ap * 36), -68 - ap * 24, 6 * (1 - ap), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'yuta': {
      // Gleaming rose-pink ring flare on raised left hand!
      ctx.globalAlpha = bell;
      ctx.fillStyle = '#EC4899';
      ctx.beginPath();
      ctx.arc(14, -98, 9 + Math.sin(ap * 24) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(14, -98, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'higuruma': {
      // Courtroom pedestal + GUILTY! golden gavel stamp!
      if (ap >= 0.45) {
        const gp = Math.min(1, (ap - 0.45) / 0.55);
        ctx.globalAlpha = 1 - gp * 0.65;
        ctx.fillStyle = '#78350F';
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 2.5;
        ctx.fillRect(14, -28, 30, 28);
        ctx.strokeRect(14, -28, 30, 28);
        ctx.fillStyle = '#FDE047';
        ctx.font = '900 18px Impact, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('GUILTY!', 28, -42 - gp * 26);
      }
      break;
    }

    case 'ryu': {
      // Cigarette smoke curl upward then roaring cobalt plasma flare from his pompadour tip!
      if (ap < 0.45) {
        ctx.globalAlpha = 0.75 * (1 - ap * 2);
        ctx.fillStyle = '#E2E8F0';
        for (let sm = 0; sm < 3; sm++) {
          ctx.beginPath();
          ctx.arc(14 + sm * 4, -84 - ap * 75 - sm * 12, 4 + sm * 2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const bp = Math.sin(((ap - 0.45) / 0.55) * Math.PI);
        ctx.globalAlpha = bp;
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(28, -94, 16 * bp + 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(28, -94, 8 * bp + 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(28, -94);
        ctx.lineTo(28 + 85 * bp, -90);
        ctx.stroke();
      }
      break;
    }

    case 'meimei': {
      // Shimmering gold Yen coins + 4 swooping black crows!
      ctx.globalAlpha = bell;
      for (let c = 0; c < 4; c++) {
        const ang = ap * 6 + c * 1.57;
        const cx = Math.cos(ang) * (24 + ap * 44);
        const cy = -72 + Math.sin(ang) * 28;
        ctx.fillStyle = '#FBBF24';
        ctx.beginPath();
        ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#09090B';
        ctx.beginPath();
        ctx.moveTo(-cx, cy - 14);
        ctx.lineTo(-cx - 10, cy - 20);
        ctx.lineTo(-cx - 4, cy - 12);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'haruta': {
      // Hand-sword tossed spinning high overhead + 6 twinkling Miracle stars!
      const tossH = Math.sin(ap * Math.PI) * 64;
      ctx.save();
      ctx.translate(14, -92 - tossH);
      ctx.rotate(ap * Math.PI * 8);
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 2;
      ctx.fillRect(-16, -2.5, 32, 5);
      ctx.strokeRect(-16, -2.5, 32, 5);
      ctx.restore();

      ctx.globalAlpha = bell;
      ctx.fillStyle = '#E879F9';
      for (let m = 0; m < 6; m++) {
        const ang = (m * Math.PI) / 3 + ap * 4;
        ctx.fillText('✦', Math.cos(ang) * 34 - 4, -56 + Math.sin(ang) * 26);
      }
      break;
    }

    case 'charles': {
      // Glowing orange comic manga speed-line panel floating around Charles!
      ctx.globalAlpha = bell;
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 3;
      ctx.strokeRect(-38, -112, 84, 108);
      ctx.strokeStyle = '#09090B';
      ctx.lineWidth = 2;
      for (let l = 0; l < 5; l++) {
        ctx.beginPath();
        ctx.moveTo(-38, -100 + l * 22);
        ctx.lineTo(-14, -94 + l * 22);
        ctx.stroke();
      }
      break;
    }

    case 'locust': {
      // Rapidly buzzing emerald wings + "CLEVER!" flex burst!
      ctx.globalAlpha = bell;
      ctx.fillStyle = 'rgba(74, 222, 128, 0.45)';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(
          side * 26,
          -62 + Math.sin(ap * 45) * 4,
          18,
          7,
          side * -0.45,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.fillStyle = '#4ADE80';
      ctx.font = '900 14px Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CLEVER!', 0, -112);
      break;
    }

    case 'toji': {
      // Supersonic purple Mach slash arc when unsheathing from Inventory Worm!
      if (ap >= 0.45) {
        const sp = Math.min(1, (ap - 0.45) / 0.45);
        ctx.globalAlpha = 1 - sp;
        ctx.strokeStyle = '#A855F7';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(16, -54, 58, -1.1, 1.1);
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      break;
    }

    case 'kuro': {
      // Dark buzzing cyclone of lime-eyed cockroaches spiraling upward!
      ctx.globalAlpha = bell;
      for (let b = 0; b < 9; b++) {
        const ang = ap * 12 + b * 0.7;
        const rad = 22 + (b % 3) * 14;
        const bx = Math.cos(ang) * rad;
        const by = -18 - ((b * 12 + ap * 75) % 92);
        ctx.fillStyle = '#18181B';
        ctx.beginPath();
        ctx.ellipse(bx, by, 5, 3, ang, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#A3E635';
        ctx.fillRect(bx + 1, by - 1, 2, 2);
      }
      break;
    }

    case 'inumaki': {
      // Resonant purple Cursed Speech rings + floating kanji "止" (Don't Move)!
      if (ap >= 0.42) {
        const wp = Math.min(1, (ap - 0.42) / 0.58);
        ctx.globalAlpha = 1 - wp;
        ctx.strokeStyle = '#A855F7';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(24, -74, 14 + wp * 78, -0.8, 0.8);
        ctx.stroke();
        ctx.fillStyle = '#E9D5FF';
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('止', 46 + wp * 28, -70);
      }
      break;
    }

    case 'jogo': {
      // Buzzing Ember Insects + fiery ring
      ctx.globalAlpha = bell;
      for (let i = 0; i < 4; i++) {
        const ang = ap * 10 + i * 1.57;
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 40, -64 + Math.sin(ang) * 28, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'kenjaku': {
      // Swirling grade-1 curse orbs & glowing forehead purple third eye / brain glow!
      ctx.globalAlpha = bell;
      for (let c = 0; c < 5; c++) {
        const ang = ap * 9 + (c * Math.PI * 2) / 5;
        ctx.fillStyle = c % 2 === 0 ? '#9333EA' : '#F59E0B';
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 46, -64 + Math.sin(ang) * 32, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'kashimo': {
      // Jagged cyan & violet electromagnetic lightning arcs whipping around Kashimo!
      ctx.globalAlpha = bell;
      for (let b = 0; b < 6; b++) {
        const ang = (b * Math.PI) / 3 + ap * 7;
        ctx.strokeStyle = b % 2 === 0 ? '#38BDF8' : '#E879F9';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -56);
        ctx.lineTo(Math.cos(ang) * 28, -56 + Math.sin(ang) * 28);
        ctx.lineTo(Math.cos(ang + 0.3) * 62, -56 + Math.sin(ang + 0.3) * 56);
        ctx.stroke();
      }
      break;
    }

    case 'nobara': {
      // Floating Straw Doll + crimson resonance nails & 共鳴!
      ctx.globalAlpha = bell;
      // Floating Straw Doll
      ctx.fillStyle = '#D97706';
      ctx.fillRect(28, -74, 14, 24);
      ctx.beginPath();
      ctx.arc(35, -80, 7, 0, Math.PI * 2);
      ctx.fill();
      // Resonance spark & crimson nails
      if (ap > 0.45) {
        const rp = Math.min(1, (ap - 0.45) / 0.55);
        ctx.strokeStyle = '#FB7185';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(35, -66, 12 + rp * 64, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#FEF08A';
        ctx.font = 'bold 18px Impact, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('RESONANCE!', 35, -98 - rp * 22);
      }
      break;
    }

    case 'maki': {
      // Emerald Heavenly Restriction sonic speed arc & Split Soul flash!
      ctx.globalAlpha = 1 - ap * 0.65;
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(10, -56, 56, -1.0, 1.0);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }

    case 'dagon': {
      // Orbiting snapping Death Swarm piranha silhouettes!
      ctx.globalAlpha = bell;
      for (let fIdx = 0; fIdx < 4; fIdx++) {
        const ang = ap * 8 + fIdx * 1.57;
        const fx = Math.cos(ang) * 48;
        const fy = -64 + Math.sin(ang) * 30;
        ctx.fillStyle = fIdx % 2 === 0 ? '#06B6D4' : '#38BDF8';
        ctx.beginPath();
        ctx.ellipse(fx, fy, 9, 5, ang, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'uraume': {
      // Swirling crystalline snow petals & Frost Calm exhale!
      ctx.globalAlpha = bell;
      ctx.fillStyle = '#E0F2FE';
      for (let s = 0; s < 8; s++) {
        const ang = ap * 5 + (s * Math.PI) / 4;
        ctx.fillRect(Math.cos(ang) * (24 + ap * 34), -66 + Math.sin(ang) * 26, 4, 4);
      }
      break;
    }

    case 'takaba': {
      // Floating comic "HAHAHA!" & star confetti!
      ctx.globalAlpha = bell;
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#09090B';
      ctx.lineWidth = 3;
      ctx.font = '900 18px Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('HAHAHA!', 0, -108 - Math.abs(Math.sin(ap * Math.PI * 4)) * 12);
      ctx.fillText('HAHAHA!', 0, -108 - Math.abs(Math.sin(ap * Math.PI * 4)) * 12);
      for (let st = 0; st < 5; st++) {
        const ang = ap * 7 + (st * Math.PI * 2) / 5;
        ctx.fillStyle = st % 2 === 0 ? '#EC4899' : '#38BDF8';
        ctx.fillRect(Math.cos(ang) * 44 - 3, -64 + Math.sin(ang) * 30 - 3, 6, 6);
      }
      break;
    }

    default: {
      ctx.globalAlpha = 1 - ap;
      ctx.strokeStyle = cfg.primaryColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -54, 24 + ap * 64, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

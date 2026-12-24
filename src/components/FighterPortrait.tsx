import { useEffect, useState } from 'react';
import { CharacterConfig } from '../game/types';

interface FighterPortraitProps {
  character: CharacterConfig;
  className?: string;
}

export function FighterPortrait({ character, className = '' }: FighterPortraitProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [character.portrait]);

  if (character.portrait && !imgError) {
    return (
      <img
        src={character.portrait}
        alt={`${character.name} portrait`}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`h-full w-full object-cover ${character.portraitPosition || 'object-[50%_20%]'} ${className}`}
      />
    );
  }

  // Stylized cel-shaded anime SVG bust portrait for the 9 additional sorcerers
  return (
    <svg
      viewBox="0 0 120 120"
      className={`h-full w-full ${className}`}
      aria-label={`${character.name} portrait`}
    >
      <defs>
        <linearGradient id={`bg-${character.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={character.secondaryColor} stopOpacity="0.45" />
          <stop offset="55%" stopColor="#0f172a" />
          <stop offset="100%" stopColor={character.primaryColor} stopOpacity="0.42" />
        </linearGradient>
        <radialGradient id={`aura-${character.id}`} cx="50%" cy="48%" r="48%">
          <stop offset="0%" stopColor={character.primaryColor} stopOpacity="0.6" />
          <stop offset="100%" stopColor={character.primaryColor} stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="120" height="120" fill={`url(#bg-${character.id})`} />
      <circle cx="60" cy="58" r="52" fill={`url(#aura-${character.id})`} />

      {/* Speed / Cursed Energy Rays */}
      <path
        d="M12 108 L38 66 M108 108 L82 66 M24 18 L42 40 M96 18 L78 40"
        stroke={character.primaryColor}
        strokeOpacity="0.35"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Shoulders & Outfit */}
      <path
        d="M18 120 C20 88 38 78 60 78 C82 78 100 88 102 120 Z"
        fill={character.outfitColor}
        stroke="#090b10"
        strokeWidth="2.5"
      />
      <path
        d="M44 78 L60 100 L76 78"
        fill="none"
        stroke={character.accentOutfitColor}
        strokeWidth="4"
        strokeLinejoin="round"
      />

      {/* Character-specific outfit details */}
      {character.id === 'nanami' && (
        <>
          <polygon points="55,84 65,84 63,120 57,120" fill="#FDE047" />
          <circle cx="60" cy="96" r="2.2" fill="#090b10" />
          <circle cx="60" cy="106" r="2.2" fill="#090b10" />
        </>
      )}
      {character.id === 'yuta' && (
        <path d="M26 95 L94 95" stroke="#090b10" strokeWidth="3" />
      )}
      {character.id === 'todo' && (
        <path d="M28 84 C38 78 82 78 92 84 L96 120 L24 120 Z" fill="#C49A7B" stroke="#090b10" strokeWidth="2" />
      )}
      {character.id === 'mechamaru' && (
        <>
          <rect x="34" y="84" width="52" height="36" rx="8" fill="#1E293B" stroke="#475569" strokeWidth="2" />
          <circle cx="60" cy="99" r="7" fill="#EF4444" />
          <circle cx="60" cy="99" r="3.5" fill="#FEF08A" />
        </>
      )}
      {character.id === 'toji' && (
        <path d="M22 92 Q45 84 68 96 Q84 104 98 94" stroke="#6D28D9" strokeWidth="7" strokeLinecap="round" fill="none" />
      )}
      {character.id === 'inumaki' && (
        <rect x="38" y="64" width="44" height="30" rx="6" fill="#1E1B4B" stroke="#090b10" strokeWidth="2.5" />
      )}
      {character.id === 'jogo' && (
        <>
          <path d="M46 28 L60 8 L74 28 Z" fill="#334155" stroke="#090b10" strokeWidth="2" />
          <circle cx="60" cy="14" r="5" fill="#F97316" />
        </>
      )}
      {character.id === 'kenjaku' && (
        <path
          d="M28 84 Q60 110 92 84 L96 120 L24 120 Z"
          fill="#991B1B"
          stroke="#F59E0B"
          strokeWidth="2.5"
        />
      )}
      {character.id === 'geto' && (
        <path
          d="M28 84 L92 106 L96 120 L24 120 Z"
          fill="#F59E0B"
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'yuki' && (
        <circle cx="94" cy="34" r="9" fill="#F59E0B" stroke="#090b10" strokeWidth="2" />
      )}
      {character.id === 'takaba' && (
        <path
          d="M60 78 L102 78 L102 120 L60 120 Z"
          fill="#18181B"
          stroke="#090b10"
          strokeWidth="2"
        />
      )}
      {character.id === 'dagon' && (
        <path
          d="M42 74 Q50 96 44 114 M54 74 Q60 100 58 118 M66 74 Q70 98 74 115 M78 72 Q84 94 82 110"
          stroke="#EA580C"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
        />
      )}

      {/* Neck & Head */}
      <rect x="52" y="66" width="16" height="16" rx="4" fill={character.skinColor} />
      <ellipse
        cx="60"
        cy="50"
        rx="22"
        ry="24"
        fill={character.id === 'mechamaru' ? '#CBD5E1' : character.skinColor}
        stroke="#090b10"
        strokeWidth="2.5"
      />

      {/* Facial Marks & Accessories */}
      {character.id === 'mahito' && (
        <path
          d="M44 48 L56 44 M46 44 L48 50 M52 42 L54 48 M54 62 C58 58 64 56 72 58 M61 55 L61 63 M67 54 L67 62"
          stroke="#475569"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      )}
      {character.id === 'choso' && (
        <path
          d="M41 48 L79 48"
          stroke="#991B1B"
          strokeWidth="5"
          strokeLinecap="round"
        />
      )}
      {character.id === 'todo' && (
        <path d="M44 36 L52 60" stroke="#9F1239" strokeWidth="2.2" strokeLinecap="round" />
      )}
      {character.id === 'mechamaru' && (
        <>
          <path d="M40 50 L80 50" stroke="#0F172A" strokeWidth="2" />
          <circle cx="51" cy="48" r="4" fill="#38BDF8" />
          <circle cx="69" cy="48" r="4" fill="#EF4444" />
        </>
      )}

      {character.id === 'toji' && (
        <path d="M64 56 L76 62" stroke="#9F1239" strokeWidth="2.2" strokeLinecap="round" />
      )}
      {character.id === 'uro' && (
        <path d="M41 44 Q50 38 58 46" stroke="#38BDF8" strokeWidth="2.5" fill="none" />
      )}
      {character.id === 'inumaki' && (
        <path d="M47 59 L51 64 M69 59 L73 64" stroke="#A855F7" strokeWidth="2" strokeLinecap="round" />
      )}
      {character.id === 'kenjaku' && (
        <path
          d="M39 36 L81 36 M45 32 L45 40 M53 32 L53 40 M60 32 L60 40 M67 32 L67 40 M75 32 L75 40"
          stroke="#1E293B"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
      {character.id === 'kashimo' && (
        <path
          d="M44 53 L48 58 M76 53 L72 58"
          stroke="#0284C7"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      )}
      {character.id === 'maki' && (
        <path d="M42 38 L50 56 M66 57 L75 62" stroke="#9F1239" strokeWidth="1.8" strokeLinecap="round" />
      )}

      {/* Eyes */}
      {character.id === 'nanami' ? (
        <>
          <ellipse cx="50" cy="49" rx="7" ry="4.5" fill="#38BDF8" stroke="#090b10" strokeWidth="2" />
          <ellipse cx="70" cy="49" rx="7" ry="4.5" fill="#38BDF8" stroke="#090b10" strokeWidth="2" />
          <line x1="57" y1="49" x2="63" y2="49" stroke="#090b10" strokeWidth="2" />
        </>
      ) : character.id === 'maki' ? (
        <>
          <rect x="42" y="45" width="14" height="8" rx="3" fill="#10B981" fillOpacity="0.35" stroke="#090b10" strokeWidth="2" />
          <rect x="64" y="45" width="14" height="8" rx="3" fill="#10B981" fillOpacity="0.35" stroke="#090b10" strokeWidth="2" />
          <line x1="56" y1="49" x2="64" y2="49" stroke="#090b10" strokeWidth="2" />
        </>
      ) : character.id === 'dagon' ? (
        <>
          <circle cx="49" cy="47" r="6" fill="#FEF08A" stroke="#090b10" strokeWidth="2" />
          <circle cx="71" cy="47" r="6" fill="#FEF08A" stroke="#090b10" strokeWidth="2" />
          <circle cx="49" cy="47" r="2.2" fill="#090b10" />
          <circle cx="71" cy="47" r="2.2" fill="#090b10" />
        </>
      ) : character.id === 'jogo' ? (
        <>
          <circle cx="60" cy="49" r="9.5" fill="#F8FAFC" stroke="#090b10" strokeWidth="2.2" />
          <circle cx="60" cy="49" r="4.5" fill="#DC2626" />
          <circle cx="60" cy="49" r="2" fill="#090b10" />
        </>
      ) : character.id !== 'mechamaru' ? (
        <>
          <path d="M45 48 L54 50 L47 52 Z" fill={character.id === 'mahito' ? '#6366F1' : character.id === 'kuro' ? '#A3E635' : character.id === 'kashimo' ? '#06B6D4' : character.id === 'uraume' ? '#DC2626' : '#090b10'} />
          <path d="M75 48 L66 50 L73 52 Z" fill={character.id === 'mahito' ? '#6366F1' : character.id === 'kuro' ? '#A3E635' : character.id === 'kashimo' ? '#06B6D4' : character.id === 'uraume' ? '#DC2626' : '#090b10'} />
          {character.id === 'higuruma' && (
            <path d="M44 55 L52 55 M68 55 L76 55" stroke="#64748B" strokeWidth="1.2" />
          )}
        </>
      ) : null}

      {/* Mouth / Smirk */}
      {character.id !== 'mechamaru' && (
        <path
          d={
            character.id === 'mahito' || character.id === 'naoya' || character.id === 'todo'
              ? 'M52 61 Q60 66 69 59'
              : 'M53 62 L67 61'
          }
          fill="none"
          stroke="#090b10"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}

      {/* Hair Silhouettes */}
      {character.id === 'mahito' && (
        <path
          d="M34 52 C32 24 48 16 62 18 C78 18 88 30 86 56 L82 70 L78 44 L66 36 L58 44 L48 34 L38 48 Z"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'megumi' && (
        <path
          d="M33 48 L26 30 L42 32 L46 14 L58 26 L66 12 L74 28 L92 22 L84 44 L86 52 L74 36 L60 40 L46 34 Z"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'choso' && (
        <path
          d="M36 46 L24 22 L44 28 L58 18 L66 28 L94 20 L84 46 L72 34 L48 34 Z"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'todo' && (
        <path
          d="M38 44 C38 26 48 20 60 20 C72 20 82 26 82 44 L76 34 L44 34 Z M54 20 L60 12 L66 20 Z"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2"
        />
      )}
      {character.id === 'naoya' && (
        <path
          d="M37 46 C38 24 52 18 62 18 C76 18 85 28 83 48 L74 34 L62 42 L50 32 Z"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'nanami' && (
        <path
          d="M37 45 C38 24 50 20 60 20 C72 20 83 25 83 45 L72 32 L58 34 L44 38 Z"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'mechamaru' && (
        <path
          d="M36 42 L44 20 L60 26 L76 20 L84 42 Z"
          fill="#64748B"
          stroke="#090b10"
          strokeWidth="2"
        />
      )}
      {character.id === 'yuta' && (
        <path
          d="M36 48 C37 22 50 18 61 18 C74 18 84 26 84 48 L74 34 L60 44 L48 35 Z"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'higuruma' && (
        <path
          d="M37 46 C37 24 50 19 60 19 C73 19 83 26 83 46 L72 32 L61 42 L50 32 Z"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'toji' && (
        <path
          d="M36 46 C37 22 50 17 60 17 C73 17 83 25 84 46 L72 34 L63 44 L54 34 L44 43 Z"
          fill="#0F172A"
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'uro' && (
        <path
          d="M36 50 C36 22 49 17 60 17 C73 17 84 26 84 52 L80 68 L74 36 L60 32 L46 36 L40 68 Z"
          fill="#E2E8F0"
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'kuro' && (
        <path
          d="M42 32 L22 14 M78 32 L98 14"
          stroke="#84CC16"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      )}
      {character.id === 'inumaki' && (
        <path
          d="M35 46 C36 22 50 18 60 18 C73 18 84 25 85 46 L72 33 L60 39 L48 33 Z"
          fill="#E2E8F0"
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'kenjaku' && (
        <path
          d="M35 50 C35 20 50 16 60 16 C72 16 85 24 85 50 L82 68 L74 32 L60 28 L46 32 L38 68 Z M54 16 L60 6 L66 16 Z"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'kashimo' && (
        <path
          d="M36 46 L24 18 L44 26 L56 16 L66 26 L96 18 L84 46 L72 33 L48 33 Z"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'nobara' && (
        <path
          d="M35 48 C36 21 50 17 60 17 C74 17 85 25 85 48 L82 64 L74 36 L60 34 L46 36 L38 64 Z"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'maki' && (
        <path
          d="M36 45 C37 22 50 17 60 17 C73 17 84 25 84 45 L72 32 L54 36 L44 32 Z M76 28 L98 16 L88 38 Z"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'uraume' && (
        <>
          <path
            d="M35 48 C36 21 50 17 60 17 C74 17 85 25 85 48 L82 62 L74 34 L60 36 L46 34 L38 62 Z"
            fill={character.hairColor}
            stroke="#090b10"
            strokeWidth="2.2"
          />
          <path d="M68 20 L79 26 L75 38 L66 30 Z" fill="#DC2626" />
        </>
      )}
      {character.id === 'takaba' && (
        <path
          d="M37 44 L34 24 L48 26 L56 14 L64 26 L76 16 L83 44 L70 32 L50 32 Z"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'yuki' && (
        <path
          d="M35 48 C35 20 50 16 60 16 C73 16 85 24 85 50 L84 72 L75 34 L60 32 L45 34 L36 72 Z"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'geto' && (
        <path
          d="M35 50 C35 20 50 16 60 16 C72 16 85 24 85 50 L82 66 L74 32 L60 28 L46 32 L38 66 Z M54 16 L60 6 L66 16 Z M58 30 L56 46"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'yorozu' && (
        <path
          d="M34 50 C34 20 49 16 60 16 C72 16 86 24 86 50 L84 74 L74 34 L60 30 L46 34 L36 74 Z"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {character.id === 'kusakabe' && (
        <path
          d="M36 45 L33 26 L47 26 L56 18 L66 24 L80 22 L84 45 L72 32 L48 32 Z"
          fill={character.hairColor}
          stroke="#090b10"
          strokeWidth="2.2"
        />
      )}
      {(character.barLabel === 'CUSTOM' || (!character.portrait && character.universe)) && (
        <>
          {/* Rear anime hair spikes */}
          <path
            d="M28 54 L16 32 L34 36 L26 14 L46 26 L56 8 L66 24 L78 8 L86 28 L104 18 L92 42 L100 58 L84 52 L74 36 L60 40 L46 36 L34 54 Z"
            fill={character.hairColor}
            stroke="#090b10"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Front bang locks */}
          <path
            d="M36 42 L44 52 L52 38 L60 54 L68 38 L76 52 L84 42 L76 30 L60 28 L44 30 Z"
            fill={character.hairColor}
            stroke="#090b10"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Glowing anime eyes */}
          <path d="M43 48 L55 50 L45 54 Z" fill={character.primaryColor} />
          <path d="M77 48 L65 50 L75 54 Z" fill={character.primaryColor} />
          <circle cx="49" cy="50.5" r="1.4" fill="#ffffff" />
          <circle cx="71" cy="50.5" r="1.4" fill="#ffffff" />
          {/* Energy rim aura + diagonal slash */}
          <circle cx="60" cy="58" r="52" fill="none" stroke={character.primaryColor} strokeWidth="2.8" strokeOpacity="0.55" />
          <path d="M10 100 L110 24" stroke={character.secondaryColor} strokeWidth="2.2" strokeOpacity="0.35" strokeLinecap="round" />
          {/* Universe / custom emblem at bottom right */}
          {character.universe && (
            <g>
              <rect x="6" y="6" width="56" height="15" rx="4" fill="#090b10" fillOpacity="0.82" stroke={character.primaryColor} strokeWidth="1" />
              <text
                x="34"
                y="16.5"
                textAnchor="middle"
                fill={character.primaryColor}
                fontSize="7"
                fontWeight="800"
                fontFamily="system-ui, sans-serif"
              >
                {character.universe.slice(0, 10).toUpperCase()}
              </text>
            </g>
          )}
        </>
      )}
    </svg>
  );
}

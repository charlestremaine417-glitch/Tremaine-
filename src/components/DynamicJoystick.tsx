import { useRef, useState } from 'react';

export interface JoystickVector {
  x: number;
  y: number;
}

interface DynamicJoystickProps {
  /** Called continuously while dragging and reset to {x: 0, y: 0} when released */
  onChange: (vec: JoystickVector) => void;
  /** CSS region class defining where touching activates the joystick */
  className?: string;
  /** Maximum knob displacement in pixels */
  radius?: number;
  /** Accent color for the active ring and thumb */
  accentColor?: string;
}

interface ActiveStick {
  pointerId: number;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
}

/**
 * Floating mobile thumbstick that stays completely hidden until touched,
 * spawns directly under the player's finger, and disappears the moment they lift.
 */
export function DynamicJoystick({
  onChange,
  className = 'left-0 bottom-0 w-[48vw] max-w-[380px] h-[56vh] max-h-[420px]',
  radius = 48,
  accentColor = '#38bdf8',
}: DynamicJoystickProps) {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const [stick, setStick] = useState<ActiveStick | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only engage left mouse / touch / pen; ignore right-click camera turns on desktop
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (stick !== null) return;
    const rect = zoneRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const ox = e.clientX - rect.left;
    const oy = e.clientY - rect.top;
    setStick({ pointerId: e.pointerId, originX: ox, originY: oy, knobX: 0, knobY: 0 });
    onChange({ x: 0, y: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stick || e.pointerId !== stick.pointerId) return;
    const rect = zoneRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = e.clientX - rect.left - stick.originX;
    const dy = e.clientY - rect.top - stick.originY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, radius);
    const angle = dist > 0.001 ? Math.atan2(dy, dx) : 0;
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setStick({ ...stick, knobX: kx, knobY: ky });
    const normX = Math.abs(kx / radius) < 0.08 ? 0 : kx / radius;
    const normY = Math.abs(ky / radius) < 0.08 ? 0 : ky / radius;
    onChange({ x: normX, y: normY });
  };

  const handleRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stick || e.pointerId !== stick.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if capture already lost
    }
    setStick(null);
    onChange({ x: 0, y: 0 });
  };

  return (
    <div
      ref={zoneRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handleRelease}
      onPointerCancel={handleRelease}
      aria-label="Touch movement joystick zone"
      className={`pointer-events-auto absolute z-10 select-none touch-none ${className}`}
    >
      {stick && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-slate-950/35 shadow-[0_0_24px_rgba(0,0,0,0.5)]"
          style={{
            left: `${stick.originX}px`,
            top: `${stick.originY}px`,
            width: `${radius * 2}px`,
            height: `${radius * 2}px`,
            borderColor: `${accentColor}aa`,
          }}
        >
          {/* Subtle inner crosshair ring */}
          <div
            className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-50"
            style={{ backgroundColor: accentColor }}
          />
          {/* Draggable thumb knob */}
          <div
            className="absolute left-1/2 top-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/85 shadow-lg"
            style={{
              transform: `translate(calc(-50% + ${stick.knobX}px), calc(-50% + ${stick.knobY}px))`,
              backgroundColor: `${accentColor}cc`,
              boxShadow: `0 0 18px ${accentColor}99`,
            }}
          />
        </div>
      )}
    </div>
  );
}

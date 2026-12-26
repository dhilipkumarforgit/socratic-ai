import { useRef, useState, type ReactNode } from "react";

// Smooth 60fps 3D perspective tilt + dynamic cyan glare wrapper for cards.
export function Tilt3D({
  children,
  className = "",
  maxTilt = 8,
}: {
  children: ReactNode;
  className?: string;
  maxTilt?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<{ rx: number; ry: number; gx: number; gy: number; active: boolean }>({
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 50,
    active: false,
  });

  const handleMove = (clientX: number, clientY: number) => {
    const el = ref.current;
    if (!el) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    setStyle({
      rx: (0.5 - py) * 2 * maxTilt,
      ry: (px - 0.5) * 2 * maxTilt,
      gx: px * 100,
      gy: py * 100,
      active: true,
    });
  };

  const reset = () => {
    setStyle({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  return (
    <div
      ref={ref}
      onPointerMove={(e) => handleMove(e.clientX, e.clientY)}
      onPointerLeave={reset}
      onPointerUp={reset}
      onPointerCancel={reset}
      className={`relative will-change-transform ${className}`}
      style={{
        transform: `perspective(920px) rotateX(${style.rx.toFixed(2)}deg) rotateY(${style.ry.toFixed(2)}deg) ${style.active ? "scale3d(1.015,1.015,1.015)" : "scale3d(1,1,1)"}`,
        transition: style.active ? "transform 90ms ease-out" : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
        transformStyle: "preserve-3d",
      }}
    >
      {children}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit]"
        style={{
          opacity: style.active ? 1 : 0,
          transition: "opacity 220ms ease",
          background: `radial-gradient(240px circle at ${style.gx}% ${style.gy}%, rgba(56,189,248,0.18), transparent 62%)`,
        }}
      />
    </div>
  );
}

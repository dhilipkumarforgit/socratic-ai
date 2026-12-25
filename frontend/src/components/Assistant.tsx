import { Logo } from "@/components/Logo";

// "Socra", the robot guide: logo with a soft pulsing ring.
export function Assistant({ size = 44, live = true }: { size?: number; live?: boolean }) {
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      {live && <span className="pulse-ring absolute inset-0 rounded-2xl border border-sky" />}
      <span className="relative overflow-hidden rounded-2xl glow"><Logo size={size} /></span>
    </span>
  );
}

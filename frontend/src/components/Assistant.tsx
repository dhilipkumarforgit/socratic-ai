// "Socra", the animated 3D robot guide wrapped in rotating neon-cyan energy rings.
export function Assistant({
  size = 44,
  live = true,
  hero = false,
}: {
  size?: number;
  live?: boolean;
  hero?: boolean;
}) {
  return (
    <span
      className={`relative grid shrink-0 place-items-center ${hero ? "animate-float-slow" : ""}`}
      style={{ width: size, height: size }}
    >
      {/* Ambient neon halo */}
      {live && (
        <span
          className="animate-holo-pulse pointer-events-none absolute -inset-1.5 rounded-full"
          style={{
            background: "radial-gradient(circle, rgba(56,189,248,0.34) 0%, rgba(59,130,246,0.08) 55%, transparent 74%)",
          }}
        />
      )}
      {/* Outer counter-rotating energy arc */}
      {live && (
        <span
          className="animate-orbit-rev pointer-events-none absolute -inset-1 rounded-full border border-sky/25"
          style={{
            borderTopColor: "rgba(56, 189, 248, 0.9)",
            borderRightColor: "rgba(56, 189, 248, 0.4)",
          }}
        />
      )}
      {/* Inner rotating neon ring */}
      {live && hero && (
        <span
          className="animate-orbit pointer-events-none absolute -inset-3 rounded-full border border-primary/35"
          style={{
            borderBottomColor: "rgba(34, 211, 238, 0.95)",
            borderLeftColor: "rgba(99, 102, 241, 0.55)",
          }}
        />
      )}
      <span
        className="relative overflow-hidden rounded-full border border-sky/60 bg-[#040a18] shadow-[0_0_20px_rgba(34,211,238,0.35)]"
        style={{ width: size, height: size }}
      >
        <img
          src="/images/socra-avatar.webp"
          alt="Socra AI"
          width={size}
          height={size}
          className="size-full scale-110 object-cover"
        />
      </span>
    </span>
  );
}

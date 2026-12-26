import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

// Lightweight interactive WebGL 3D neural hologram core built with vanilla Three.js.
// Supports touch/mouse drag tilt, dual orbiting energy rings, floating particles, and WebGL fallback.
export function NeuralOrb3D({
  size = 200,
  className = "",
  interactive = true,
  intensity = 1,
}: {
  size?: number;
  className?: string;
  interactive?: boolean;
  intensity?: number;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {
      setFallback(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(size, size);
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.z = 5.4;

    const root = new THREE.Group();
    scene.add(root);

    // 1. Inner glowing core sphere
    const coreGeo = new THREE.IcosahedronGeometry(0.88, 2);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x1d4ed8,
      transparent: true,
      opacity: 0.22 * intensity,
      wireframe: false,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    root.add(coreMesh);

    // 2. Outer crystalline wireframe cage
    const cageGeo = new THREE.IcosahedronGeometry(1.18, 1);
    const cageMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.58 * intensity,
    });
    const cageMesh = new THREE.Mesh(cageGeo, cageMat);
    root.add(cageMesh);

    // 3. Dual orbiting neon torus rings
    const ring1Geo = new THREE.TorusGeometry(1.62, 0.032, 12, 72);
    const ring1Mat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.85 * intensity,
    });
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
    ring1.rotation.x = Math.PI * 0.36;
    root.add(ring1);

    const ring2Geo = new THREE.TorusGeometry(1.92, 0.02, 10, 72);
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: 0x818cf8,
      transparent: true,
      opacity: 0.65 * intensity,
    });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.x = -Math.PI * 0.28;
    ring2.rotation.y = Math.PI * 0.22;
    root.add(ring2);

    // 4. Orbiting 3D particle galaxy
    const count = 88;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 1.55 + Math.random() * 1.15;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const ptsMat = new THREE.PointsMaterial({
      color: 0x67e8f9,
      size: 0.075,
      transparent: true,
      opacity: 0.85 * intensity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(ptsGeo, ptsMat);
    root.add(particles);

    // Pointer / touch interactive rotation target
    let targetRotX = 0;
    let targetRotY = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (!interactive) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!interactive) return;
      if (dragging) {
        targetRotY += (e.clientX - lastX) * 0.012;
        targetRotX += (e.clientY - lastY) * 0.012;
        lastX = e.clientX;
        lastY = e.clientY;
      } else {
        const rect = host.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
        const ny = (e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
        targetRotY = nx * 0.9;
        targetRotX = ny * 0.7;
      }
    };
    const onPointerUp = () => {
      dragging = false;
    };

    if (interactive) {
      host.addEventListener("pointerdown", onPointerDown);
      host.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
    }

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      if (!reduceMotion) {
        cageMesh.rotation.y = t * 0.38;
        cageMesh.rotation.x = t * 0.22;
        coreMesh.rotation.y = -t * 0.26;
        const pulse = 1 + Math.sin(t * 2.2) * 0.05;
        coreMesh.scale.setScalar(pulse);
        ring1.rotation.z = t * 0.55;
        ring2.rotation.z = -t * 0.36;
        ring2.rotation.x = -Math.PI * 0.28 + Math.sin(t * 0.7) * 0.14;
        particles.rotation.y = -t * 0.16;
        particles.rotation.x = Math.sin(t * 0.35) * 0.1;
      }

      root.rotation.y += (targetRotY - root.rotation.y) * 0.08;
      root.rotation.x += (targetRotX - root.rotation.x) * 0.08;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      if (interactive) {
        host.removeEventListener("pointerdown", onPointerDown);
        host.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
      }
      coreGeo.dispose();
      coreMat.dispose();
      cageGeo.dispose();
      cageMat.dispose();
      ring1Geo.dispose();
      ring1Mat.dispose();
      ring2Geo.dispose();
      ring2Mat.dispose();
      ptsGeo.dispose();
      ptsMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [size, interactive, intensity]);

  if (fallback) {
    return (
      <div
        className={`relative grid place-items-center ${className}`}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <span className="animate-orbit absolute inset-2 rounded-full border-2 border-sky/25 border-t-sky" />
        <span className="animate-orbit-rev absolute inset-6 rounded-full border-2 border-indigo-400/25 border-b-cyan" />
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      className={`select-none ${interactive ? "cursor-grab active:cursor-grabbing touch-none" : "pointer-events-none"} ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}

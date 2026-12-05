import type { ThemeMode } from "../store/appStore.js";

export interface WelcomePlanetController {
  setTheme: (theme: ThemeMode) => void;
  start: () => void;
  stop: () => void;
}

interface OrbitNode {
  orbitIndex: 0 | 1;
  angle: number;
  speed: number;
  radius: number;
  label: string;
}

const ORBIT_NODES: OrbitNode[] = [
  { orbitIndex: 0, angle: 0.4, speed: 0.34, radius: 7, label: "RPG" },
  { orbitIndex: 0, angle: 3.55, speed: 0.34, radius: 5.5, label: "FPS" },
  { orbitIndex: 1, angle: 1.9, speed: -0.26, radius: 6.5, label: "INDIE" },
];

// Stylized landmass arcs (lon, lat, angular radius) for an atmospheric Earth-inspired globe
const LAND_PATCHES: ReadonlyArray<readonly [number, number, number]> = [
  [-0.9, 0.38, 0.34],
  [-0.65, 0.15, 0.24],
  [-0.78, -0.32, 0.28],
  [0.25, 0.46, 0.36],
  [0.42, 0.05, 0.33],
  [0.85, 0.32, 0.4],
  [1.45, 0.24, 0.3],
  [1.95, -0.35, 0.25],
  [-2.2, 0.35, 0.34],
  [-1.75, -0.18, 0.22],
];

export function createWelcomePlanet(
  canvas: HTMLCanvasElement,
  initialTheme: ThemeMode,
): WelcomePlanetController {
  let theme: ThemeMode = initialTheme;
  let rafId: number | null = null;
  let rot = 0.4;
  let tiltX = 0;
  let tiltY = 0;
  let targetTiltX = 0;
  let targetTiltY = 0;
  let lastTs = 0;

  const prefersReduced =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const onPointerMove = (e: PointerEvent): void => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    targetTiltX = nx * 0.22;
    targetTiltY = ny * 0.16;
  };

  const onPointerLeave = (): void => {
    targetTiltX = 0;
    targetTiltY = 0;
  };

  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerleave", onPointerLeave);

  function draw(now: number): void {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dt = lastTs ? Math.min(0.05, (now - lastTs) / 1000) : 0.016;
    lastTs = now;

    if (!prefersReduced) {
      rot += dt * 0.18;
      tiltX += (targetTiltX - tiltX) * Math.min(1, dt * 6);
      tiltY += (targetTiltY - tiltY) * Math.min(1, dt * 6);
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(240, Math.round(rect.height));

    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2 + tiltX * 16;
    const cy = h / 2 + tiltY * 12;
    const R = Math.min(w, h) * 0.32;
    const isLight = theme === "light";

    // Outer atmospheric halo
    const halo = ctx.createRadialGradient(cx, cy, R * 0.65, cx, cy, R * 1.62);
    if (isLight) {
      halo.addColorStop(0, "rgba(79, 107, 255, 0.20)");
      halo.addColorStop(0.55, "rgba(56, 189, 248, 0.10)");
      halo.addColorStop(1, "rgba(56, 189, 248, 0)");
    } else {
      halo.addColorStop(0, "rgba(56, 189, 248, 0.28)");
      halo.addColorStop(0.5, "rgba(124, 156, 255, 0.12)");
      halo.addColorStop(1, "rgba(124, 156, 255, 0)");
    }
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.62, 0, Math.PI * 2);
    ctx.fill();

    // Subtle concentric equatorial aura ring
    ctx.save();
    ctx.strokeStyle = isLight ? "rgba(79, 107, 255, 0.16)" : "rgba(148, 197, 255, 0.18)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Helper to draw half of a tilted orbital ellipse (back or front of sphere)
    type OrbitDef = { tilt: number; rx: number; ry: number };
    const orbits: readonly [OrbitDef, OrbitDef] = [
      { tilt: -0.68 + tiltY * 0.3, rx: R * 1.48, ry: R * 0.54 },
      { tilt: 0.72 + tiltX * 0.25, rx: R * 1.44, ry: R * 0.5 },
    ];

    const drawOrbitHalf = (orbitIdx: 0 | 1, front: boolean): void => {
      const o = orbits[orbitIdx];
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(o.tilt);
      ctx.strokeStyle = isLight
        ? front
          ? "rgba(79, 107, 255, 0.42)"
          : "rgba(79, 107, 255, 0.18)"
        : front
          ? "rgba(165, 216, 255, 0.48)"
          : "rgba(165, 216, 255, 0.16)";
      ctx.lineWidth = front ? 1.25 : 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, o.rx, o.ry, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    const drawNodesHalf = (front: boolean): void => {
      for (const n of ORBIT_NODES) {
        const a = n.angle + (prefersReduced ? 0 : now * 0.001 * n.speed);
        const sinA = Math.sin(a);
        const isFront = sinA >= 0;
        if (isFront !== front) continue;

        const o = orbits[n.orbitIndex];
        const lx = Math.cos(a) * o.rx;
        const ly = sinA * o.ry;
        const cosT = Math.cos(o.tilt);
        const sinT = Math.sin(o.tilt);
        const px = cx + lx * cosT - ly * sinT;
        const py = cy + lx * sinT + ly * cosT;

        const depthScale = 0.8 + 0.25 * ((sinA + 1) / 2);
        const nr = n.radius * depthScale;

        // Outer ring around satellite node (exact Planet Earth Figma detail)
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, nr + 4, 0, Math.PI * 2);
        ctx.strokeStyle = isLight ? "rgba(79, 107, 255, 0.38)" : "rgba(255, 255, 255, 0.42)";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(px, py, nr, 0, Math.PI * 2);
        ctx.fillStyle = isLight ? "#4F6BFF" : "#FFFFFF";
        ctx.shadowColor = isLight ? "rgba(79, 107, 255, 0.45)" : "rgba(56, 189, 248, 0.75)";
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.restore();
      }
    };

    // 1) Back orbit halves + back nodes
    drawOrbitHalf(0, false);
    drawOrbitHalf(1, false);
    drawNodesHalf(false);

    // 2) Planet sphere body
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();

    // Ocean gradient
    const ocean = ctx.createRadialGradient(
      cx - R * 0.34,
      cy - R * 0.32,
      R * 0.12,
      cx + R * 0.12,
      cy + R * 0.15,
      R * 1.18,
    );
    if (isLight) {
      ocean.addColorStop(0, "#7DD3FC");
      ocean.addColorStop(0.45, "#3B82F6");
      ocean.addColorStop(0.82, "#1E3A8A");
      ocean.addColorStop(1, "#0F172A");
    } else {
      ocean.addColorStop(0, "#38BDF8");
      ocean.addColorStop(0.42, "#1D4ED8");
      ocean.addColorStop(0.78, "#0F2557");
      ocean.addColorStop(1, "#050B1A");
    }
    ctx.fillStyle = ocean;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

    // Subtle longitude/latitude grid on sphere
    ctx.strokeStyle = isLight ? "rgba(255,255,255,0.16)" : "rgba(186,230,253,0.13)";
    ctx.lineWidth = 0.85;
    for (let lat = -60; lat <= 60; lat += 30) {
      const y = cy + Math.sin((lat * Math.PI) / 180) * R;
      const rxLat = Math.cos((lat * Math.PI) / 180) * R;
      ctx.beginPath();
      ctx.ellipse(cx, y, rxLat, rxLat * 0.18, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Rotating stylized continents / cloud bands
    for (const [lon, lat, angR] of LAND_PATCHES) {
      const shiftedLon = lon + rot;
      const cosLat = Math.cos(lat);
      const x3 = Math.sin(shiftedLon) * cosLat;
      const y3 = Math.sin(lat);
      const z3 = Math.cos(shiftedLon) * cosLat;
      if (z3 < -0.15) continue;

      const px = cx + x3 * R;
      const py = cy - y3 * R;
      const rx = Math.max(4, angR * R * Math.max(0.25, z3));
      const ry = angR * R * 0.72;
      const alpha = Math.min(1, (z3 + 0.15) / 0.85);

      const landGrad = ctx.createRadialGradient(px, py, 0, px, py, Math.max(rx, ry));
      if (isLight) {
        landGrad.addColorStop(0, `rgba(186, 237, 189, ${(0.72 * alpha).toFixed(2)})`);
        landGrad.addColorStop(0.65, `rgba(134, 239, 172, ${(0.38 * alpha).toFixed(2)})`);
        landGrad.addColorStop(1, "rgba(134, 239, 172, 0)");
      } else {
        landGrad.addColorStop(0, `rgba(134, 239, 172, ${(0.58 * alpha).toFixed(2)})`);
        landGrad.addColorStop(0.55, `rgba(56, 189, 248, ${(0.32 * alpha).toFixed(2)})`);
        landGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
      }
      ctx.fillStyle = landGrad;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, x3 * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft specular highlight (top-left sunlight)
    const spec = ctx.createRadialGradient(
      cx - R * 0.38,
      cy - R * 0.38,
      R * 0.04,
      cx - R * 0.3,
      cy - R * 0.3,
      R * 0.65,
    );
    spec.addColorStop(0, "rgba(255, 255, 255, 0.36)");
    spec.addColorStop(0.45, "rgba(255, 255, 255, 0.08)");
    spec.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = spec;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

    // Terminator night shadow (bottom-right depth)
    const shade = ctx.createRadialGradient(
      cx - R * 0.25,
      cy - R * 0.25,
      R * 0.55,
      cx + R * 0.15,
      cy + R * 0.18,
      R * 1.12,
    );
    shade.addColorStop(0, "rgba(0, 0, 0, 0)");
    shade.addColorStop(0.72, "rgba(3, 7, 18, 0.22)");
    shade.addColorStop(1, "rgba(3, 7, 18, 0.72)");
    ctx.fillStyle = shade;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    ctx.restore();

    // Crisp rim light on sphere edge
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.strokeStyle = isLight ? "rgba(255, 255, 255, 0.55)" : "rgba(186, 230, 253, 0.32)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    // 3) Front orbit halves + front nodes
    drawOrbitHalf(0, true);
    drawOrbitHalf(1, true);
    drawNodesHalf(true);

    if (!prefersReduced) {
      rafId = requestAnimationFrame(draw);
    }
  }

  return {
    setTheme(nextTheme: ThemeMode) {
      theme = nextTheme;
      if (prefersReduced || rafId === null) {
        draw(performance.now());
      }
    },
    start() {
      if (rafId !== null) return;
      lastTs = 0;
      if (prefersReduced) {
        draw(performance.now());
      } else {
        rafId = requestAnimationFrame(draw);
      }
    },
    stop() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
  };
}

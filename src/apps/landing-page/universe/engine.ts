export type NodeKind = 'tech' | 'discipline' | 'dev';

export interface NodeSpec {
  id: string;
  kind: NodeKind;
  label: string;
  /** Secondary line shown in the tooltip. */
  detail?: string;
  /** SVG path (24x24 viewBox) for tech nodes. */
  iconPath?: string;
  color?: string;
  avatarUrl?: string | null;
  /** Developer nodes navigate here when clicked. */
  href?: string;
  /** Ids of nodes this one is visually connected to. */
  linksTo?: string[];
}

export interface TooltipInfo {
  kind: NodeKind;
  label: string;
  detail?: string;
}

export interface UniverseHandlers {
  onHover: (info: TooltipInfo | null) => void;
  onTooltipMove: (x: number, y: number) => void;
  onSelect: (href: string) => void;
  onLayout: (cx: number, cy: number, unit: number) => void;
}

interface Dot {
  a: number;
  r: number;
  speed: number;
  size: number;
  phase: number;
}

interface LiveNode {
  spec: NodeSpec;
  index: number;
  orbit: number;
  angle: number;
  slow: number;
  hover: number;
  dots: Dot[];
  icon: Path2D | null;
  image: HTMLImageElement | null;
  color: string;
  x: number;
  y: number;
  hit: number;
  depth: number;
}

interface Link {
  a: LiveNode;
  b: LiveNode;
  seed: number;
}

const TAU = Math.PI * 2;
const CYAN = '0, 217, 245';
const PANEL = '#10151B';

/** [radius (unit), tilt (deg), angular speed (rad/s)] */
const ORBITS: [number, number, number][] = [
  [0.3, -6, 0.07],
  [0.48, -10, -0.05],
  [0.67, -4, 0.038],
  [0.87, -8, -0.03],
  [1.08, -3, 0.022],
];

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function readableColor(hex: string | undefined): string {
  if (!hex) return '#F4F6F8';
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  return lum < 0.32 ? '#E6EDF3' : hex;
}

export interface UniverseController {
  setRunning: (running: boolean) => void;
  destroy: () => void;
}

export function createUniverse(
  canvas: HTMLCanvasElement,
  specs: NodeSpec[],
  opts: { reduced: boolean },
  handlers: UniverseHandlers,
): UniverseController | null {
  const ctx = canvas.getContext('2d');
  const host = canvas.parentElement;
  if (!ctx || !host) return null;

  const rand = mulberry32(42);
  let compact = false;
  let w = 0;
  let h = 0;
  let cx = 0;
  let cy = 0;
  let unit = 0;
  let ratio = 0.4;
  let running = false;
  let raf = 0;
  let last = 0;
  let startTime = 0;
  let elapsed = 0;
  let hovered: LiveNode | null = null;
  const mouse = { x: 0, y: 0, active: false, px: 0, py: 0, sx: 0, sy: 0 };

  // ── Build nodes ────────────────────────────────────────────
  const shuffled = specs
    .map((spec) => ({ spec, k: rand() }))
    .sort((p, q) => p.k - q.k)
    .map((p) => p.spec);
  const perOrbit: number[] = ORBITS.map(() => 0);
  shuffled.forEach((_, i) => (perOrbit[i % ORBITS.length] += 1));
  const seen: number[] = ORBITS.map(() => 0);

  const nodes: LiveNode[] = shuffled.map((spec, index) => {
    const orbit = index % ORBITS.length;
    const slot = seen[orbit]++;
    let image: HTMLImageElement | null = null;
    if (spec.kind === 'dev' && spec.avatarUrl) {
      image = new Image();
      image.decoding = 'async';
      image.src = `${spec.avatarUrl}${spec.avatarUrl.includes('?') ? '&' : '?'}s=96`;
    }
    const dotCount = spec.kind === 'discipline' ? 3 : 6;
    return {
      spec,
      index,
      orbit,
      angle: (slot / perOrbit[orbit]) * TAU + orbit * 0.9,
      slow: 1,
      hover: 0,
      dots: Array.from({ length: dotCount }, () => ({
        a: rand() * TAU,
        r: 16 + rand() * 30,
        speed: (rand() - 0.5) * 0.9,
        size: 0.8 + rand() * 1.8,
        phase: rand() * TAU,
      })),
      icon: spec.iconPath ? new Path2D(spec.iconPath) : null,
      image,
      color: readableColor(spec.color),
      x: 0,
      y: 0,
      hit: 0,
      depth: 0,
    };
  });

  const byId = new Map(nodes.map((n) => [n.spec.id, n]));
  const links: Link[] = [];
  for (const n of nodes) {
    for (const target of n.spec.linksTo ?? []) {
      const b = byId.get(target);
      if (b) links.push({ a: n, b, seed: rand() });
    }
  }

  // ── Layout ─────────────────────────────────────────────────
  const layout = () => {
    const rect = host.getBoundingClientRect();
    w = rect.width;
    h = rect.height;
    const dpr = Math.min(window.devicePixelRatio || 1, w < 768 ? 1.5 : 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    compact = w < 768;
    if (w >= 1024) {
      cx = w * 0.72;
      cy = h * 0.5;
      unit = Math.min(w * 0.42, h * 1.05);
      ratio = 0.4;
    } else if (w >= 768) {
      cx = w * 0.5;
      cy = h - 250;
      unit = w * 0.5;
      ratio = 0.42;
    } else {
      cx = w * 0.5;
      cy = h - 200;
      unit = w * 0.6;
      ratio = 0.55;
    }
    handlers.onLayout(cx, cy, unit);
  };

  // ── Drawing ────────────────────────────────────────────────
  const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

  const place = (n: LiveNode, ox: number, oy: number) => {
    const [r, tiltDeg] = ORBITS[n.orbit];
    const rx = r * unit;
    const ry = rx * ratio;
    const tilt = (tiltDeg * Math.PI) / 180;
    const ex = rx * Math.cos(n.angle);
    const ey = ry * Math.sin(n.angle);
    const depth = Math.sin(n.angle); // 1 = nearest the viewer
    const par = 6 + n.orbit * 5 + (depth + 1) * 4;
    n.x = cx + ex * Math.cos(tilt) - ey * Math.sin(tilt) + ox * par;
    n.y = cy + ex * Math.sin(tilt) + ey * Math.cos(tilt) + oy * par;
    n.depth = depth;
  };

  const baseRadius = () => (compact ? 15 : 19);

  const drawNode = (n: LiveNode, appear: number) => {
    const entrance = ease(appear * 1.7 - (n.index / nodes.length) * 0.7);
    if (entrance <= 0) return;
    const spec = n.spec;
    const depthScale = 0.88 + 0.12 * ((n.depth + 1) / 2);
    const s = depthScale * (1 + n.hover * 0.18) * (0.6 + 0.4 * entrance);
    const R = baseRadius() * s;
    const alpha = entrance * (0.62 + 0.38 * ((n.depth + 1) / 2));

    ctx.save();
    ctx.globalAlpha = alpha;

    // particle cluster
    for (const d of n.dots) {
      const a = d.a + elapsed * d.speed;
      const rr = d.r * s * (1 + 0.1 * Math.sin(elapsed * 0.8 + d.phase));
      const px = n.x + Math.cos(a) * rr;
      const py = n.y + Math.sin(a) * rr * 0.85;
      ctx.strokeStyle = `rgba(${CYAN}, ${0.1 + n.hover * 0.2})`;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(n.x, n.y);
      ctx.lineTo(px, py);
      ctx.stroke();
      const pulse = 0.35 + 0.35 * Math.sin(elapsed * 1.4 + d.phase);
      ctx.fillStyle = `rgba(190, 215, 225, ${pulse})`;
      ctx.beginPath();
      ctx.arc(px, py, d.size, 0, TAU);
      ctx.fill();
    }

    // glow
    const glow = ctx.createRadialGradient(n.x, n.y, R * 0.4, n.x, n.y, R * (2.6 + n.hover));
    glow.addColorStop(0, `rgba(${CYAN}, ${0.16 + n.hover * 0.18})`);
    glow.addColorStop(1, `rgba(${CYAN}, 0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(n.x, n.y, R * (2.6 + n.hover), 0, TAU);
    ctx.fill();

    if (spec.kind === 'discipline') {
      ctx.font = `600 ${compact ? 10 : 11.5}px "JetBrains Mono", monospace`;
      const tw = ctx.measureText(spec.label).width;
      const pw = tw + 22 * s;
      const ph = 24 * s;
      ctx.fillStyle = PANEL;
      ctx.strokeStyle = `rgba(${CYAN}, ${0.35 + n.hover * 0.5})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(n.x - pw / 2, n.y - ph / 2, pw, ph, ph / 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = `rgb(${CYAN})`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(spec.label, n.x, n.y + 0.5);
      n.hit = pw / 2 + 4;
    } else {
      const r = spec.kind === 'dev' ? R * 1.15 : R;
      ctx.fillStyle = PANEL;
      ctx.strokeStyle = spec.kind === 'dev' ? `rgba(${CYAN}, ${0.55 + n.hover * 0.45})` : `rgba(255, 255, 255, ${0.1 + n.hover * 0.25})`;
      ctx.lineWidth = spec.kind === 'dev' ? 1.5 : 1;
      ctx.beginPath();
      ctx.arc(n.x, n.y, r, 0, TAU);
      ctx.fill();
      ctx.stroke();

      if (spec.kind === 'tech' && n.icon) {
        const k = (r * 1.05) / 12;
        ctx.save();
        ctx.translate(n.x - 12 * k, n.y - 12 * k);
        ctx.scale(k, k);
        ctx.fillStyle = n.color;
        ctx.fill(n.icon);
        ctx.restore();
      } else if (spec.kind === 'dev') {
        const img = n.image;
        ctx.save();
        ctx.beginPath();
        ctx.arc(n.x, n.y, r - 1.5, 0, TAU);
        ctx.clip();
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, n.x - r, n.y - r, r * 2, r * 2);
        } else {
          ctx.fillStyle = '#10151B';
          ctx.fillRect(n.x - r, n.y - r, r * 2, r * 2);
          ctx.fillStyle = `rgb(${CYAN})`;
          ctx.font = `700 ${r}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(spec.label[0]?.toUpperCase() ?? '?', n.x, n.y + 1);
        }
        ctx.restore();
      }
      n.hit = r + 5;
    }
    ctx.restore();
  };

  const draw = (appear: number, dt: number) => {
    ctx.clearRect(0, 0, w, h);

    // parallax easing
    const targetX = mouse.active ? (mouse.px / w - 0.5) * 2 : 0;
    const targetY = mouse.active ? (mouse.py / h - 0.5) * 2 : 0;
    mouse.sx += (targetX - mouse.sx) * Math.min(1, dt * 3);
    mouse.sy += (targetY - mouse.sy) * Math.min(1, dt * 3);
    const ox = opts.reduced ? 0 : -mouse.sx;
    const oy = opts.reduced ? 0 : -mouse.sy;

    // orbit rings
    const ringsShown = compact ? ORBITS.length - 1 : ORBITS.length;
    for (let i = 0; i < ringsShown; i++) {
      const [r, tiltDeg] = ORBITS[i];
      const rx = r * unit;
      ctx.strokeStyle = `rgba(139, 152, 169, ${0.17 * ease(appear * 2 - i * 0.15)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx + ox * (4 + i * 3), cy + oy * (4 + i * 3), rx, rx * ratio, (tiltDeg * Math.PI) / 180, 0, TAU);
      ctx.stroke();
    }

    // advance + place
    for (const n of nodes) {
      const target = n === hovered ? 1 : 0;
      n.hover += (target - n.hover) * Math.min(1, dt * 8);
      n.slow += ((n === hovered ? 0.05 : 1) - n.slow) * Math.min(1, dt * 5);
      n.angle += ORBITS[n.orbit][2] * dt * n.slow;
      place(n, ox, oy);
    }

    // connecting lines + travelling pulses
    const lineAlpha = ease(appear * 1.5 - 0.3);
    for (const l of links) {
      const hot = hovered && (hovered === l.a || hovered === l.b);
      ctx.strokeStyle = `rgba(${CYAN}, ${(hot ? 0.45 : 0.07) * lineAlpha})`;
      ctx.lineWidth = hot ? 1 : 0.7;
      ctx.beginPath();
      ctx.moveTo(l.a.x, l.a.y);
      ctx.lineTo(l.b.x, l.b.y);
      ctx.stroke();

      const t = (elapsed * 0.12 + l.seed) % 1;
      if (t < 0.7 || hot) {
        const u = hot ? (elapsed * 0.5 + l.seed) % 1 : t / 0.7;
        const px = l.a.x + (l.b.x - l.a.x) * u;
        const py = l.a.y + (l.b.y - l.a.y) * u;
        const fade = Math.sin(u * Math.PI);
        const g = ctx.createRadialGradient(px, py, 0, px, py, 9);
        g.addColorStop(0, `rgba(${CYAN}, ${0.9 * fade * lineAlpha})`);
        g.addColorStop(1, `rgba(${CYAN}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, 9, 0, TAU);
        ctx.fill();
      }
    }

    // back-to-front so near nodes overlap far ones
    const ordered = [...nodes].sort((p, q) => p.depth - q.depth);
    for (const n of ordered) drawNode(n, appear);

    if (hovered) handlers.onTooltipMove(hovered.x, hovered.y - hovered.hit - 8);
  };

  // ── Loop ───────────────────────────────────────────────────
  const frame = (now: number) => {
    if (!running) return;
    if (!startTime) startTime = now;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    elapsed += dt;
    draw(Math.min(1, (now - startTime) / 2000), dt);
    raf = requestAnimationFrame(frame);
  };

  const renderStatic = () => draw(1, 0.016);

  const setRunning = (next: boolean) => {
    if (opts.reduced) {
      renderStatic();
      return;
    }
    if (next === running) return;
    running = next;
    if (running) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else {
      cancelAnimationFrame(raf);
    }
  };

  // ── Input ──────────────────────────────────────────────────
  const hitTest = (x: number, y: number): LiveNode | null => {
    let best: LiveNode | null = null;
    for (const n of nodes) {
      if (Math.hypot(n.x - x, n.y - y) <= n.hit && (!best || n.depth > best.depth)) best = n;
    }
    return best;
  };

  const setHovered = (n: LiveNode | null) => {
    if (n === hovered) return;
    hovered = n;
    canvas.style.cursor = n?.spec.href ? 'pointer' : 'default';
    handlers.onHover(n ? { kind: n.spec.kind, label: n.spec.label, detail: n.spec.detail } : null);
    if (opts.reduced) renderStatic();
  };

  const onPointerMove = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    mouse.px = e.clientX - rect.left;
    mouse.py = e.clientY - rect.top;
    mouse.active = mouse.px >= 0 && mouse.py >= 0 && mouse.px <= rect.width && mouse.py <= rect.height;
    if (e.pointerType === 'touch') return;
    setHovered(mouse.active && e.target === canvas ? hitTest(mouse.px, mouse.py) : null);
  };
  const onLeave = () => {
    mouse.active = false;
    setHovered(null);
  };
  const onClick = (e: MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    const n = hitTest(e.clientX - rect.left, e.clientY - rect.top);
    if (n?.spec.href) handlers.onSelect(n.spec.href);
  };

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('click', onClick);

  const ro = new ResizeObserver(() => {
    layout();
    if (!running) renderStatic();
  });
  ro.observe(host);
  layout();

  // Re-render the static frame once avatars arrive.
  if (opts.reduced) {
    nodes.forEach((n) => n.image?.addEventListener('load', renderStatic));
    renderStatic();
  }

  return {
    setRunning,
    destroy: () => {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('click', onClick);
    },
  };
}

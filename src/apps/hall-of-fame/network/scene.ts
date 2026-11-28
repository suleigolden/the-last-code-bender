import type { NetGraph, NetNode } from './model';

const LIME = '198, 255, 0';
const CYAN = '0, 217, 245';
const TWEEN_MS = 520;
const LEAVE_MS = 320;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2.2;
const CULL_MARGIN = 240;

interface Live {
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  /** 0..1 fade/scale-in progress. */
  appear: number;
  /** Current dimming (1 = full). */
  dim: number;
  flash: number;
  node: NetNode;
  leaving: number; // -1 when alive, else ms elapsed
}

interface Signal {
  /** Node the signal is currently travelling towards. */
  to: string;
  from: string;
  t: number;
  speed: number;
  trail: [number, number][];
  /** Remaining path for scripted (celebration) signals. */
  script?: string[];
  strong?: boolean;
}

interface Camera {
  x: number;
  y: number;
  k: number;
}

export interface SceneHandlers {
  onVisible: (nodes: NetNode[]) => void;
  onZoom?: (k: number) => void;
}

export interface SceneOptions {
  reduced: boolean;
  maxSignals: number;
}

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function bezier(x1: number, y1: number, x2: number, y2: number, t: number): [number, number] {
  const mx = x1 + (x2 - x1) * 0.5;
  const u = 1 - t;
  const x = u * u * u * x1 + 3 * u * u * t * mx + 3 * u * t * t * mx + t * t * t * x2;
  const y = u * u * u * y1 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y2;
  return [x, y];
}

export class NetworkScene {
  private ctx: CanvasRenderingContext2D;
  private live = new Map<string, Live>();
  private els = new Map<string, HTMLElement>();
  private graph: NetGraph | null = null;
  private cam: Camera = { x: 0, y: 0, k: 1 };
  private camFrom: Camera | null = null;
  private camTo: Camera | null = null;
  private camT = 0;
  private w = 1;
  private h = 1;
  private dpr = 1;
  private tweenT = 1;
  private raf = 0;
  private running = false;
  private needsDraw = true;
  private last = 0;
  private elapsed = 0;
  private signals: Signal[] = [];
  private nextSpawn = 0;
  private highlight: Set<string> | null = null;
  private temp: { ids: Set<string>; until: number } | null = null;
  private focusDiscipline: string | null = null;
  private visibleSig = '';
  private ro: ResizeObserver;
  private destroyed = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private layer: HTMLElement,
    private host: HTMLElement,
    private handlers: SceneHandlers,
    private opts: SceneOptions,
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
  }

  // ── Public API ────────────────────────────────────────────
  setGraph(graph: NetGraph, opts: { instant?: boolean } = {}) {
    const prev = this.graph;
    this.graph = graph;
    const instant = opts.instant || this.opts.reduced;

    for (const n of graph.nodes) {
      const existing = this.live.get(n.id);
      if (existing) {
        existing.fromX = existing.x;
        existing.fromY = existing.y;
        existing.node = n;
        existing.leaving = -1;
        if (instant) {
          existing.x = n.x;
          existing.y = n.y;
        }
      } else {
        const parent = n.parent ? this.live.get(n.parent) : undefined;
        const sx = parent && !instant ? parent.x + parent.node.w : n.x;
        const sy = parent && !instant ? parent.y : n.y;
        this.live.set(n.id, {
          x: sx,
          y: sy,
          fromX: sx,
          fromY: sy,
          appear: instant || !prev ? 1 : 0,
          dim: 1,
          flash: 0,
          node: n,
          leaving: -1,
        });
      }
    }
    // Nodes no longer in the graph slide back into their parent and fade out.
    for (const [id, l] of this.live) {
      if (!graph.byId.has(id) && l.leaving < 0) {
        if (instant) {
          this.live.delete(id);
          this.els.delete(id);
        } else {
          l.leaving = 0;
          l.fromX = l.x;
          l.fromY = l.y;
        }
      }
    }
    this.signals = this.signals.filter((s) => graph.byId.has(s.to) && graph.byId.has(s.from));
    this.tweenT = instant ? 1 : 0;
    this.applyFocus(true);
    this.requestDraw();
  }

  registerEl(id: string, el: HTMLElement | null) {
    if (!el) {
      this.els.delete(id);
      return;
    }
    this.els.set(id, el);
    const l = this.live.get(id);
    if (l) this.place(l, el);
  }

  getEl(id: string) {
    return this.els.get(id) ?? null;
  }

  setHighlight(ids: string[] | null) {
    this.highlight = ids && ids.length ? new Set(ids) : null;
    this.requestDraw();
  }

  /** Dims every branch except the given profession. */
  setFocus(discipline: string | null) {
    this.focusDiscipline = discipline;
    this.applyFocus(false);
    this.requestDraw();
  }

  setRunning(next: boolean) {
    if (this.opts.reduced) {
      this.requestDraw();
      return;
    }
    if (next === this.running) return;
    this.running = next;
    if (next) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    } else {
      cancelAnimationFrame(this.raf);
    }
  }

  /** Runs a bright signal root → … → target and lights the path up. */
  celebrate(path: string[]) {
    if (path.length < 2 || !this.graph) return;
    if (this.opts.reduced) {
      this.finishCelebration(path[path.length - 1]);
      return;
    }
    this.temp = { ids: new Set(path), until: this.elapsed + 2.6 };
    this.signals.push({
      from: path[0],
      to: path[1],
      t: 0,
      speed: 0.9,
      trail: [],
      script: path.slice(2),
      strong: true,
    });
    this.requestDraw();
  }

  zoomBy(factor: number) {
    this.animateCamera(this.zoomAbout(this.camTo ?? this.cam, factor, this.w / 2, this.h / 2));
  }

  zoomAt(factor: number, sx: number, sy: number) {
    this.setCamera(this.zoomAbout(this.cam, factor, sx, sy));
  }

  panBy(dx: number, dy: number) {
    this.setCamera({ ...this.cam, x: this.cam.x + dx, y: this.cam.y + dy });
  }

  /** Fits the entire graph, or just the given ids, inside the viewport. */
  fit(ids?: string[]) {
    if (!this.graph) return;
    const nodes = ids ? ids.map((id) => this.graph!.byId.get(id)).filter((n): n is NetNode => !!n) : this.graph.nodes;
    if (!nodes.length) return;
    const b = nodes.reduce(
      (a, n) => ({
        minX: Math.min(a.minX, n.x),
        minY: Math.min(a.minY, n.y - n.h / 2),
        maxX: Math.max(a.maxX, n.x + n.w),
        maxY: Math.max(a.maxY, n.y + n.h / 2),
      }),
      { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
    );
    const pad = 48;
    const k = clamp(Math.min((this.w - pad * 2) / (b.maxX - b.minX), (this.h - pad * 2) / (b.maxY - b.minY)), MIN_ZOOM, 1);
    this.animateCamera({
      k,
      x: (this.w - (b.maxX - b.minX) * k) / 2 - b.minX * k,
      y: (this.h - (b.maxY - b.minY) * k) / 2 - b.minY * k,
    });
  }

  /** Centres a node (optionally keeping the current zoom). */
  focusOn(id: string, opts: { keepZoom?: boolean; atX?: number } = {}) {
    const n = this.graph?.byId.get(id);
    if (!n) return;
    const k = opts.keepZoom ? this.cam.k : clamp(Math.max(this.cam.k, 0.9), MIN_ZOOM, 1.2);
    const targetX = opts.atX ?? this.w / 2;
    this.animateCamera({ k, x: targetX - (n.x + n.w / 2) * k, y: this.h / 2 - n.y * k });
  }

  get zoom() {
    return this.cam.k;
  }

  destroy() {
    this.destroyed = true;
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
  }

  // ── Camera ────────────────────────────────────────────────
  private zoomAbout(c: Camera, factor: number, sx: number, sy: number): Camera {
    const k = clamp(c.k * factor, MIN_ZOOM, MAX_ZOOM);
    const f = k / c.k;
    return { k, x: sx - (sx - c.x) * f, y: sy - (sy - c.y) * f };
  }

  private setCamera(c: Camera) {
    this.cam = c;
    this.camTo = null;
    this.handlers.onZoom?.(c.k);
    this.requestDraw();
  }

  private animateCamera(to: Camera) {
    if (this.opts.reduced) {
      this.setCamera(to);
      return;
    }
    this.camFrom = { ...this.cam };
    this.camTo = to;
    this.camT = 0;
    this.requestDraw();
  }

  // ── Layout / DOM ──────────────────────────────────────────
  private resize() {
    const r = this.host.getBoundingClientRect();
    this.w = Math.max(1, r.width);
    this.h = Math.max(1, r.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, this.w < 768 ? 1.5 : 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.requestDraw();
  }

  private applyFocus(immediate: boolean) {
    for (const l of this.live.values()) {
      const target = this.focusDiscipline && l.node.discipline && l.node.discipline !== this.focusDiscipline ? 0.42 : 1;
      this.targetDim.set(l, target);
      if (immediate) l.dim = target;
    }
  }
  private targetDim = new WeakMap<Live, number>();

  private place(l: Live, el: HTMLElement) {
    el.style.transform = `translate(${l.x}px, ${l.y - l.node.h / 2}px)`;
    el.style.opacity = String(ease(l.appear) * l.dim * (l.leaving >= 0 ? Math.max(0, 1 - l.leaving / LEAVE_MS) : 1));
  }

  private finishCelebration(id: string) {
    const el = this.els.get(id);
    if (!el) return;
    el.classList.remove('hof-celebrate');
    void el.offsetWidth;
    el.classList.add('hof-celebrate');
    window.setTimeout(() => el.classList.remove('hof-celebrate'), 2800);
  }

  // ── Loop ──────────────────────────────────────────────────
  requestDraw() {
    this.needsDraw = true;
    if (!this.running && !this.destroyed && !this.drawScheduled) {
      this.drawScheduled = true;
      requestAnimationFrame((t) => {
        this.drawScheduled = false;
        if (!this.running) this.step(t, true);
      });
    }
  }
  private drawScheduled = false;

  private frame = (now: number) => {
    if (!this.running) return;
    this.step(now, false);
    this.raf = requestAnimationFrame(this.frame);
  };

  private step(now: number, once: boolean) {
    if (!this.graph || this.destroyed) return;
    const dt = once ? 0.016 : Math.min(0.05, (now - this.last) / 1000 || 0.016);
    this.last = now;
    const animate = !this.opts.reduced;
    if (!once) this.elapsed += dt;

    // camera tween
    if (this.camFrom && this.camTo) {
      this.camT += dt * 1000;
      const e = ease(this.camT / 600);
      this.cam = {
        x: this.camFrom.x + (this.camTo.x - this.camFrom.x) * e,
        y: this.camFrom.y + (this.camTo.y - this.camFrom.y) * e,
        k: this.camFrom.k + (this.camTo.k - this.camFrom.k) * e,
      };
      this.handlers.onZoom?.(this.cam.k);
      if (this.camT >= 600) {
        this.camFrom = this.camTo = null;
      } else {
        this.needsDraw = true;
      }
    }

    // layout tween
    let moving = false;
    if (this.tweenT < 1) {
      this.tweenT = Math.min(1, this.tweenT + (dt * 1000) / TWEEN_MS);
      moving = true;
    }
    const e = ease(this.tweenT);
    for (const [id, l] of this.live) {
      const parent = l.leaving >= 0 && l.node.parent ? this.live.get(l.node.parent) : undefined;
      if (l.leaving >= 0) {
        l.leaving += dt * 1000;
        const px = parent ? parent.x + parent.node.w : l.x;
        const py = parent ? parent.y : l.y;
        l.x = l.fromX + (px - l.fromX) * Math.min(1, l.leaving / LEAVE_MS);
        l.y = l.fromY + (py - l.fromY) * Math.min(1, l.leaving / LEAVE_MS);
        moving = true;
        if (l.leaving >= LEAVE_MS) {
          this.live.delete(id);
          this.els.delete(id);
          this.visibleSig = '';
        }
      } else if (moving || l.x !== l.node.x || l.y !== l.node.y) {
        l.x = l.fromX + (l.node.x - l.fromX) * e;
        l.y = l.fromY + (l.node.y - l.fromY) * e;
      }
      if (l.appear < 1) {
        l.appear = Math.min(1, l.appear + dt * 3);
        moving = true;
      }
      const td = this.targetDim.get(l) ?? 1;
      if (Math.abs(l.dim - td) > 0.005) {
        l.dim += (td - l.dim) * Math.min(1, dt * 8);
        moving = true;
      }
      if (l.flash > 0.01) {
        l.flash *= Math.pow(0.02, dt);
        const el = this.els.get(id);
        if (el) el.style.setProperty('--flash', l.flash.toFixed(3));
        moving = true;
      } else if (l.flash > 0) {
        l.flash = 0;
        this.els.get(id)?.style.setProperty('--flash', '0');
      }
    }

    if (animate && !once) this.updateSignals(dt);
    if (this.temp && this.elapsed > this.temp.until) this.temp = null;

    if (moving || this.needsDraw || (animate && this.signals.length)) {
      for (const [id, l] of this.live) {
        const el = this.els.get(id);
        if (el) this.place(l, el);
      }
      this.updateVisible();
    }
    this.draw();
    this.needsDraw = false;
  }

  private updateVisible() {
    const { x, y, k } = this.cam;
    const x0 = -x / k - CULL_MARGIN;
    const y0 = -y / k - CULL_MARGIN;
    const x1 = (this.w - x) / k + CULL_MARGIN;
    const y1 = (this.h - y) / k + CULL_MARGIN;
    const vis: NetNode[] = [];
    for (const l of this.live.values()) {
      const n = l.node;
      if (l.x + n.w >= x0 && l.x <= x1 && l.y + n.h / 2 >= y0 && l.y - n.h / 2 <= y1) vis.push(n);
    }
    const sig = vis.map((n) => `${n.id}:${n.kind}:${n.label}`).join('|');
    if (sig !== this.visibleSig) {
      this.visibleSig = sig;
      this.handlers.onVisible(vis);
    }
    this.layer.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
  }

  // ── Signals ───────────────────────────────────────────────
  private updateSignals(dt: number) {
    const graph = this.graph!;
    this.nextSpawn -= dt;
    const free = this.signals.filter((s) => !s.strong).length < this.opts.maxSignals;
    if (this.nextSpawn <= 0 && free) {
      this.nextSpawn = 0.5 + Math.random() * 1.3;
      const profs = graph.children.get('root') ?? [];
      if (profs.length) {
        this.signals.push({
          from: 'root',
          to: profs[Math.floor(Math.random() * profs.length)],
          t: 0,
          speed: 0.28 + Math.random() * 0.28,
          trail: [],
        });
      }
    }

    for (const s of this.signals) {
      s.t += dt * s.speed;
      const a = this.live.get(s.from);
      const b = this.live.get(s.to);
      if (!a || !b) {
        s.t = 2;
        continue;
      }
      const [px, py] = bezier(a.x + a.node.w, a.y, b.x, b.y, Math.min(1, s.t));
      s.trail.push([px, py]);
      if (s.trail.length > 16) s.trail.shift();

      if (s.t >= 1) {
        b.flash = Math.min(1, b.flash + (s.strong ? 1 : 0.7));
        const next = s.script ? s.script.shift() : this.pickNext(s.to);
        if (next && graph.byId.has(next)) {
          s.from = s.to;
          s.to = next;
          s.t = 0;
          s.speed = s.strong ? 0.9 : 0.28 + Math.random() * 0.28;
          s.trail = [];
        } else {
          if (s.strong) this.finishCelebration(s.to);
          s.t = 2;
        }
      }
    }
    this.signals = this.signals.filter((s) => s.t < 2);
  }

  private pickNext(id: string): string | null {
    const kids = this.graph!.children.get(id);
    if (!kids?.length) return null;
    // Signals usually continue down the tree but sometimes stop, so activity stays sparse.
    if (Math.random() > 0.72) return null;
    const claimed = kids.filter((k) => this.graph!.byId.get(k)?.kind !== 'unclaimed' && this.graph!.byId.get(k)?.kind !== 'more');
    const pool = claimed.length && Math.random() > 0.2 ? claimed : kids;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // ── Drawing ───────────────────────────────────────────────
  private draw() {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    if (!this.graph) return;
    const { x, y, k } = this.cam;
    ctx.setTransform(this.dpr * k, 0, 0, this.dpr * k, this.dpr * x, this.dpr * y);

    const x0 = -x / k - CULL_MARGIN;
    const y0 = -y / k - CULL_MARGIN;
    const x1 = (this.w - x) / k + CULL_MARGIN;
    const y1 = (this.h - y) / k + CULL_MARGIN;
    const hi = this.highlight;
    const tmp = this.temp?.ids ?? null;
    const lw = 1 / Math.max(k, 0.6);

    const edges: { a: Live; b: Live; kind: 'normal' | 'muted' | 'hot' | 'temp' }[] = [];
    for (const b of this.live.values()) {
      const pid = b.node.parent;
      const a = pid ? this.live.get(pid) : undefined;
      if (!a) continue;
      const ex1 = a.x + a.node.w;
      const lo = Math.min(ex1, b.x);
      const hiX = Math.max(ex1, b.x);
      const ymin = Math.min(a.y, b.y);
      const ymax = Math.max(a.y, b.y);
      if (hiX < x0 || lo > x1 || ymax < y0 || ymin > y1) continue;
      const hot = hi && hi.has(a.node.id) && hi.has(b.node.id);
      const warm = tmp && tmp.has(a.node.id) && tmp.has(b.node.id);
      const muted = b.node.kind === 'unclaimed' || b.node.kind === 'more';
      edges.push({ a, b, kind: warm ? 'temp' : hot ? 'hot' : muted ? 'muted' : 'normal' });
    }

    const stroke = (list: typeof edges, style: string, width: number, blur = 0, glow = '') => {
      if (!list.length) return;
      ctx.save();
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      if (blur) {
        ctx.shadowBlur = blur;
        ctx.shadowColor = glow;
      }
      for (const { a, b } of list) {
        const alpha = Math.min(a.dim, b.dim) * Math.min(1, b.appear) * (b.leaving >= 0 ? Math.max(0, 1 - b.leaving / LEAVE_MS) : 1);
        ctx.globalAlpha = alpha;
        this.path(a.x + a.node.w, a.y, b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    };
    stroke(edges.filter((e) => e.kind === 'normal'), 'rgba(139, 152, 169, 0.28)', lw);
    stroke(edges.filter((e) => e.kind === 'muted'), 'rgba(139, 152, 169, 0.13)', lw);
    stroke(edges.filter((e) => e.kind === 'hot'), `rgba(${CYAN}, 0.9)`, lw * 1.4, 10, `rgba(${CYAN}, 0.6)`);
    stroke(edges.filter((e) => e.kind === 'temp'), `rgba(${LIME}, 0.85)`, lw * 1.6, 12, `rgba(${LIME}, 0.7)`);

    // node arrival glows
    for (const l of this.live.values()) {
      if (l.flash <= 0.02) continue;
      const cx = l.x;
      const cy = l.y;
      const r = 34;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(${LIME}, ${0.55 * l.flash})`);
      g.addColorStop(1, `rgba(${LIME}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // signals
    for (const s of this.signals) {
      const a = this.live.get(s.from);
      const b = this.live.get(s.to);
      if (!a || !b) continue;
      const alpha = Math.min(a.dim, b.dim);
      for (let i = 0; i < s.trail.length; i++) {
        const f = (i + 1) / s.trail.length;
        ctx.fillStyle = `rgba(${LIME}, ${0.28 * f * f * alpha})`;
        ctx.beginPath();
        ctx.arc(s.trail[i][0], s.trail[i][1], (s.strong ? 3.4 : 2.6) * f, 0, Math.PI * 2);
        ctx.fill();
      }
      const [px, py] = bezier(a.x + a.node.w, a.y, b.x, b.y, Math.min(1, s.t));
      const r = s.strong ? 9 : 7;
      const g = ctx.createRadialGradient(px, py, 0, px, py, r * 2.2);
      g.addColorStop(0, `rgba(${LIME}, ${0.55 * alpha})`);
      g.addColorStop(1, `rgba(${LIME}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(${LIME}, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, s.strong ? 4.2 : 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private path(x1: number, y1: number, x2: number, y2: number) {
    const ctx = this.ctx;
    const mx = x1 + (x2 - x1) * 0.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.bezierCurveTo(mx, y1, mx, y2, x2, y2);
  }
}

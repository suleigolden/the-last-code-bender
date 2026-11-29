import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Maximize, Minimize, RotateCcw, ScanSearch, ZoomIn, ZoomOut } from 'lucide-react';
import type { BenderRow } from '@/types/database';
import { buildSkillInstallCommand } from '@/lib/skill-install';
import { cn } from '@/lib/utils';
import { ClaimRankDialog } from '@/components/claim/ClaimRankDialog';
import { NodeActionsContext, type NodeActions } from './actions';
import { NetworkNode } from './nodes';
import { NetworkToolbar } from './NetworkToolbar';
import { ProfilePreview } from './ProfilePreview';
import { useCameraGestures } from './useCameraGestures';
import {
  DEFAULT_FILTERS,
  PAGE_SIZE,
  benderNodeId,
  branchItems,
  buildGraph,
  findRank,
  pathTo,
  professionId,
  type NetFilters,
  type NetNode,
} from './model';
import { NetworkScene } from './scene';

export const CLAIMED_FLAG_KEY = 'hof:justClaimed';

interface NetworkViewProps {
  rows: BenderRow[] | undefined;
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
  founderXp: number;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function NetworkView({ rows, isLoading, error, onRetry, founderXp }: NetworkViewProps) {
  const navigate = useNavigate();
  const frameRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);

  const [scene, setScene] = useState<NetworkScene | null>(null);
  const [visible, setVisible] = useState<NetNode[]>([]);
  const [filters, setFilters] = useState<NetFilters>(DEFAULT_FILTERS);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [pages, setPages] = useState<Record<string, number>>({});
  const [query, setQuery] = useState('');
  const [noMatch, setNoMatch] = useState(false);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [revealing, setRevealing] = useState<ReadonlySet<string>>(new Set());
  const [fullscreen, setFullscreen] = useState(false);
  const [claimDiscipline, setClaimDiscipline] = useState<string | null>(null);
  const [previewPos, setPreviewPos] = useState<React.CSSProperties | null>(null);

  const hoverTimer = useRef<number>();
  const pendingFocus = useRef<string | null>(null);
  const pendingProf = useRef<string | null>(null);
  const pendingCelebrate = useRef<string | null>(null);
  const didFit = useRef(false);
  const prevHandles = useRef<Set<string> | null>(null);
  const revealTimer = useRef<number>();

  const ready = !!rows && !isLoading && !error;
  const coarse = useMemo(() => window.matchMedia('(pointer: coarse)').matches, []);

  const graph = useMemo(
    () => buildGraph({ rows: rows ?? [], filters, expanded, pages, revealing }),
    [rows, filters, expanded, pages, revealing],
  );

  // ── Scene lifecycle ────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    const layer = layerRef.current;
    const host = hostRef.current;
    if (!canvas || !layer || !host) return;
    let s: NetworkScene;
    try {
      s = new NetworkScene(canvas, layer, host, { onVisible: setVisible }, { reduced: reducedMotion(), maxSignals: host.clientWidth < 768 ? 3 : 6 });
    } catch {
      return;
    }
    setScene(s);

    let inView = true;
    const sync = () => s.setRunning(inView && !document.hidden);
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      sync();
    });
    io.observe(host);
    document.addEventListener('visibilitychange', sync);
    sync();

    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      s.destroy();
      setScene(null);
    };
  }, []);

  // Push graph changes into the scene, then run any queued camera / celebration work.
  useEffect(() => {
    if (!scene || !ready) return;
    const first = !didFit.current;
    scene.setGraph(graph, { instant: first });
    if (first) {
      didFit.current = true;
      scene.fit();
    }
    if (pendingFocus.current && graph.byId.has(pendingFocus.current)) {
      scene.focusOn(pendingFocus.current);
      pendingFocus.current = null;
    }
    if (pendingCelebrate.current && graph.byId.has(pendingCelebrate.current)) {
      scene.celebrate(pathTo(graph, pendingCelebrate.current));
      pendingCelebrate.current = null;
    }
  }, [scene, graph, ready]);

  useEffect(() => scene?.setFocus(expanded), [scene, expanded]);

  const highlightId = hoverId ?? focusId;
  useEffect(() => {
    if (!scene) return;
    scene.setHighlight(highlightId ? pathTo(graph, highlightId) : null);
  }, [scene, graph, highlightId]);

  // ── Registration animation ────────────────────────────────
  useEffect(() => {
    if (!rows) return;
    const handles = new Set(rows.map((r) => r.handle.toLowerCase()));
    let flagged: string | null = null;
    try {
      flagged = sessionStorage.getItem(CLAIMED_FLAG_KEY);
    } catch { /* storage unavailable */ }

    let added: string[] = [];
    if (prevHandles.current) {
      added = [...handles].filter((h) => !prevHandles.current!.has(h));
    } else if (flagged && handles.has(flagged.toLowerCase())) {
      added = [flagged.toLowerCase()];
    }
    prevHandles.current = handles;
    if (flagged && handles.has(flagged.toLowerCase())) {
      try { sessionStorage.removeItem(CLAIMED_FLAG_KEY); } catch { /* ignore */ }
    }
    const handle = added[0];
    const row = handle ? rows.find((r) => r.handle.toLowerCase() === handle) : undefined;
    if (!row) return;

    // Show the rank as an open slot first, bring it into view, then flip it to the developer.
    const hidden = new Set([handle]);
    const index = branchItems(row.discipline, rows, DEFAULT_FILTERS, hidden).findIndex((i) => i.name.toLowerCase() === handle);
    const nodeId = benderNodeId(row.discipline, row.handle);
    setFilters(DEFAULT_FILTERS);
    setRevealing(hidden);
    setExpanded(row.discipline);
    setPages((p) => ({ ...p, [row.discipline]: Math.max(p[row.discipline] ?? 1, Math.ceil((index + 1) / PAGE_SIZE)) }));
    pendingFocus.current = nodeId;
    window.clearTimeout(revealTimer.current);
    revealTimer.current = window.setTimeout(() => {
      pendingCelebrate.current = nodeId;
      setRevealing(new Set());
    }, reducedMotion() ? 0 : 1300);
  }, [rows]);

  useEffect(() => () => window.clearTimeout(revealTimer.current), []);

  // ── Search ────────────────────────────────────────────────
  useEffect(() => {
    if (!query.trim()) {
      setNoMatch(false);
      setFocusId(null);
      return;
    }
    const t = window.setTimeout(() => {
      const m = rows ? findRank(rows, query) : null;
      if (!m) {
        setNoMatch(query.trim().length >= 2);
        setFocusId(null);
        return;
      }
      setNoMatch(false);
      const id = benderNodeId(m.discipline, m.name);
      setFilters(DEFAULT_FILTERS);
      setExpanded(m.discipline);
      setPages((p) => ({ ...p, [m.discipline]: Math.max(p[m.discipline] ?? 1, Math.ceil((m.index + 1) / PAGE_SIZE)) }));
      pendingFocus.current = id;
      setFocusId(id);
      // Same graph (already expanded) → no rebuild will follow, so focus now.
      if (scene?.getEl(id)) scene.focusOn(id);
    }, 320);
    return () => window.clearTimeout(t);
  }, [query, rows, scene]);

  // ── Actions ───────────────────────────────────────────────
  const hover = useCallback((id: string | null) => {
    window.clearTimeout(hoverTimer.current);
    if (id) setHoverId(id);
    else hoverTimer.current = window.setTimeout(() => setHoverId(null), 160);
  }, []);

  const toggleProfession = useCallback((d: string) => {
    setFocusId(null);
    setExpanded((cur) => {
      const next = cur === d ? null : d;
      pendingProf.current = next ? professionId(d) : null;
      return next;
    });
  }, []);

  const showMore = useCallback((d: string) => setPages((p) => ({ ...p, [d]: (p[d] ?? 1) + 1 })), []);

  const resetToRoot = useCallback(() => {
    setExpanded(null);
    setFocusId(null);
    setQuery('');
    setPages({});
    window.setTimeout(() => scene?.fit(), 60);
  }, [scene]);

  const copyInstall = useCallback(async (handle: string) => {
    try {
      await navigator.clipboard.writeText(buildSkillInstallCommand(handle));
      toast.success(`Install command for ${handle} copied`, { description: `Paste it in your terminal. It asks before installing and lets you pick skills.` });
    } catch {
      toast.error('Could not copy to the clipboard');
    }
  }, []);

  const actions: NodeActions = useMemo(
    () => ({
      hover,
      toggleProfession,
      showMore,
      resetToRoot,
      claim: (discipline) => {
        if (document.fullscreenElement) void document.exitFullscreen();
        setClaimDiscipline(discipline);
      },
      openProfile: (row) => navigate(`/benders/${row.discipline.toLowerCase()}/${row.handle}`),
      copyInstall,
      expanded,
      founderXp,
      coarse,
    }),
    [hover, toggleProfession, showMore, resetToRoot, navigate, copyInstall, expanded, founderXp, coarse],
  );

  // Expanding should bring the branch into view.
  const firstExpand = useRef(true);
  useEffect(() => {
    if (firstExpand.current) {
      firstExpand.current = false;
      return;
    }
    if (!scene) return;
    const id = pendingProf.current;
    if (id && graph.byId.has(id)) {
      scene.focusOn(id, { keepZoom: true, atX: (hostRef.current?.clientWidth ?? 800) * 0.3 });
      pendingProf.current = null;
    }
  }, [scene, graph]);

  useCameraGestures(hostRef, scene, useCallback(() => setHoverId(null), []));

  useEffect(() => {
    const onFs = () => setFullscreen(document.fullscreenElement === frameRef.current);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void frameRef.current?.requestFullscreen?.();
  };

  // ── Preview ───────────────────────────────────────────────
  const hoveredNode = hoverId ? graph.byId.get(hoverId) : undefined;
  const previewRow = hoveredNode?.kind === 'bender' ? hoveredNode.row : undefined;
  useEffect(() => {
    if (!previewRow || !hoverId || !scene) {
      setPreviewPos(null);
      return;
    }
    const el = scene.getEl(hoverId);
    const host = hostRef.current;
    if (!el || !host) return;
    const r = el.getBoundingClientRect();
    const h = host.getBoundingClientRect();
    const below = r.bottom - h.top + 8;
    const top = below + 250 > h.height ? Math.max(8, r.top - h.top - 258) : below;
    setPreviewPos({ left: Math.min(Math.max(8, r.left - h.left), h.width - 296), top });
  }, [previewRow, hoverId, scene]);

  const frameClass = cn(
    'relative flex flex-col overflow-hidden rounded-xl border border-white/[0.07] bg-lp-bg',
    fullscreen ? 'h-screen rounded-none' : 'h-[min(78vh,780px)] min-h-[520px]',
  );

  return (
    <NodeActionsContext.Provider value={actions}>
    <div ref={frameRef} data-hof-frame className={frameClass}>
      <NetworkToolbar query={query} onQuery={setQuery} noMatch={noMatch} filters={filters} onFilters={setFilters} />

      <div
        ref={hostRef}
        tabIndex={0}
        role="application"
        aria-label="Developer network. Drag to pan, Control plus scroll to zoom, arrow keys to move. The Grid View offers the same ranks as a list."
        className="relative flex-1 cursor-grab touch-none overflow-hidden bg-[radial-gradient(ellipse_at_20%_50%,#10151B_0%,#080C10_70%)] outline-none focus-visible:ring-1 focus-visible:ring-lp-cyan/40"
      >
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
        <div ref={layerRef} className="absolute left-0 top-0 origin-top-left">
          {scene && ready && visible.map((n) => <NetworkNode key={n.id} node={n} scene={scene} />)}
        </div>

        {previewRow && previewPos && (
          <ProfilePreview
            row={previewRow}
            style={previewPos}
            onCopy={copyInstall}
            onEnter={() => hover(hoverId)}
            onLeave={() => hover(null)}
          />
        )}

        {!ready && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-lp-bg/80">
            {error ? (
              <div className="space-y-3 text-center">
                <p className="font-mono text-sm text-red-300">{'// Could not load developers'}</p>
                <p className="max-w-sm text-xs text-lp-muted">{error.message}</p>
                <button type="button" onClick={onRetry} className="rounded-md border border-white/15 px-4 py-2 font-mono text-xs text-lp-text transition hover:border-lp-cyan/50">
                  Retry
                </button>
              </div>
            ) : (
              <div className="w-full max-w-md space-y-3 px-6" aria-busy="true" aria-label="Loading developer network">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-12 animate-pulse rounded-full bg-white/5" style={{ marginLeft: i * 28 }} />
                ))}
              </div>
            )}
          </div>
        )}

        <div className="absolute bottom-3 right-3 z-10 flex flex-col overflow-hidden rounded-lg border border-white/10 bg-lp-panel/90 backdrop-blur">
          {[
            { label: 'Zoom in', icon: ZoomIn, run: () => scene?.zoomBy(1.25) },
            { label: 'Zoom out', icon: ZoomOut, run: () => scene?.zoomBy(0.8) },
            { label: 'Fit to screen', icon: ScanSearch, run: () => scene?.fit() },
            { label: 'Reset view', icon: RotateCcw, run: resetToRoot },
            ...(typeof document !== 'undefined' && document.fullscreenEnabled
              ? [{ label: fullscreen ? 'Exit fullscreen' : 'Fullscreen', icon: fullscreen ? Minimize : Maximize, run: toggleFullscreen }]
              : []),
          ].map(({ label, icon: Icon, run }) => (
            <button
              key={label}
              type="button"
              aria-label={label}
              title={label}
              onClick={run}
              className="flex h-9 w-9 items-center justify-center text-lp-muted transition-colors hover:bg-white/5 hover:text-lp-cyan"
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
        <p className="pointer-events-none absolute right-4 top-3 z-10 hidden font-mono text-[11px] text-lp-muted/70 sm:block">
          Drag to pan · Ctrl + scroll to zoom
        </p>
      </div>
    </div>
      <ClaimRankDialog
        open={claimDiscipline !== null}
        onOpenChange={(o) => !o && setClaimDiscipline(null)}
        initialDiscipline={claimDiscipline ?? undefined}
      />
    </NodeActionsContext.Provider>
  );
}

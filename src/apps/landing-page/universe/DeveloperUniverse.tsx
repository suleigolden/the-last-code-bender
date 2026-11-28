import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { BenderRow } from '@/types/database';
import { CodeBenderMark } from './CodeBenderMark';
import { createUniverse, type NodeSpec, type TooltipInfo } from './engine';
import { COMPACT_TECH, DISCIPLINES, DISCIPLINE_TECH, TECH } from './tech';

interface DeveloperUniverseProps {
  benders: BenderRow[];
}

const MAX_AVATARS = 12;
const MAX_AVATARS_COMPACT = 6;

function buildSpecs(benders: BenderRow[], compact: boolean): NodeSpec[] {
  const tech = TECH.filter((t) => !compact || COMPACT_TECH.has(t.id));
  const techIds = new Set(tech.map((t) => t.id));
  const present = new Set(benders.map((b) => b.discipline));

  const specs: NodeSpec[] = tech.map((t) => ({
    id: `tech:${t.id}`,
    kind: 'tech',
    label: t.label,
    detail: 'Technology',
    iconPath: t.path,
    color: t.hex,
  }));

  for (const d of DISCIPLINES) {
    specs.push({
      id: `disc:${d}`,
      kind: 'discipline',
      label: d,
      detail: 'Discipline',
      linksTo: (DISCIPLINE_TECH[d] ?? []).filter((id) => techIds.has(id)).map((id) => `tech:${id}`),
    });
  }

  const devs = benders
    .filter((b) => b.avatar_url)
    .sort((a, b) => b.xp - a.xp)
    .slice(0, compact ? MAX_AVATARS_COMPACT : MAX_AVATARS);

  for (const b of devs) {
    specs.push({
      id: `dev:${b.handle}`,
      kind: 'dev',
      label: b.github_login || b.handle,
      detail: `${b.discipline} · rank #${b.rank} · ${b.rank_tier}`,
      avatarUrl: b.avatar_url,
      href: `/benders/${b.discipline.toLowerCase()}/${b.handle}`,
      linksTo: present.has(b.discipline) && DISCIPLINES.some((d) => d === b.discipline) ? [`disc:${b.discipline}`] : [],
    });
  }
  return specs;
}

export default function DeveloperUniverse({ benders }: DeveloperUniverseProps) {
  const navigate = useNavigate();
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<TooltipInfo | null>(null);
  const [layout, setLayout] = useState({ cx: 0, cy: 0, unit: 0 });
  const [unsupported, setUnsupported] = useState(false);

  // Rebuild only when the set of developers changes, not on every refetch.
  const benderKey = benders.map((b) => b.id).join(',');
  const stableBenders = useMemo(() => benders, [benderKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = hostRef.current;
    if (!canvas || !host) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const compact = host.clientWidth < 768;
    const controller = createUniverse(
      canvas,
      buildSpecs(stableBenders, compact),
      { reduced },
      {
        onHover: setTooltip,
        onTooltipMove: (x, y) => {
          if (tooltipRef.current) {
            tooltipRef.current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
          }
        },
        onSelect: (href) => navigate(href),
        onLayout: (cx, cy, unit) =>
          setLayout((prev) => (prev.cx === cx && prev.cy === cy && prev.unit === unit ? prev : { cx, cy, unit })),
      },
    );
    if (!controller) {
      setUnsupported(true);
      return;
    }

    let inView = true;
    const sync = () => controller.setRunning(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(host);
    document.addEventListener('visibilitychange', sync);
    sync();

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      controller.destroy();
    };
  }, [stableBenders, navigate]);

  const logoSize = Math.round(Math.min(230, Math.max(120, layout.unit * 0.3)));

  return (
    <div ref={hostRef} className="absolute inset-0 overflow-hidden" aria-hidden={!tooltip}>
      {/* Atmosphere behind the logo */}
      <div
        className="lp-logo-halo pointer-events-none absolute rounded-full"
        style={{
          left: layout.cx,
          top: layout.cy,
          width: layout.unit * 1.7,
          height: layout.unit * 1.7,
          transform: 'translate(-50%, -50%)',
          background:
            'radial-gradient(circle, rgb(0 217 245 / 0.16) 0%, rgb(0 217 245 / 0.05) 35%, transparent 68%)',
        }}
      />

      {!unsupported && <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />}

      {/* Central logo */}
      {layout.unit > 0 && (
        <div
          className="lp-logo-scene lp-fade-up pointer-events-none absolute"
          style={{
            left: layout.cx,
            top: layout.cy,
            marginLeft: -logoSize / 2,
            marginTop: -logoSize / 2,
            ['--lp-delay' as string]: '300ms',
          }}
        >
          <div className="lp-logo-body" style={{ filter: 'drop-shadow(0 0 28px rgb(0 217 245 / 0.28))' }}>
            <CodeBenderMark size={logoSize} />
          </div>
        </div>
      )}

      <div
        ref={tooltipRef}
        role="tooltip"
        className={`pointer-events-none absolute left-0 top-0 z-10 whitespace-nowrap rounded-md border border-lp-cyan/30 bg-lp-panel/95 px-3 py-1.5 shadow-lg transition-opacity duration-150 ${
          tooltip ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {tooltip && (
          <>
            <p className="font-mono text-xs font-semibold text-lp-text">
              {tooltip.kind === 'dev' ? `@${tooltip.label}` : tooltip.label}
            </p>
            {tooltip.detail && <p className="font-mono text-[11px] text-lp-cyan">{tooltip.detail}</p>}
          </>
        )}
      </div>
    </div>
  );
}

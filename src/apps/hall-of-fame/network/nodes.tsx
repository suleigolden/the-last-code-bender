import { memo, useCallback, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Plus, Terminal } from 'lucide-react';
import logo from '@/assets/logo.png';
import { cn } from '@/lib/utils';
import { useNodeActions } from './actions';
import type { NetNode } from './model';
import type { NetworkScene } from './scene';
import { PROFESSION_ICON } from './professions';

const TIER_STYLE: Record<string, string> = {
  Apprentice: 'text-lp-muted',
  Journeyman: 'text-emerald-300',
  Senior: 'text-amber-300',
  Master: 'text-lp-cyan',
  TheLastCodeBender: 'text-amber-300',
};

function Avatar({ url, name, size = 36, dashed = false }: { url?: string | null; name: string; size?: number; dashed?: boolean }) {
  const style = { width: size, height: size };
  if (dashed) {
    return (
      <span style={style} className="flex shrink-0 items-center justify-center rounded-full border border-dashed border-lp-muted/50 font-mono text-sm text-lp-muted/70">
        ?
      </span>
    );
  }
  return url ? (
    <img src={url} alt="" width={size} height={size} loading="lazy" draggable={false} style={style} className="shrink-0 rounded-full border border-lp-cyan/40 object-cover" />
  ) : (
    <span style={style} className="flex shrink-0 items-center justify-center rounded-full border border-lp-cyan/40 bg-lp-bg font-mono text-sm font-semibold text-lp-cyan">
      {name[0]?.toUpperCase()}
    </span>
  );
}

function Shell({ node, scene, children }: { node: NetNode; scene: NetworkScene; children: ReactNode }) {
  const ref = useCallback((el: HTMLDivElement | null) => scene.registerEl(node.id, el), [scene, node.id]);
  return (
    <div ref={ref} data-node-id={node.id} className="hof-node absolute left-0 top-0 will-change-transform" style={{ width: node.w, height: node.h }}>
      {children}
    </div>
  );
}

function RootNode({ node }: { node: NetNode }) {
  const a = useNodeActions();
  return (
    <div className="relative h-full w-full">
      <button
        type="button"
        onClick={a.resetToRoot}
        onPointerEnter={() => a.hover(null)}
        aria-label="TheLastCodeBender — show the complete network"
        className="hof-pill hof-founder relative h-full w-full overflow-hidden rounded-full border border-amber-300/50 bg-lp-panel transition-transform hover:scale-105"
      >
        <img src={logo} alt="" draggable={false} className="absolute left-1/2 top-1/2 h-[140%] w-[140%] max-w-none -translate-x-1/2 -translate-y-[37.5%] object-cover" />
      </button>
      <div className="pointer-events-none absolute left-1/2 top-full mt-3 w-52 -translate-x-1/2 text-center">
        <p className="font-mono text-sm font-semibold text-lp-text">{node.label}</p>
        <p className="font-mono text-[11px] text-amber-300">★ Founder · Master · {a.founderXp.toLocaleString()} XP</p>
      </div>
      <Link
        to="/benders/founder/TheLastCodeBender"
        className="absolute left-1/2 top-full mt-[3.9rem] -translate-x-1/2 whitespace-nowrap font-mono text-[11px] text-lp-muted underline-offset-2 hover:text-lp-cyan hover:underline"
      >
        Founder profile →
      </Link>
    </div>
  );
}

function ProfessionNode({ node }: { node: NetNode }) {
  const a = useNodeActions();
  const Icon = PROFESSION_ICON[node.discipline ?? ''];
  const open = a.expanded === node.discipline;
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={() => node.discipline && a.toggleProfession(node.discipline)}
      onPointerEnter={() => a.hover(node.id)}
      onPointerLeave={() => a.hover(null)}
      className={cn(
        'hof-pill flex h-full w-full items-center gap-3 rounded-full border bg-lp-panel px-3 text-left transition-colors',
        open ? 'border-lp-cyan/60 shadow-[0_0_28px_rgb(0_217_245/0.16)]' : 'border-white/10 hover:border-lp-cyan/40',
      )}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lp-bg text-lp-cyan">{Icon && <Icon className="h-[18px] w-[18px]" />}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium text-lp-text">{node.label}</span>
        <span className="block truncate font-mono text-[11px] text-lp-muted">
          {node.benderCount} {node.benderCount === 1 ? 'bender' : 'benders'} · {node.skillCount} {node.skillCount === 1 ? 'skill' : 'skills'}
        </span>
      </span>
      <ChevronRight className={cn('h-4 w-4 shrink-0 text-lp-muted transition-transform', open && 'rotate-90 text-lp-cyan')} />
    </button>
  );
}

function BenderNode({ node }: { node: NetNode }) {
  const a = useNodeActions();
  const row = node.row;
  if (!row) return null;
  return (
    <button
      type="button"
      onClick={() => (a.coarse ? a.hover(node.id) : a.openProfile(row))}
      onPointerEnter={() => a.hover(node.id)}
      onPointerLeave={() => a.hover(null)}
      onFocus={() => a.hover(node.id)}
      className="hof-pill hof-reveal flex h-full w-full items-center gap-3 rounded-full border border-white/10 bg-lp-panel px-2 pr-4 text-left transition-colors hover:border-lp-cyan/60"
    >
      <Avatar url={row.avatar_url} name={row.handle} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium text-lp-text">{row.handle}</span>
        <span className="block truncate font-mono text-[11px] text-lp-muted">
          @{row.github_login} · <span className={TIER_STYLE[row.rank_tier]}>{row.rank_tier}</span> · {row.xp.toLocaleString()} XP
        </span>
      </span>
      {row.skill_live && <span title="Skill published" className="h-2 w-2 shrink-0 rounded-full bg-[#C6FF00] shadow-[0_0_8px_#C6FF00]" />}
    </button>
  );
}

function UnclaimedNode({ node }: { node: NetNode }) {
  const a = useNodeActions();
  return (
    <button
      type="button"
      onClick={() => node.discipline && a.claim(node.discipline, node.label)}
      onPointerEnter={() => a.hover(node.id)}
      onPointerLeave={() => a.hover(null)}
      onFocus={() => a.hover(node.id)}
      className="hof-pill hof-unclaimed group flex h-full w-full items-center gap-3 rounded-full border border-dashed border-white/15 bg-lp-panel/60 px-2 pr-3 text-left opacity-70 transition hover:border-lp-cyan/60 hover:opacity-100"
    >
      <Avatar name={node.label} dashed />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] text-lp-muted group-hover:text-lp-text">{node.label}</span>
        <span className="block truncate font-mono text-[11px] text-lp-muted/70 group-hover:hidden">Available rank</span>
        <span className="hidden font-mono text-[11px] font-semibold text-lp-cyan group-hover:block group-focus-visible:block">Claim this rank →</span>
      </span>
    </button>
  );
}

function SkillNode({ node }: { node: NetNode }) {
  const a = useNodeActions();
  return (
    <button
      type="button"
      title="Copy the install command for this Claude Code skill"
      onClick={() => node.row && a.copyInstall(node.row.handle)}
      onPointerEnter={() => a.hover(node.id)}
      onPointerLeave={() => a.hover(null)}
      className="hof-pill flex h-full w-full items-center gap-2 rounded-full border border-white/10 bg-lp-panel px-3 text-left transition-colors hover:border-[#C6FF00]/50"
    >
      <Terminal className="h-3.5 w-3.5 shrink-0 text-[#C6FF00]" />
      <span className="truncate font-mono text-[12px] text-lp-text">{node.label}</span>
    </button>
  );
}

function MoreNode({ node }: { node: NetNode }) {
  const a = useNodeActions();
  return (
    <button
      type="button"
      onClick={() => node.discipline && a.showMore(node.discipline)}
      className="hof-pill flex h-full w-full items-center justify-center gap-2 whitespace-nowrap rounded-full border border-dashed border-lp-cyan/40 bg-lp-bg/60 px-4 font-mono text-[12px] text-lp-cyan transition-colors hover:bg-lp-cyan/10"
    >
      <Plus className="h-3.5 w-3.5" />
      {node.label}
      <span className="text-lp-muted">· {node.remaining} left</span>
    </button>
  );
}

export const NetworkNode = memo(function NetworkNode({ node, scene }: { node: NetNode; scene: NetworkScene }) {
  let body: ReactNode = null;
  switch (node.kind) {
    case 'root': body = <RootNode node={node} />; break;
    case 'profession': body = <ProfessionNode node={node} />; break;
    case 'bender': body = <BenderNode node={node} />; break;
    case 'unclaimed': body = <UnclaimedNode node={node} />; break;
    case 'skill': body = <SkillNode node={node} />; break;
    case 'more': body = <MoreNode node={node} />; break;
  }
  return <Shell node={node} scene={scene}>{body}</Shell>;
});

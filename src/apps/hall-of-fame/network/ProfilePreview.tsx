import { Link } from 'react-router-dom';
import { Check, Package, Terminal } from 'lucide-react';
import { useSkillBundle } from '@/hooks/useSkillBundle';
import type { BenderRow } from '@/types/database';

interface ProfilePreviewProps {
  row: BenderRow;
  style: React.CSSProperties;
  onCopy: (handle: string) => void;
  onEnter: () => void;
  onLeave: () => void;
}

export function ProfilePreview({ row, style, onCopy, onEnter, onLeave }: ProfilePreviewProps) {
  const bundle = useSkillBundle(row.handle);
  const bundleCount = bundle.data?.skills.length ?? 0;

  return (
    <div
      role="dialog"
      aria-label={`${row.handle} preview`}
      style={style}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      className="absolute z-30 w-72 rounded-xl border border-lp-cyan/25 bg-lp-panel/95 p-4 shadow-[0_12px_48px_rgb(0_0_0/0.6)] backdrop-blur"
    >
      <div className="flex items-center gap-3">
        {row.avatar_url ? (
          <img src={row.avatar_url} alt="" width={44} height={44} className="h-11 w-11 rounded-full border border-lp-cyan/40 object-cover" />
        ) : (
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-lp-cyan/40 bg-lp-bg font-mono text-lp-cyan">{row.handle[0]}</span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-lp-text">{row.handle}</p>
          <p className="truncate font-mono text-xs text-lp-muted">@{row.github_login}</p>
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 font-mono text-xs">
        <div><dt className="text-lp-muted">Discipline</dt><dd className="text-lp-text">{row.discipline}</dd></div>
        <div><dt className="text-lp-muted">Tier</dt><dd className="text-lp-cyan">{row.rank_tier}</dd></div>
        <div><dt className="text-lp-muted">XP</dt><dd className="text-lp-text">{row.xp.toLocaleString()}</dd></div>
        <div>
          <dt className="text-lp-muted">Skill</dt>
          <dd className={row.skill_live ? 'text-[#C6FF00]' : 'text-lp-muted'}>{row.skill_live ? `v${row.skill_version} live` : 'Not published'}</dd>
        </div>
      </dl>
      {row.open_to_work && (
        <p className="mt-3 flex items-center gap-1.5 font-mono text-xs text-emerald-300">
          <Check className="h-3 w-3" /> Open to work
        </p>
      )}
      {bundleCount > 0 && (
        <p className="mt-3 flex items-center gap-1.5 font-mono text-xs text-lp-muted">
          <Package className="h-3 w-3 text-lp-cyan" /> {bundleCount} more skills in their repos
        </p>
      )}
      <div className="mt-4 flex gap-2">
        <Link
          to={`/benders/${row.discipline.toLowerCase()}/${row.handle}`}
          className="flex-1 rounded-md bg-lp-cyan px-3 py-2 text-center text-xs font-semibold text-lp-bg transition hover:bg-lp-cyan/85"
        >
          View profile
        </Link>
        {row.skill_live && (
          <button
            type="button"
            onClick={() => onCopy(row.handle)}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/10 px-3 py-2 text-xs text-lp-text transition hover:border-[#C6FF00]/50"
          >
            <Terminal className="h-3.5 w-3.5 text-[#C6FF00]" /> Install
          </button>
        )}
      </div>
    </div>
  );
}

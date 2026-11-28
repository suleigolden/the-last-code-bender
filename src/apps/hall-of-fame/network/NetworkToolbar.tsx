import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { HALL_DISCIPLINES } from '@/lib/code-bender-names';
import { DEFAULT_FILTERS, isFiltered, type NetFilters, type StatusFilter } from './model';

interface NetworkToolbarProps {
  query: string;
  onQuery: (q: string) => void;
  noMatch: boolean;
  filters: NetFilters;
  onFilters: (f: NetFilters) => void;
}

const selectClass =
  'h-9 rounded-md border border-white/10 bg-lp-panel px-2.5 font-mono text-xs text-lp-text outline-none transition-colors hover:border-white/25 focus-visible:border-lp-cyan/60';

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'h-9 rounded-md border px-3 font-mono text-xs transition-colors',
        on ? 'border-lp-cyan/60 bg-lp-cyan/10 text-lp-cyan' : 'border-white/10 bg-lp-panel text-lp-muted hover:border-white/25 hover:text-lp-text',
      )}
    >
      {children}
    </button>
  );
}

export function NetworkToolbar({ query, onQuery, noMatch, filters, onFilters }: NetworkToolbarProps) {
  const set = <K extends keyof NetFilters>(key: K, value: NetFilters[K]) => onFilters({ ...filters, [key]: value });

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-white/5 bg-lp-bg/80 p-3">
      <div className="relative min-w-[200px] flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-lp-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Search rank or GitHub username…"
          aria-label="Search by rank name or GitHub username"
          className={cn(
            'h-9 w-full rounded-md border bg-lp-panel pl-9 pr-3 font-mono text-xs text-lp-text outline-none placeholder:text-lp-muted/70 focus-visible:border-lp-cyan/60',
            noMatch ? 'border-red-400/50' : 'border-white/10',
          )}
        />
        {noMatch && <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] text-red-300">no match</span>}
      </div>

      <select aria-label="Filter by profession" className={selectClass} value={filters.discipline} onChange={(e) => set('discipline', e.target.value)}>
        <option value="All">All professions</option>
        {HALL_DISCIPLINES.map((d) => (
          <option key={d} value={d}>{d}</option>
        ))}
      </select>
      <select aria-label="Filter by claim status" className={selectClass} value={filters.status} onChange={(e) => set('status', e.target.value as StatusFilter)}>
        <option value="all">Claimed + available</option>
        <option value="claimed">Claimed</option>
        <option value="available">Available</option>
      </select>
      <select aria-label="Filter by tier" className={selectClass} value={filters.tier} onChange={(e) => set('tier', e.target.value as NetFilters['tier'])}>
        <option value="All">All tiers</option>
        {(['Apprentice', 'Journeyman', 'Senior', 'Master', 'TheLastCodeBender'] as const).map((t) => (
          <option key={t} value={t}>{t}</option>
        ))}
      </select>
      <Toggle on={filters.skillsOnly} onClick={() => set('skillsOnly', !filters.skillsOnly)}>Published skills</Toggle>
      <Toggle on={filters.openToWork} onClick={() => set('openToWork', !filters.openToWork)}>Open to work</Toggle>
      {isFiltered(filters) || filters.discipline !== 'All' ? (
        <button type="button" onClick={() => onFilters(DEFAULT_FILTERS)} className="h-9 px-2 font-mono text-xs text-lp-muted underline-offset-2 hover:text-lp-cyan hover:underline">
          Clear
        </button>
      ) : null}
    </div>
  );
}

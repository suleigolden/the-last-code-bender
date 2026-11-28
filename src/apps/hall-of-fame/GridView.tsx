import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { BenderCard } from '@/components/hall/BenderCard';
import { UnclaimedCard } from '@/components/hall/UnclaimedCard';
import { DisciplineStats } from '@/components/hall/DisciplineStats';
import { FounderCard } from '@/components/hall/FounderCard';
import { rowToBender } from '@/lib/bender-adapter';
import { getUnclaimedRankSlots, HALL_DISCIPLINES } from '@/lib/code-bender-names';
import type { BenderRow } from '@/types/database';
import type { Bender } from '@/types/registry';

const FOUNDER_HANDLE = 'TheLastCodeBender';
const DISCIPLINES = ['All', ...HALL_DISCIPLINES] as const;
const MIN_UNCLAIMED_PER_DISCIPLINE = 50;
const PAGE_SIZE = 40;

type SortBy = 'tier' | 'xp' | 'recent' | 'wins';

type HallGridItem =
  | { kind: 'bender'; bender: Bender }
  | { kind: 'unclaimed'; rankName: string; discipline: string };

const TIER_ORDER: Record<string, number> = {
  TheLastCodeBender: 0,
  Master: 1,
  Senior: 2,
  Journeyman: 3,
  Apprentice: 4,
};

function sortBenders(benders: Bender[], sortBy: SortBy): Bender[] {
  const sorted = [...benders];
  if (sortBy === 'xp') {
    sorted.sort((a, b) => b.xp - a.xp);
  } else if (sortBy === 'recent') {
    sorted.sort((a, b) => new Date(b.last_active).getTime() - new Date(a.last_active).getTime());
  } else if (sortBy === 'wins') {
    sorted.sort((a, b) => b.challenge_wins - a.challenge_wins);
  } else {
    sorted.sort((a, b) => (TIER_ORDER[a.rank] ?? 99) - (TIER_ORDER[b.rank] ?? 99) || b.xp - a.xp);
  }
  return sorted;
}

const matchesSearch = (text: string, query: string) => text.toLowerCase().includes(query);

interface GridViewProps {
  rows: BenderRow[] | undefined;
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
}

/** The traditional card grid, kept as an accessible alternative to the network. */
export function GridView({ rows, isLoading, error, onRetry }: GridViewProps) {
  const [activeTab, setActiveTab] = useState('All');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('tier');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const registry = useMemo(() => (rows ?? []).map(rowToBender), [rows]);
  const claimedHandles = useMemo(() => new Set(registry.map((b) => b.handle.toLowerCase())), [registry]);

  const showFounder = activeTab === 'All' && (!search.trim() || matchesSearch(FOUNDER_HANDLE, search.trim().toLowerCase()));

  const disciplineBenders = useMemo(
    () => (activeTab === 'All' ? registry : registry.filter((b) => b.discipline === activeTab)),
    [registry, activeTab],
  );

  const gridItems = useMemo((): HallGridItem[] => {
    const q = search.trim().toLowerCase();
    const disciplines = activeTab === 'All' ? [...HALL_DISCIPLINES] : [activeTab];
    let claimed = activeTab === 'All' ? registry : registry.filter((b) => b.discipline === activeTab);
    if (q) {
      claimed = claimed.filter((b) => matchesSearch(b.handle, q) || matchesSearch(b.github, q) || matchesSearch(b.discipline, q));
    }
    const items: HallGridItem[] = sortBenders(claimed, sortBy).map((bender) => ({ kind: 'bender', bender }));
    for (const discipline of disciplines) {
      for (const slot of getUnclaimedRankSlots(discipline, claimedHandles, MIN_UNCLAIMED_PER_DISCIPLINE)) {
        if (q && !matchesSearch(slot.rankName, q) && !matchesSearch(slot.discipline, q)) continue;
        items.push({ kind: 'unclaimed', rankName: slot.rankName, discipline: slot.discipline });
      }
    }
    return items;
  }, [registry, activeTab, search, sortBy, claimedHandles]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [activeTab, search, sortBy]);

  const displayedItems = useMemo(() => gridItems.slice(0, visibleCount), [gridItems, visibleCount]);
  const remaining = Math.max(0, gridItems.length - visibleCount);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="min-w-0 flex-1">
            <TabsList className="h-auto flex-wrap gap-1 font-mono">
              {DISCIPLINES.map((d) => (
                <TabsTrigger key={d} value={d} className="text-xs">
                  {d}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortBy)}>
            <SelectTrigger className="w-36 shrink-0 font-mono text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="font-mono text-xs">
              <SelectItem value="tier">Sort: Tier</SelectItem>
              <SelectItem value="xp">Sort: XP</SelectItem>
              <SelectItem value="recent">Sort: Recent</SelectItem>
              <SelectItem value="wins">Sort: Wins</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search ranks or benders..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 font-mono text-sm"
          />
        </div>
      </div>

      {activeTab !== 'All' && !isLoading && <DisciplineStats discipline={activeTab} benders={disciplineBenders} />}

      {error && (
        <div className="flex items-center gap-3 font-mono text-sm text-red-400">
          <span>{`// Error loading benders: ${error.message}`}</span>
          <Button size="sm" variant="outline" onClick={onRetry}>
            Retry
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="grid auto-rows-fr grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 24 }).map((_, i) => (
            <Skeleton key={i} className="h-[152px]" />
          ))}
        </div>
      ) : gridItems.length === 0 ? (
        <p className="font-mono text-sm text-muted-foreground">{'// No ranks match your search.'}</p>
      ) : (
        <div className="space-y-6">
          <div className="grid auto-rows-fr grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {showFounder && (
              <div className="h-full">
                <FounderCard />
              </div>
            )}
            {displayedItems.map((item) =>
              item.kind === 'bender' ? (
                <div key={`bender-${item.bender.handle}`} className="h-full">
                  <BenderCard bender={item.bender} isPublished={item.bender.isPublished} />
                </div>
              ) : (
                <div key={`unclaimed-${item.discipline}-${item.rankName}`} className="h-full">
                  <UnclaimedCard rankName={item.rankName} discipline={item.discipline} />
                </div>
              ),
            )}
          </div>
          {remaining > 0 && (
            <div className="flex justify-center">
              <Button type="button" variant="outline" className="font-mono text-sm" onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}>
                Load more ({Math.min(PAGE_SIZE, remaining)} more{remaining > PAGE_SIZE ? ` · ${remaining} left` : ''})
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

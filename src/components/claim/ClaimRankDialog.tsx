import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { useAllBenders } from '@/hooks/useBenders';
import { saveClaimIntent } from '@/lib/claim-intent';
import { RANKS_PER_SPECIALIZATION, getUnclaimedRankSlots } from '@/lib/code-bender-names';
import { cn } from '@/lib/utils';

/** Disciplines the registration form can actually register. */
const DISCIPLINES = ['Frontend', 'Backend', 'FullStack', 'Security', 'AI', 'DevOps'] as const;
const FIRST_PAGE = 12;
const PAGE = 24;

interface ClaimRankDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pre-select a discipline (for example from a Hall of Fame node). */
  initialDiscipline?: string;
}

export function ClaimRankDialog({ open, onOpenChange, initialDiscipline }: ClaimRankDialogProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: rows, isLoading, error, refetch } = useAllBenders();

  const [discipline, setDiscipline] = useState<string>(initialDiscipline ?? DISCIPLINES[0]);
  const [shown, setShown] = useState(FIRST_PAGE);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    if (open && initialDiscipline) setDiscipline(initialDiscipline);
  }, [open, initialDiscipline]);

  const claimed = useMemo(() => new Set((rows ?? []).map((r) => r.handle.toLowerCase())), [rows]);
  const claimedCount = (d: string) => (rows ?? []).filter((r) => r.discipline === d).length;
  const slots = useMemo(
    () => (rows ? getUnclaimedRankSlots(discipline, claimed, RANKS_PER_SPECIALIZATION) : []),
    [rows, discipline, claimed],
  );

  const choose = (d: string) => {
    setDiscipline(d);
    setShown(FIRST_PAGE);
    setPicked(null);
  };

  const proceed = () => {
    if (!picked) return;
    saveClaimIntent({ discipline, rankName: picked });
    onOpenChange(false);
    navigate(user ? '/dashboard' : '/login', { state: { from: '/dashboard' } });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl gap-5 border-white/10 bg-lp-panel text-lp-text">
        <DialogHeader className="space-y-2 text-left">
          <p className="font-mono text-xs text-lp-cyan">{'// claim-your-rank'}</p>
          <DialogTitle className="text-2xl font-extrabold tracking-tight">Choose your rank</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-lp-muted">
            Pick a discipline, then an open rank. Next you sign in with GitHub and finish your profile. Your rank is
            yours forever.
          </DialogDescription>
        </DialogHeader>

        <div role="tablist" aria-label="Discipline" className="flex flex-wrap gap-2">
          {DISCIPLINES.map((d) => (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={d === discipline}
              onClick={() => choose(d)}
              className={cn(
                'rounded-full border px-3 py-1.5 font-mono text-xs transition',
                d === discipline
                  ? 'border-lp-cyan/60 bg-lp-cyan/10 text-lp-cyan'
                  : 'border-white/10 text-lp-muted hover:border-white/25 hover:text-lp-text',
              )}
            >
              {d}
              {rows && (
                <span className="ml-1.5 text-lp-muted">{RANKS_PER_SPECIALIZATION - claimedCount(d)} open</span>
              )}
            </button>
          ))}
        </div>

        <div className="min-h-[180px]">
          {isLoading ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-11 bg-white/10" />
              ))}
            </div>
          ) : error ? (
            <div className="space-y-3 py-6 text-center">
              <p className="text-sm text-lp-muted">Could not load the available ranks.</p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="rounded-md border border-white/10 px-3 py-1.5 font-mono text-xs hover:border-lp-cyan/40"
              >
                Retry
              </button>
            </div>
          ) : slots.length === 0 ? (
            <p className="py-8 text-center text-sm text-lp-muted">Every {discipline} rank is claimed.</p>
          ) : (
            <>
              <div className="grid max-h-[300px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                {slots.slice(0, shown).map((s) => (
                  <button
                    key={s.rankName}
                    type="button"
                    onClick={() => setPicked(s.rankName)}
                    aria-pressed={picked === s.rankName}
                    className={cn(
                      'flex items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-left font-mono text-xs transition',
                      picked === s.rankName
                        ? 'border-lp-cyan bg-lp-cyan/10 text-lp-text'
                        : 'border-dashed border-white/15 text-lp-muted hover:border-lp-cyan/50 hover:text-lp-text',
                    )}
                  >
                    <span className="truncate">{s.rankName}</span>
                    {picked === s.rankName && <Check className="h-3.5 w-3.5 shrink-0 text-lp-cyan" />}
                  </button>
                ))}
              </div>
              {shown < slots.length && (
                <button
                  type="button"
                  onClick={() => setShown((n) => n + PAGE)}
                  className="mt-3 font-mono text-xs text-lp-cyan hover:underline"
                >
                  Show more ranks
                </button>
              )}
            </>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-white/5 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="min-w-0 truncate font-mono text-xs text-lp-muted">
            {picked ? (
              <>
                Selected: <span className="text-lp-text">{picked}</span>
              </>
            ) : (
              'Select a rank to continue'
            )}
          </p>
          <button
            type="button"
            onClick={proceed}
            disabled={!picked}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-lp-cyan px-5 py-2.5 text-sm font-semibold text-lp-bg transition hover:bg-lp-cyan/85 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {user ? 'Continue' : 'Continue with GitHub'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

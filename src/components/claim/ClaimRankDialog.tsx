import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Loader2, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { useHandleAvailable } from '@/hooks/useBenders';
import { saveClaimIntent } from '@/lib/claim-intent';
import { cn } from '@/lib/utils';
import {
  HANDLE_SUFFIX,
  MAX_NAME_LENGTH,
  composeCodeBenderHandle,
  validateNamePart,
} from '@/apps/dash-board/registration-handle';

/** Disciplines the registration form can actually register. */
const DISCIPLINES = ['Frontend', 'Backend', 'FullStack', 'Security', 'AI', 'DevOps'] as const;

const validDiscipline = (d?: string) => (DISCIPLINES.includes(d as (typeof DISCIPLINES)[number]) ? (d as string) : DISCIPLINES[0]);

interface ClaimRankDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pre-select a discipline (for example from a Hall of Fame node). */
  initialDiscipline?: string;
}

export function ClaimRankDialog({ open, onOpenChange, initialDiscipline }: ClaimRankDialogProps) {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [discipline, setDiscipline] = useState<string>(validDiscipline(initialDiscipline));
  const [name, setName] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    if (open && initialDiscipline) setDiscipline(validDiscipline(initialDiscipline));
  }, [open, initialDiscipline]);

  const fullName = composeCodeBenderHandle(name);
  const problem = name.trim() ? validateNamePart(name) : null;

  useEffect(() => {
    const t = setTimeout(() => setDebounced(!problem && fullName ? fullName : ''), 300);
    return () => clearTimeout(t);
  }, [fullName, problem]);

  // The availability check is case-insensitive on the server, so Golden and golden are the same name.
  const { data: available, isFetching, isError } = useHandleAvailable(debounced);
  const settled = debounced === fullName && !!fullName && !isFetching;
  const status: 'idle' | 'invalid' | 'checking' | 'taken' | 'available' | 'unknown' = !name.trim()
    ? 'idle'
    : problem
      ? 'invalid'
      : !settled
        ? 'checking'
        : isError
          ? 'unknown'
          : available
            ? 'available'
            : 'taken';

  const proceed = () => {
    if (status !== 'available') return;
    saveClaimIntent({ discipline, handle: fullName });
    onOpenChange(false);
    navigate(user ? '/dashboard' : '/login', { state: { from: '/dashboard' } });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl gap-5 border-white/10 bg-lp-panel text-lp-text">
        <DialogHeader className="space-y-2 text-left">
          <p className="font-mono text-xs text-lp-cyan">{'// claim-your-rank'}</p>
          <DialogTitle className="text-2xl font-extrabold tracking-tight">Choose your CodeBender name</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-lp-muted">
            Pick your discipline and type a name. We add {HANDLE_SUFFIX} for you. Every name is unique and yours
            forever.
          </DialogDescription>
        </DialogHeader>

        <div role="tablist" aria-label="Discipline" className="flex flex-wrap gap-2">
          {DISCIPLINES.map((d) => (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={d === discipline}
              onClick={() => setDiscipline(d)}
              className={cn(
                'rounded-full border px-3 py-1.5 font-mono text-xs transition',
                d === discipline
                  ? 'border-lp-cyan/60 bg-lp-cyan/10 text-lp-cyan'
                  : 'border-white/10 text-lp-muted hover:border-white/25 hover:text-lp-text',
              )}
            >
              {d}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <label htmlFor="claim-name" className="font-mono text-xs text-lp-muted">
            Your unique name
          </label>
          <input
            id="claim-name"
            value={name}
            onChange={(e) => setName(e.target.value.replace(/\s+/g, ''))}
            onKeyDown={(e) => e.key === 'Enter' && proceed()}
            placeholder="Type your unique name"
            maxLength={MAX_NAME_LENGTH + HANDLE_SUFFIX.length}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-invalid={status === 'taken' || status === 'invalid'}
            aria-describedby="claim-status"
            className={cn(
              'w-full rounded-md border bg-lp-bg px-3 py-2.5 font-mono text-sm text-lp-text outline-none transition placeholder:text-lp-muted/60 focus:border-lp-cyan/60',
              status === 'taken' || status === 'invalid'
                ? 'border-red-500/70'
                : status === 'available'
                  ? 'border-emerald-400/60'
                  : 'border-white/10',
            )}
          />

          <div className="rounded-md border border-white/10 bg-lp-bg/60 px-3 py-2.5">
            <p className="font-mono text-[11px] uppercase tracking-wide text-lp-muted">Your CodeBender name</p>
            <p className="mt-0.5 break-all font-mono text-lg text-lp-cyan">
              {fullName || <span className="text-lp-muted/60">{`UniqueName${HANDLE_SUFFIX}`}</span>}
            </p>
          </div>

          <p
            id="claim-status"
            role="status"
            aria-live="polite"
            className={cn(
              'flex min-h-5 items-center gap-1.5 font-mono text-xs',
              status === 'available' && 'text-emerald-400',
              (status === 'taken' || status === 'invalid') && 'text-red-400',
              (status === 'checking' || status === 'idle' || status === 'unknown') && 'text-lp-muted',
            )}
          >
            {status === 'checking' && (<><Loader2 className="h-3 w-3 animate-spin" /> Checking…</>)}
            {status === 'available' && (<><Check className="h-3 w-3" /> {fullName} is available</>)}
            {status === 'taken' && (<><X className="h-3 w-3" /> {fullName} is already taken. Try another name.</>)}
            {status === 'invalid' && problem}
            {status === 'unknown' && 'Could not check this name right now. Try again in a moment.'}
          </p>
        </div>

        <div className="flex justify-end border-t border-white/5 pt-4">
          <button
            type="button"
            onClick={proceed}
            disabled={status !== 'available'}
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

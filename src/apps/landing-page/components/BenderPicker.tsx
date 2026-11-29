import { useMemo, useState } from 'react';
import { Check, ChevronsUpDown, Search } from 'lucide-react';
import type { BenderRow } from '@/types/database';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const MAX_RESULTS = 50;

interface BenderPickerProps {
  benders: BenderRow[];
  value: string;
  onChange: (handle: string) => void;
}

/** Searchable dropdown: type a handle, GitHub name or discipline to find the CodeBender to install. */
export function BenderPicker({ benders, value, onChange }: BenderPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? benders.filter(
          (b) =>
            b.handle.toLowerCase().includes(q) ||
            b.github_login.toLowerCase().includes(q) ||
            b.discipline.toLowerCase().includes(q),
        )
      : benders;
    // Developers with a live skill first, then most XP
    return [...list].sort((a, b) => Number(b.skill_live) - Number(a.skill_live) || b.xp - a.xp).slice(0, MAX_RESULTS);
  }, [benders, query]);

  const selected = benders.find((b) => b.handle === value);

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQuery(''); }}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-label="Choose a CodeBender to install"
          className="flex w-full max-w-md items-center gap-3 rounded-lg border border-white/10 bg-lp-panel px-3.5 py-2.5 text-left transition hover:border-lp-cyan/40 focus-visible:border-lp-cyan/60 focus-visible:outline-none"
        >
          <Search className="h-4 w-4 shrink-0 text-lp-muted" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-mono text-sm text-lp-text">{value}</span>
            {selected && (
              <span className="block truncate font-mono text-[11px] text-lp-muted">
                {selected.discipline} · @{selected.github_login}
              </span>
            )}
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-lp-muted" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] max-w-md border-white/10 bg-lp-panel p-0 text-lp-text"
      >
        <Command shouldFilter={false} className="bg-transparent text-lp-text">
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Search by handle, GitHub name or discipline…"
            className="text-lp-text placeholder:text-lp-muted"
          />
          <CommandList>
            <CommandEmpty className="px-4 py-6 text-center text-sm text-lp-muted">
              No CodeBender found. Try another name.
            </CommandEmpty>
            <CommandGroup>
              {results.map((b) => (
                <CommandItem
                  key={b.handle}
                  value={b.handle}
                  onSelect={() => {
                    onChange(b.handle);
                    setOpen(false);
                  }}
                  className="gap-3 text-lp-text aria-selected:bg-white/10 aria-selected:text-lp-text"
                >
                  {b.avatar_url ? (
                    <img src={b.avatar_url} alt="" width={24} height={24} loading="lazy" className="h-6 w-6 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-lp-bg font-mono text-xs text-lp-cyan">
                      {b.handle[0]}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-sm">{b.handle}</span>
                    <span className="block truncate font-mono text-[11px] text-lp-muted">
                      {b.discipline} · @{b.github_login}
                    </span>
                  </span>
                  {b.handle === value && <Check className="h-4 w-4 shrink-0 text-lp-cyan" />}
                </CommandItem>
              ))}
            </CommandGroup>
            {benders.length > MAX_RESULTS && !query && (
              <p className="border-t border-white/5 px-3 py-2 text-center font-mono text-[11px] text-lp-muted">
                Showing the top {MAX_RESULTS}. Type to search all {benders.length}.
              </p>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

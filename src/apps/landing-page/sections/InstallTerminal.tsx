import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Package, RotateCcw } from 'lucide-react';
import { buildSkillInstallCommand } from '@/lib/skill-install';
import { cn } from '@/lib/utils';
import { Reveal } from '../components/Reveal';
import { SectionHeading } from '../components/SectionHeading';
import { useLandingStats } from '../hooks';

const DEFAULT_HANDLE = 'TheLastCodeBender';
const TYPE_SPEED_MS = 14;

interface Line {
  text: string;
  kind: 'cmd' | 'out' | 'prompt';
}

function buildLines(handle: string): Line[] {
  return [
    { kind: 'cmd', text: buildSkillInstallCommand(handle) },
    { kind: 'out', text: `✓ Installed ${handle} — repo skills are listed for you to pick from.` },
    { kind: 'cmd', text: 'claude' },
    { kind: 'prompt', text: `/${handle}` },
    { kind: 'out', text: `✓ Skill loaded — Claude now codes the way ${handle} does.` },
    { kind: 'prompt', text: `Who is ${handle}?` },
  ];
}

export function InstallTerminal() {
  const { benders } = useLandingStats();
  const handles = useMemo(() => {
    const live = (benders ?? []).filter((b) => b.skill_live).map((b) => b.handle);
    return Array.from(new Set([DEFAULT_HANDLE, ...live])).slice(0, 4);
  }, [benders]);

  const [handle, setHandle] = useState(DEFAULT_HANDLE);
  const [chars, setChars] = useState(0);
  const [started, setStarted] = useState(false);
  const [copied, setCopied] = useState<'install' | 'invoke' | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const lines = useMemo(() => buildLines(handle), [handle]);
  const total = useMemo(() => lines.reduce((n, l) => n + l.text.length, 0), [lines]);

  // Start typing when the terminal scrolls into view.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setStarted(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setStarted(true);
        io.disconnect();
      }
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!started) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setChars(total);
      return;
    }
    setChars(0);
    const id = window.setInterval(() => {
      setChars((c) => {
        if (c >= total) {
          window.clearInterval(id);
          return c;
        }
        return c + 2;
      });
    }, TYPE_SPEED_MS);
    return () => window.clearInterval(id);
  }, [started, total, handle]);

  const copy = useCallback(async (kind: 'install' | 'invoke') => {
    const value = kind === 'install' ? buildSkillInstallCommand(handle) : `/${handle}`;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      setCopied(null);
    }
  }, [handle]);

  let remaining = chars;
  const rendered = lines.map((line) => {
    const shown = line.text.slice(0, Math.max(0, remaining));
    remaining -= line.text.length;
    return { line, shown, active: shown.length > 0 && shown.length < line.text.length };
  });
  const finished = chars >= total;

  return (
    <section className="border-t border-white/5 px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[2fr_3fr] lg:items-center">
        <Reveal>
          <SectionHeading
            eyebrow="install-a-skill"
            title="Install a developer's coding skill"
            description="One command installs a developer into Claude Code. Call their handle and Claude codes the way they do."
          />
          <div className="mt-6 flex flex-wrap gap-2">
            {handles.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHandle(h)}
                className={cn(
                  'rounded-full border px-3 py-1 font-mono text-xs transition',
                  h === handle
                    ? 'border-lp-cyan/60 bg-lp-cyan/10 text-lp-cyan'
                    : 'border-white/10 text-lp-muted hover:border-white/25 hover:text-lp-text',
                )}
              >
                {h}
              </button>
            ))}
          </div>
          <p className="mt-6 flex max-w-md items-start gap-2.5 text-sm leading-relaxed text-lp-muted">
            <Package className="mt-0.5 h-4 w-4 shrink-0 text-lp-cyan" />
            <span>
              <span className="font-semibold text-lp-text">One install. All their skills.</span> Every Claude skill in
              a developer&apos;s public GitHub repos comes along. Add them all at once, or pick the ones you want.
            </span>
          </p>
        </Reveal>

        <Reveal delay={120}>
          <div ref={rootRef} className="overflow-hidden rounded-lg border border-white/[0.08] bg-lp-panel shadow-[0_0_60px_rgb(0_217_245/0.06)]">
            <div className="flex items-center justify-between border-b border-white/5 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                <span className="ml-2 font-mono text-xs text-lp-muted">claude-code — zsh</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setChars(0)}
                  aria-label="Replay animation"
                  className="rounded p-1.5 text-lp-muted transition hover:bg-white/5 hover:text-lp-text"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="min-h-[300px] space-y-2 p-4 font-mono text-[12.5px] leading-relaxed sm:p-5">
              {rendered.map(({ line, shown, active }, i) =>
                shown ? (
                  <pre
                    key={i}
                    className={cn(
                      'whitespace-pre-wrap break-all',
                      line.kind === 'out' ? 'text-emerald-400/90' : 'text-lp-text',
                    )}
                  >
                    {line.kind === 'cmd' && <span className="select-none text-lp-cyan">$ </span>}
                    {line.kind === 'prompt' && <span className="select-none text-lp-cyan">&gt; </span>}
                    {shown}
                    {active && <span className="lp-caret" />}
                  </pre>
                ) : null,
              )}
              {finished && <span className="lp-caret" />}
            </div>

            <div className="flex flex-wrap gap-2 border-t border-white/5 px-4 py-3">
              {(['install', 'invoke'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => copy(kind)}
                  className="inline-flex items-center gap-2 rounded-md border border-white/10 px-3 py-1.5 font-mono text-xs text-lp-text transition hover:border-lp-cyan/40"
                >
                  {copied === kind ? <Check className="h-3.5 w-3.5 text-lp-cyan" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied === kind ? 'Copied' : kind === 'install' ? 'Copy install command' : 'Copy invoke command'}
                </button>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

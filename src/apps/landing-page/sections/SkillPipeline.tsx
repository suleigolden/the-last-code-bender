import { Fragment } from 'react';
import { Bot, Download, GitBranch, ScanSearch, type LucideIcon } from 'lucide-react';
import { Reveal } from '../components/Reveal';
import { SectionHeading } from '../components/SectionHeading';

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: GitBranch, title: 'GitHub Profile', body: 'Sign in with GitHub and register your handle.' },
  { icon: ScanSearch, title: 'Coding Style Analysis', body: 'Your repositories and languages are analysed.' },
  { icon: Bot, title: 'Claude Code Skill', body: 'A SKILL.md is generated in your voice.' },
  { icon: Download, title: 'Skill Installation', body: 'Anyone installs it and invokes your handle.' },
];

export function SkillPipeline() {
  return (
    <section className="border-t border-white/5 bg-lp-panel/40 px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-7xl space-y-14">
        <Reveal>
          <SectionHeading
            eyebrow="your-profile-as-a-skill"
            title="Turn your GitHub profile into a skill"
            description="Four steps from commit history to a skill other developers can install in Claude Code."
          />
        </Reveal>

        <div className="flex flex-col items-stretch lg:flex-row lg:items-center">
          {STEPS.map(({ icon: Icon, title, body }, i) => (
            <Fragment key={title}>
              <Reveal delay={i * 120} className="lg:flex-1">
                <div className="h-full rounded-lg border border-white/[0.07] bg-lp-bg p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-md border border-lp-cyan/30 bg-lp-cyan/5">
                      <Icon className="h-5 w-5 text-lp-cyan" />
                    </span>
                    <span className="font-mono text-xs text-lp-muted">{`0${i + 1}`}</span>
                  </div>
                  <h3 className="font-mono text-sm font-semibold text-lp-text">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-lp-muted">{body}</p>
                </div>
              </Reveal>
              {i < STEPS.length - 1 && (
                <>
                  <div
                    className="lp-connector hidden h-px w-10 shrink-0 lg:block xl:w-16"
                    style={{ ['--lp-delay' as string]: `${i * 600}ms` }}
                  />
                  <div
                    className="lp-connector lp-connector-v mx-auto h-8 w-px shrink-0 lg:hidden"
                    style={{ ['--lp-delay' as string]: `${i * 600}ms` }}
                  />
                </>
              )}
            </Fragment>
          ))}
        </div>
      </div>
    </section>
  );
}

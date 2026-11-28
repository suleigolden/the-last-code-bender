import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Reveal } from '../components/Reveal';
import { useClaimHref } from '../hooks';

export function FinalCta() {
  const claimHref = useClaimHref();
  return (
    <section className="relative overflow-hidden border-t border-white/5 px-5 py-24 sm:px-8 sm:py-32">
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[520px] w-[820px] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(ellipse,rgb(0_217_245/0.12),transparent_65%)]" />
      <Reveal className="relative mx-auto max-w-3xl space-y-6 text-center">
        <h2 className="text-3xl font-extrabold tracking-tight text-lp-text sm:text-5xl">
          Don&apos;t just write code. <span className="text-lp-cyan">Leave a legacy.</span>
        </h2>
        <p className="mx-auto max-w-xl text-base leading-relaxed text-lp-muted">
          Claim your rank, publish your coding skill, and become part of a developer ecosystem.
        </p>
        <Link
          to={claimHref}
          className="inline-flex items-center gap-2 rounded-md bg-lp-cyan px-7 py-3.5 text-sm font-semibold text-lp-bg transition hover:bg-lp-cyan/85 hover:shadow-[0_0_28px_rgb(0_217_245/0.35)]"
        >
          Become a CodeBender
          <ArrowRight className="h-4 w-4" />
        </Link>
      </Reveal>
    </section>
  );
}

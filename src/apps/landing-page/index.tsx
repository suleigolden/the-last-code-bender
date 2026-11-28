import { ClaimRank } from './sections/ClaimRank';
import { FinalCta } from './sections/FinalCta';
import { HallOfFameSection } from './sections/HallOfFameSection';
import { Hero } from './sections/Hero';
import { InstallTerminal } from './sections/InstallTerminal';
import { RecruitSection } from './sections/RecruitSection';
import { SkillPipeline } from './sections/SkillPipeline';

export function HomePage() {
  return (
    <div className="flex flex-col overflow-x-hidden bg-lp-bg text-lp-text">
      <Hero />
      <ClaimRank />
      <SkillPipeline />
      <InstallTerminal />
      <HallOfFameSection />
      <RecruitSection />
      <FinalCta />
    </div>
  );
}

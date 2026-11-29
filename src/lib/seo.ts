import { matchPath } from 'react-router-dom';

export interface RouteMeta {
  title: string;
  description: string;
}

export const DEFAULT_META: RouteMeta = {
  title: 'The Last Code Bender | Turn Your GitHub Profile into a Claude Code Skill',
  description:
    'Turn your GitHub profile into an installable Claude Code skill. Claim a unique developer rank, publish your coding style as an AI skill, and let anyone install you and all your public GitHub skills in one command.',
};

const STATIC: Record<string, RouteMeta> = {
  '/hall-of-fame': {
    title: 'Hall of Fame: The Developer Network | The Last Code Bender',
    description:
      'Explore every profession and developer in one connected network. Find CodeBenders, see their published Claude Code skills, and claim your own rank.',
  },
  '/docs': {
    title: 'Docs: Claim a Rank and Install Claude Code Skills | The Last Code Bender',
    description:
      'Learn how to claim your rank, generate a Claude Code skill from your GitHub profile, and install any developer and their GitHub skills with one command.',
  },
  '/recruit': {
    title: 'Hire Developers by How They Code | The Last Code Bender',
    description:
      'Find open-to-work developers by discipline, rank and tech stack, and see their real coding style through their published Claude Code skills.',
  },
  '/challenges': {
    title: 'Coding Challenges | The Last Code Bender',
    description: 'Take on community coding challenges, earn XP and rank up as a CodeBender.',
  },
  '/stack-radar': {
    title: 'Stack Radar: Tech Stacks Developers Use | The Last Code Bender',
    description: 'See which technologies the CodeBender community uses and how stacks are trending.',
  },
  '/compat': {
    title: 'Developer Compatibility | The Last Code Bender',
    description: 'Compare coding styles and see how well two developers would pair up.',
  },
};

/** Titles and descriptions come from the route only, so they can never show made-up data. */
export function getRouteMeta(pathname: string): RouteMeta {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (STATIC[path]) return STATIC[path];

  const profile = matchPath('/benders/:discipline/:handle', path);
  if (profile?.params.handle) {
    const { handle, discipline } = profile.params;
    return {
      title: `${handle}: ${discipline} CodeBender | The Last Code Bender`,
      description: `${handle} is a ${discipline} CodeBender. See their rank, tech stack and Claude Code skill, and install it with one command.`,
    };
  }
  return DEFAULT_META;
}

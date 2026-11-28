import {
  siClaude,
  siCplusplus,
  siDocker,
  siGithub,
  siGo,
  siJavascript,
  siKubernetes,
  siNestjs,
  siNextdotjs,
  siNodedotjs,
  siOpenjdk,
  siPostgresql,
  siPython,
  siReact,
  siRust,
  siTypescript,
} from 'simple-icons';
import type { Discipline } from '@/types/database';

export interface TechSpec {
  id: string;
  label: string;
  path: string;
  hex: string;
}

const t = (id: string, label: string, icon: { path: string; hex: string }): TechSpec => ({
  id,
  label,
  path: icon.path,
  hex: `#${icon.hex}`,
});

export const TECH: TechSpec[] = [
  t('javascript', 'JavaScript', siJavascript),
  t('typescript', 'TypeScript', siTypescript),
  t('python', 'Python', siPython),
  t('rust', 'Rust', siRust),
  t('go', 'Go', siGo),
  t('java', 'Java', siOpenjdk),
  t('cpp', 'C++', siCplusplus),
  t('react', 'React', siReact),
  t('nextjs', 'Next.js', siNextdotjs),
  t('nodejs', 'Node.js', siNodedotjs),
  t('nestjs', 'NestJS', siNestjs),
  t('postgresql', 'PostgreSQL', siPostgresql),
  t('docker', 'Docker', siDocker),
  t('kubernetes', 'Kubernetes', siKubernetes),
  t('github', 'GitHub', siGithub),
  t('claude', 'Claude Code', siClaude),
];

/** Disciplines shown in the universe (Founder is a special rank, not a discipline). */
export const DISCIPLINES: Exclude<Discipline, 'Founder'>[] = [
  'Frontend',
  'Backend',
  'FullStack',
  'Security',
  'AI',
  'DevOps',
  'QA',
];

/** Which technologies each discipline is visually tied to. */
export const DISCIPLINE_TECH: Record<string, string[]> = {
  Frontend: ['react', 'nextjs', 'typescript'],
  Backend: ['nodejs', 'nestjs', 'go', 'java'],
  FullStack: ['react', 'nodejs', 'postgresql'],
  Security: ['rust', 'cpp'],
  AI: ['python', 'claude'],
  DevOps: ['docker', 'kubernetes', 'github'],
  QA: ['javascript', 'typescript'],
  Founder: ['claude', 'github'],
};

/** Technologies kept on small screens. */
export const COMPACT_TECH = new Set([
  'typescript', 'python', 'rust', 'go', 'react', 'nextjs', 'docker', 'github', 'claude', 'postgresql',
]);

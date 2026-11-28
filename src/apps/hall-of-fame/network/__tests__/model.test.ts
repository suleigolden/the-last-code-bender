import { describe, expect, it } from 'vitest';
import type { BenderRow } from '@/types/database';
import { DEFAULT_FILTERS, PAGE_SIZE, PREVIEW_COUNT, buildGraph, findRank, pathTo } from '../model';

const row = (over: Partial<BenderRow>): BenderRow => ({
  id: over.handle ?? 'x',
  handle: 'AliceFrontendBender',
  github: 'alice',
  github_login: 'alice',
  discipline: 'Frontend',
  rank: 1,
  rank_tier: 'Senior',
  xp: 100,
  skill_version: '1.0',
  skill_live: false,
  open_to_work: false,
  challenge_wins: 0,
  demo_url: null,
  demo_views: 0,
  skill_downloads: 0,
  registered_at: '',
  last_active: '',
  journey_started_at: null,
  github_synced_at: null,
  github_data_cache: null,
  profile_url: null,
  avatar_url: null,
  ...over,
});

const rows = [
  row({ handle: 'AliceFrontendBender', skill_live: true }),
  row({ handle: 'BobBackendBender', github: 'bob', github_login: 'bob', discipline: 'Backend', open_to_work: true }),
];

const base = { rows, filters: DEFAULT_FILTERS, expanded: null, pages: {} };

describe('buildGraph', () => {
  it('has a root, seven professions and a limited preview per branch', () => {
    const g = buildGraph(base);
    expect(g.nodes.filter((n) => n.kind === 'profession')).toHaveLength(7);
    const frontend = g.children.get('prof:Frontend')!;
    expect(frontend).toHaveLength(PREVIEW_COUNT);
    expect(g.byId.get(frontend[0])!.kind).toBe('bender');
  });

  it('reports real counts on profession nodes', () => {
    const g = buildGraph(base);
    const f = g.byId.get('prof:Frontend')!;
    expect(f.benderCount).toBe(1);
    expect(f.skillCount).toBe(1);
    expect(g.byId.get('prof:QA')!.benderCount).toBe(0);
  });

  it('adds a skill node only for live skills', () => {
    expect(buildGraph(base).nodes.filter((n) => n.kind === 'skill')).toHaveLength(1);
  });

  it('expands one page at a time and adds a "more" node', () => {
    const g = buildGraph({ ...base, expanded: 'Frontend' });
    const kids = g.children.get('prof:Frontend')!;
    expect(kids).toHaveLength(PAGE_SIZE + 1);
    expect(g.byId.get(kids[kids.length - 1])!.kind).toBe('more');
    const g2 = buildGraph({ ...base, expanded: 'Frontend', pages: { Frontend: 2 } });
    expect(g2.children.get('prof:Frontend')).toHaveLength(PAGE_SIZE * 2 + 1);
  });

  it('lists open ordinal slots after claimed ranks', () => {
    const g = buildGraph({ ...base, expanded: 'Backend' });
    const names = g.children.get('prof:Backend')!.map((id) => g.byId.get(id)!.label);
    expect(names[0]).toBe('BobBackendBender');
    expect(names[1]).toBe('FirstBackendBender');
  });

  it('filters to available ranks only', () => {
    const g = buildGraph({ ...base, filters: { ...DEFAULT_FILTERS, status: 'available' } });
    expect(g.nodes.some((n) => n.kind === 'bender')).toBe(false);
  });

  it('hides open slots when filtering by skills', () => {
    const g = buildGraph({ ...base, filters: { ...DEFAULT_FILTERS, skillsOnly: true } });
    expect(g.nodes.filter((n) => n.kind === 'unclaimed')).toHaveLength(0);
    expect(g.nodes.filter((n) => n.kind === 'bender')).toHaveLength(1);
  });

  it('shows a revealing handle as an open slot', () => {
    const g = buildGraph({ ...base, revealing: new Set(['alicefrontendbender']) });
    expect(g.nodes.some((n) => n.kind === 'bender' && n.discipline === 'Frontend')).toBe(false);
    expect(g.byId.get('bender:Frontend:alicefrontendbender')?.kind).toBe('unclaimed');
  });

  it('builds the root-to-node path', () => {
    const g = buildGraph(base);
    expect(pathTo(g, 'bender:Frontend:alicefrontendbender')).toEqual([
      'root',
      'prof:Frontend',
      'bender:Frontend:alicefrontendbender',
    ]);
  });
});

describe('findRank', () => {
  it('finds a claimed rank by GitHub username', () => {
    expect(findRank(rows, 'bob')).toMatchObject({ discipline: 'Backend', name: 'BobBackendBender', index: 0 });
  });

  it('finds an open slot by rank name', () => {
    expect(findRank(rows, 'thirdsecuritybender')).toMatchObject({ discipline: 'Security', index: 2 });
  });

  it('ignores very short queries', () => {
    expect(findRank(rows, 'b')).toBeNull();
  });
});

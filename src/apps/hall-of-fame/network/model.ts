import type { BenderRow, RankTier } from '@/types/database';
import { getOrdinal } from '@/lib/ordinals';
import {
  DISCIPLINE_RANK_SUFFIX,
  HALL_DISCIPLINES,
  RANKS_PER_SPECIALIZATION,
  getUnclaimedRankSlots,
} from '@/lib/code-bender-names';

export type NodeKind = 'root' | 'profession' | 'bender' | 'unclaimed' | 'skill' | 'more';

export interface NetNode {
  id: string;
  kind: NodeKind;
  parent: string | null;
  discipline?: string;
  label: string;
  /** Left edge and vertical centre in world coordinates. */
  x: number;
  y: number;
  w: number;
  h: number;
  row?: BenderRow;
  /** Profession nodes: registry totals (unfiltered). */
  benderCount?: number;
  skillCount?: number;
  /** More nodes: how many items remain hidden in the branch. */
  remaining?: number;
}

export interface NetGraph {
  nodes: NetNode[];
  byId: Map<string, NetNode>;
  children: Map<string, string[]>;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
}

export type StatusFilter = 'all' | 'claimed' | 'available';

export interface NetFilters {
  discipline: 'All' | string;
  status: StatusFilter;
  tier: 'All' | RankTier;
  skillsOnly: boolean;
  openToWork: boolean;
}

export const DEFAULT_FILTERS: NetFilters = {
  discipline: 'All',
  status: 'all',
  tier: 'All',
  skillsOnly: false,
  openToWork: false,
};

export const PREVIEW_COUNT = 1;
export const PAGE_SIZE = 8;

const TIER_ORDER: Record<string, number> = {
  TheLastCodeBender: 0,
  Master: 1,
  Senior: 2,
  Journeyman: 3,
  Apprentice: 4,
};

/** Column geometry (world units). */
const SIZE = {
  root: { w: 88, h: 88 },
  profession: { w: 262, h: 56 },
  bender: { w: 292, h: 52 },
  unclaimed: { w: 250, h: 52 },
  skill: { w: 170, h: 40 },
  more: { w: 320, h: 44 },
} as const;
const COL_GAP = 120;
const ROW_H = 68;
const BLOCK_GAP = 30;

export const isFiltered = (f: NetFilters) =>
  f.status !== 'all' || f.tier !== 'All' || f.skillsOnly || f.openToWork;

export const professionId = (d: string) => `prof:${d}`;
export const benderNodeId = (d: string, name: string) => `bender:${d}:${name.toLowerCase()}`;

/** Ordered rank entries for one profession: claimed first (tier, XP), then open ordinal slots. */
export interface BranchItem {
  name: string;
  claimed: boolean;
  row?: BenderRow;
}

export function branchItems(
  discipline: string,
  rows: BenderRow[],
  filters: NetFilters,
  revealing: ReadonlySet<string> = new Set(),
): BranchItem[] {
  const mine = rows.filter((r) => r.discipline === discipline);
  const claimedHandles = new Set(mine.map((r) => r.handle.toLowerCase()));

  let claimed = mine.filter((r) => !revealing.has(r.handle.toLowerCase()));
  if (filters.status === 'available') claimed = [];
  if (filters.tier !== 'All') claimed = claimed.filter((r) => r.rank_tier === filters.tier);
  if (filters.skillsOnly) claimed = claimed.filter((r) => r.skill_live);
  if (filters.openToWork) claimed = claimed.filter((r) => r.open_to_work);
  claimed.sort(
    (a, b) => (TIER_ORDER[a.rank_tier] ?? 99) - (TIER_ORDER[b.rank_tier] ?? 99) || b.xp - a.xp,
  );

  const items: BranchItem[] = claimed.map((row) => ({ name: row.handle, claimed: true, row }));

  const showOpen = filters.status !== 'claimed' && !filters.skillsOnly && !filters.openToWork && filters.tier === 'All';
  if (showOpen) {
    // A revealing handle is rendered as an open slot until the claim animation plays.
    const openClaimed = new Set([...claimedHandles].filter((h) => !revealing.has(h)));
    for (const slot of getUnclaimedRankSlots(discipline, openClaimed, RANKS_PER_SPECIALIZATION)) {
      items.push({ name: slot.rankName, claimed: false });
    }
    for (const r of mine) {
      if (revealing.has(r.handle.toLowerCase()) && !items.some((i) => i.name.toLowerCase() === r.handle.toLowerCase())) {
        items.splice(claimed.length, 0, { name: r.handle, claimed: false });
      }
    }
  }
  return items;
}

export interface BuildInput {
  rows: BenderRow[];
  filters: NetFilters;
  expanded: string | null;
  /** Pages revealed per expanded profession. */
  pages: Record<string, number>;
  revealing?: ReadonlySet<string>;
}

export function buildGraph({ rows, filters, expanded, pages, revealing }: BuildInput): NetGraph {
  const nodes: NetNode[] = [];
  const children = new Map<string, string[]>();
  const link = (parent: string, child: string) => {
    const list = children.get(parent);
    if (list) list.push(child);
    else children.set(parent, [child]);
  };

  const xRoot = 0;
  const xProf = SIZE.root.w + COL_GAP;
  const xBender = xProf + SIZE.profession.w + COL_GAP;
  const xSkill = xBender + SIZE.bender.w + COL_GAP;

  const disciplines = HALL_DISCIPLINES.filter((d) => filters.discipline === 'All' || d === filters.discipline);

  let cursor = 0;
  const profCenters: number[] = [];

  for (const d of disciplines) {
    const all = rows.filter((r) => r.discipline === d);
    const items = branchItems(d, rows, filters, revealing);
    const isExpanded = expanded === d;
    const count = isExpanded ? Math.min(items.length, PAGE_SIZE * (pages[d] ?? 1)) : Math.min(items.length, PREVIEW_COUNT);
    const shown = items.slice(0, count);
    const remaining = items.length - shown.length;
    const showMore = isExpanded && remaining > 0;

    const rowCount = Math.max(1, shown.length + (showMore ? 1 : 0));
    const blockTop = cursor;
    const pid = professionId(d);
    const profNode: NetNode = {
      id: pid,
      kind: 'profession',
      parent: 'root',
      discipline: d,
      label: d,
      x: xProf,
      y: blockTop + ((rowCount - 1) * ROW_H) / 2 + ROW_H / 2,
      ...SIZE.profession,
      benderCount: all.length,
      skillCount: all.filter((r) => r.skill_live).length,
    };
    nodes.push(profNode);
    link('root', pid);
    profCenters.push(profNode.y);

    shown.forEach((item, i) => {
      const y = blockTop + i * ROW_H + ROW_H / 2;
      const id = benderNodeId(d, item.name);
      nodes.push({
        id,
        kind: item.claimed ? 'bender' : 'unclaimed',
        parent: pid,
        discipline: d,
        label: item.name,
        x: xBender,
        y,
        ...(item.claimed ? SIZE.bender : SIZE.unclaimed),
        row: item.row,
      });
      link(pid, id);
      if (item.row?.skill_live) {
        const sid = `skill:${item.row.handle.toLowerCase()}`;
        nodes.push({
          id: sid,
          kind: 'skill',
          parent: id,
          discipline: d,
          label: `SKILL.md ${item.row.skill_version ?? ''}`.trim(),
          x: xSkill,
          y,
          ...SIZE.skill,
          row: item.row,
        });
        link(id, sid);
      }
    });

    if (showMore) {
      const mid = `more:${d}`;
      nodes.push({
        id: mid,
        kind: 'more',
        parent: pid,
        discipline: d,
        label: `Show ${Math.min(PAGE_SIZE, remaining)} more CodeBenders`,
        x: xBender,
        y: blockTop + shown.length * ROW_H + ROW_H / 2,
        ...SIZE.more,
        remaining,
      });
      link(pid, mid);
    }

    cursor += rowCount * ROW_H + BLOCK_GAP;
  }

  const rootY = profCenters.length ? (profCenters[0] + profCenters[profCenters.length - 1]) / 2 : 0;
  nodes.unshift({
    id: 'root',
    kind: 'root',
    parent: null,
    label: 'TheLastCodeBender',
    x: xRoot,
    y: rootY,
    ...SIZE.root,
  });

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const bounds = nodes.reduce(
    (b, n) => ({
      minX: Math.min(b.minX, n.x),
      minY: Math.min(b.minY, n.y - n.h / 2),
      maxX: Math.max(b.maxX, n.x + n.w),
      maxY: Math.max(b.maxY, n.y + n.h / 2),
    }),
    { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
  );

  return { nodes, byId, children, bounds };
}

/** Ids from the root down to `id`. */
export function pathTo(graph: NetGraph, id: string): string[] {
  const path: string[] = [];
  let cur: NetNode | undefined = graph.byId.get(id);
  while (cur) {
    path.unshift(cur.id);
    cur = cur.parent ? graph.byId.get(cur.parent) : undefined;
  }
  return path;
}

export interface SearchMatch {
  discipline: string;
  name: string;
  /** Position inside the profession's ordered items. */
  index: number;
}

/** Finds a rank by rank name or GitHub username across every profession. */
export function findRank(rows: BenderRow[], query: string): SearchMatch | null {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return null;

  let best: { match: SearchMatch; score: number } | null = null;
  for (const d of HALL_DISCIPLINES) {
    const items = branchItems(d, rows, DEFAULT_FILTERS);
    items.forEach((item, index) => {
      const fields = [item.name, item.row?.github_login, item.row?.github].filter(Boolean).map((s) => s!.toLowerCase());
      let score = 0;
      for (const f of fields) {
        if (f === q) score = Math.max(score, 3);
        else if (f.startsWith(q)) score = Math.max(score, 2);
        else if (f.includes(q)) score = Math.max(score, 1);
      }
      if (score > 0 && (!best || score > best.score)) best = { match: { discipline: d, name: item.name, index }, score };
    });
  }
  return best ? (best as { match: SearchMatch }).match : null;
}

/** Rank name for an ordinal slot, e.g. (Frontend, 2) → "SecondFrontendBender". */
export const slotName = (discipline: string, n: number) => getOrdinal(n) + (DISCIPLINE_RANK_SUFFIX[discipline] ?? '');

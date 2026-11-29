import { createContext, useContext } from 'react';
import type { BenderRow } from '@/types/database';
import type { NetNode } from './model';

export interface NodeActions {
  hover: (id: string | null) => void;
  toggleProfession: (discipline: string) => void;
  showMore: (discipline: string) => void;
  resetToRoot: () => void;
  claim: (discipline: string, rankName: string) => void;
  openProfile: (row: BenderRow) => void;
  copyInstall: (handle: string) => void;
  expanded: string | null;
  founderXp: number;
  /** Touch devices have no hover, so a tap previews instead of navigating. */
  coarse: boolean;
}

export const NodeActionsContext = createContext<NodeActions | null>(null);

export function useNodeActions(): NodeActions {
  const ctx = useContext(NodeActionsContext);
  if (!ctx) throw new Error('NodeActionsContext missing');
  return ctx;
}

export type { NetNode };

import { Bot, Code2, Layers, Server, ShieldCheck, TestTube2, Workflow, type LucideIcon } from 'lucide-react';

export const PROFESSION_ICON: Record<string, LucideIcon> = {
  Frontend: Code2,
  Backend: Server,
  FullStack: Layers,
  Security: ShieldCheck,
  AI: Bot,
  DevOps: Workflow,
  QA: TestTube2,
};

import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SkillBundleService } from './skill-bundle.service';

const DEDUPE_MS = 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_REPORTED = 200;

export interface InstallStats {
  handle: string;
  totals: { installs: number; unique_clients: number; profile: number; repo: number };
  last_7d: number;
  last_30d: number;
  daily: { date: string; installs: number }[];
  per_skill: { skill: string; source: 'profile' | 'repo'; installs: number; unique_clients: number }[];
}

@Injectable()
export class InstallsService {
  constructor(
    private prisma: PrismaService,
    private bundles: SkillBundleService,
  ) {}

  /** Records one install unless this client already installed the same skill in the last 24h. */
  async record(
    benderId: string,
    handle: string,
    skill: string,
    source: 'profile' | 'repo',
    clientHash: string,
  ): Promise<boolean> {
    const recent = await this.prisma.installEvent.findFirst({
      where: {
        bender_id: benderId,
        skill,
        client_hash: clientHash,
        created_at: { gte: new Date(Date.now() - DEDUPE_MS) },
      },
      select: { id: true },
    });
    if (recent) return false;
    await this.prisma.installEvent.create({
      data: { bender_id: benderId, handle, skill, source, client_hash: clientHash },
    });
    return true;
  }

  /** Called by the installer script after it installed repo skills. Unknown names are ignored. */
  async recordRepoInstalls(handle: string, skills: unknown, clientHash: string) {
    const bender = await this.prisma.bender.findUnique({ where: { handle }, select: { id: true } });
    if (!bender) throw new NotFoundException('CodeBender not found');
    if (!Array.isArray(skills)) return { recorded: 0 };

    const bundle = await this.bundles.getBundle(handle);
    const known = new Set(bundle.skills.map((s) => s.dir));
    const names = [...new Set(skills.filter((s): s is string => typeof s === 'string'))]
      .slice(0, MAX_REPORTED)
      .filter((s) => known.has(s));

    let recorded = 0;
    for (const name of names) {
      if (await this.record(bender.id, handle, name, 'repo', clientHash)) recorded++;
    }
    return { recorded };
  }

  async getStats(handle: string, requesterLogin: string): Promise<InstallStats> {
    const bender = await this.prisma.bender.findUnique({
      where: { handle },
      select: { id: true, github_login: true },
    });
    if (!bender) throw new NotFoundException('CodeBender not found');
    if (bender.github_login.toLowerCase() !== requesterLogin.toLowerCase()) {
      throw new ForbiddenException('Only the owner can view install stats');
    }

    const id = bender.id;
    const since30 = new Date(Date.now() - 30 * DAY_MS);
    const since7 = Date.now() - 7 * DAY_MS;

    const [overall, perSkill, daily] = await Promise.all([
      this.prisma.$queryRaw<{ total: number; uniq: number; profile: number; repo: number }[]>(Prisma.sql`
        SELECT COUNT(*)::int AS total,
               COUNT(DISTINCT client_hash)::int AS uniq,
               COUNT(*) FILTER (WHERE source = 'profile')::int AS profile,
               COUNT(*) FILTER (WHERE source = 'repo')::int AS repo
        FROM install_events WHERE bender_id = ${id}`),
      this.prisma.$queryRaw<{ skill: string; source: string; total: number; uniq: number }[]>(Prisma.sql`
        SELECT skill, source, COUNT(*)::int AS total, COUNT(DISTINCT client_hash)::int AS uniq
        FROM install_events WHERE bender_id = ${id}
        GROUP BY skill, source ORDER BY total DESC, skill ASC LIMIT 100`),
      this.prisma.$queryRaw<{ day: Date; c: number }[]>(Prisma.sql`
        SELECT date_trunc('day', created_at) AS day, COUNT(*)::int AS c
        FROM install_events WHERE bender_id = ${id} AND created_at >= ${since30}
        GROUP BY 1 ORDER BY 1`),
    ]);

    const byDay = new Map(daily.map((d) => [new Date(d.day).toISOString().slice(0, 10), d.c]));
    const series: { date: string; installs: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const date = new Date(Date.now() - i * DAY_MS).toISOString().slice(0, 10);
      series.push({ date, installs: byDay.get(date) ?? 0 });
    }

    const o = overall[0] ?? { total: 0, uniq: 0, profile: 0, repo: 0 };
    return {
      handle,
      totals: { installs: o.total, unique_clients: o.uniq, profile: o.profile, repo: o.repo },
      last_7d: series.filter((d) => new Date(d.date).getTime() >= since7 - DAY_MS).reduce((n, d) => n + d.installs, 0),
      last_30d: series.reduce((n, d) => n + d.installs, 0),
      daily: series,
      per_skill: perSkill.map((r) => ({
        skill: r.skill,
        source: r.source === 'profile' ? 'profile' : 'repo',
        installs: r.total,
        unique_clients: r.uniq,
      })),
    };
  }
}

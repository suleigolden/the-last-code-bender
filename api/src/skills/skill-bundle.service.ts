import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const GITHUB_API = 'https://api.github.com';
const RAW = 'https://raw.githubusercontent.com';

const CACHE_TTL_MS = 60 * 60 * 1000;
const MAX_REPOS = 60;
const MAX_SKILLS = 150;
const MAX_FILES_PER_SKILL = 40;
const MAX_FILE_BYTES = 512 * 1024;
const MAX_SKILL_BYTES = 5 * 1024 * 1024;
const REPO_CONCURRENCY = 6;

/** Characters allowed in any path we embed into the generated install script. */
const SAFE_PATH = /^[A-Za-z0-9._@+\-/]+$/;
const SKILL_FILE = /(^|\/)SKILL\.md$/;
const IGNORED = /(^|\/)(node_modules|\.git)\//;

export interface BundleSkillFile {
  path: string;
  size: number;
}

export interface BundleSkill {
  /** Directory name the skill is installed under in ~/.claude/skills */
  dir: string;
  name: string;
  description: string | null;
  repo: string;
  /** Path of the skill directory inside the repo ('' = repo root) */
  path: string;
  /** Commit SHA every file is pinned to */
  ref: string;
  html_url: string;
  files: BundleSkillFile[];
}

export interface SkillBundle {
  handle: string;
  github_login: string;
  generated_at: string;
  repos_scanned: number;
  skills: BundleSkill[];
}

interface TreeEntry {
  path: string;
  type: string;
  size?: number;
}

@Injectable()
export class SkillBundleService {
  private cache = new Map<string, { at: number; bundle: SkillBundle }>();

  constructor(private prisma: PrismaService) {}

  private headers(): Record<string, string> {
    const h: Record<string, string> = { Accept: 'application/vnd.github+json' };
    if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    return h;
  }

  async getBundle(handle: string, refresh = false): Promise<SkillBundle> {
    const bender = await this.prisma.bender.findUnique({
      where: { handle },
      select: { handle: true, github_login: true },
    });
    if (!bender) throw new NotFoundException('CodeBender not found');

    const key = bender.github_login.toLowerCase();
    const hit = this.cache.get(key);
    if (!refresh && hit && Date.now() - hit.at < CACHE_TTL_MS) {
      return { ...hit.bundle, handle: bender.handle };
    }

    const bundle = await this.scan(bender.handle, bender.github_login);
    this.cache.set(key, { at: Date.now(), bundle });
    return bundle;
  }

  private async scan(handle: string, login: string): Promise<SkillBundle> {
    const reposRes = await fetch(
      `${GITHUB_API}/users/${encodeURIComponent(login)}/repos?per_page=100&sort=pushed`,
      { headers: this.headers() },
    );
    if (!reposRes.ok) throw new NotFoundException(`GitHub user not found: ${login}`);
    const allRepos = (await reposRes.json()) as {
      full_name: string;
      name: string;
      fork: boolean;
      default_branch: string;
    }[];
    const repos = allRepos.filter((r) => !r.fork).slice(0, MAX_REPOS);

    const found: BundleSkill[] = [];
    let index = 0;
    const worker = async () => {
      while (index < repos.length) {
        const repo = repos[index++];
        try {
          found.push(...(await this.scanRepo(repo.full_name, repo.name, repo.default_branch)));
        } catch {
          // a single unreadable repo must not break the bundle
        }
      }
    };
    await Promise.all(Array.from({ length: REPO_CONCURRENCY }, worker));

    found.sort((a, b) => a.repo.localeCompare(b.repo) || a.path.localeCompare(b.path));
    const skills = this.assignDirs(found.slice(0, MAX_SKILLS));

    return {
      handle,
      github_login: login,
      generated_at: new Date().toISOString(),
      repos_scanned: repos.length,
      skills,
    };
  }

  private async scanRepo(fullName: string, repoName: string, branch: string): Promise<BundleSkill[]> {
    const treeRes = await fetch(
      `${GITHUB_API}/repos/${fullName}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
      { headers: this.headers() },
    );
    if (!treeRes.ok) return [];
    const tree = ((await treeRes.json()) as { tree?: TreeEntry[] }).tree ?? [];
    const blobs = tree.filter((e) => e.type === 'blob' && !IGNORED.test(e.path));

    const skillFiles = blobs.filter((e) => SKILL_FILE.test(e.path) && SAFE_PATH.test(e.path));
    if (skillFiles.length === 0) return [];

    const shaRes = await fetch(`${GITHUB_API}/repos/${fullName}/commits/${encodeURIComponent(branch)}`, {
      headers: { ...this.headers(), Accept: 'application/vnd.github.sha' },
    });
    if (!shaRes.ok) return [];
    const ref = (await shaRes.text()).trim();
    if (!/^[0-9a-f]{40}$/.test(ref)) return [];

    const dirs = skillFiles.map((e) => e.path.replace(/SKILL\.md$/, '').replace(/\/$/, ''));
    const out: BundleSkill[] = [];

    for (const dir of dirs) {
      const prefix = dir ? `${dir}/` : '';
      const nested = dirs.filter((d) => d !== dir && (dir === '' ? d !== '' : d.startsWith(prefix)));
      let files = blobs.filter((e) => {
        if (!SAFE_PATH.test(e.path)) return false;
        if (prefix && !e.path.startsWith(prefix)) return false;
        const rel = e.path.slice(prefix.length);
        // A root-level skill only owns SKILL.md and its conventional support folders
        if (dir === '' && !/^(SKILL\.md|(scripts|references|assets)\/)/.test(rel)) return false;
        return !nested.some((n) => e.path.startsWith(`${n}/`));
      });
      files = files.filter((e) => (e.size ?? 0) <= MAX_FILE_BYTES);
      files.sort((a, b) => (a.path.endsWith('SKILL.md') ? -1 : b.path.endsWith('SKILL.md') ? 1 : 0));

      let total = 0;
      const kept: BundleSkillFile[] = [];
      for (const f of files) {
        if (kept.length >= MAX_FILES_PER_SKILL || total + (f.size ?? 0) > MAX_SKILL_BYTES) break;
        total += f.size ?? 0;
        kept.push({ path: f.path.slice(prefix.length), size: f.size ?? 0 });
      }
      if (!kept.some((f) => f.path === 'SKILL.md')) continue;

      const meta = await this.readMeta(fullName, ref, `${prefix}SKILL.md`);
      out.push({
        dir: '',
        name: meta.name ?? (dir ? dir.split('/').pop()! : repoName),
        description: meta.description,
        repo: fullName,
        path: dir,
        ref,
        html_url: `https://github.com/${fullName}/tree/${ref}${dir ? `/${dir}` : ''}`,
        files: kept,
      });
    }
    return out;
  }

  private async readMeta(fullName: string, ref: string, path: string) {
    const meta: { name: string | null; description: string | null } = { name: null, description: null };
    try {
      const res = await fetch(`${RAW}/${fullName}/${ref}/${path}`);
      if (!res.ok) return meta;
      const text = (await res.text()).slice(0, 4000);
      const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? '';
      const field = (key: string) => {
        const m = new RegExp(`^${key}:\\s*(.+)$`, 'm').exec(fm);
        return m ? m[1].trim().replace(/^["']|["']$/g, '').slice(0, 300) : null;
      };
      meta.name = field('name');
      meta.description = field('description');
    } catch {
      // metadata is optional
    }
    return meta;
  }

  /** Give every skill a unique, filesystem-safe install directory. */
  private assignDirs(skills: BundleSkill[]): BundleSkill[] {
    const slug = (s: string) =>
      s.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[-.]+|-+$/g, '').slice(0, 64) || 'skill';
    const taken = new Set<string>();
    const counts = new Map<string, number>();
    for (const s of skills) counts.set(slug(s.name), (counts.get(slug(s.name)) ?? 0) + 1);

    for (const s of skills) {
      const base = slug(s.name);
      let dir = (counts.get(base) ?? 0) > 1 ? `${slug(s.repo.split('/')[1])}-${base}` : base;
      let n = 2;
      while (taken.has(dir)) dir = `${base}-${n++}`;
      taken.add(dir);
      s.dir = dir;
    }
    return skills;
  }

  /** Whether the developer has a published persona skill. */
  async isPersonaLive(handle: string): Promise<boolean> {
    const b = await this.prisma.bender.findUnique({
      where: { handle },
      select: { skill_live: true, cached_skill: true },
    });
    return !!b?.skill_live && !!b.cached_skill;
  }

  /**
   * Interactive bash installer (bash 3.2 compatible, so it works on stock macOS).
   * 1. confirm installing the CodeBender profile (persona skill)
   * 2. list the developer's repo skills, one line each
   * 3. install all, a selection, or none
   * Every repo file is pinned to a commit SHA. YES=1 installs everything unprompted.
   */
  renderScript(
    bundle: SkillBundle,
    opts: { apiBase: string; personaLive: boolean; repoFilter?: string },
  ): string {
    const q = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
    /** One printable line: no control characters (blocks terminal-escape injection), truncated. */
    const oneLine = (s: string, max: number) =>
      // eslint-disable-next-line no-control-regex
      s.replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').trim().slice(0, max);
    const skills = opts.repoFilter
      ? bundle.skills.filter((s) => s.repo.toLowerCase() === opts.repoFilter!.toLowerCase())
      : bundle.skills;

    const L: string[] = [
      '#!/usr/bin/env bash',
      `# TheLastCodeBender installer for ${bundle.handle} (@${bundle.github_login})`,
      '# Repo files are downloaded from GitHub pinned to a commit SHA.',
      'set -euo pipefail',
      'DEST="${CLAUDE_SKILLS_DIR:-$HOME/.claude/skills}"',
      `HANDLE=${q(bundle.handle)}`,
      'ask() {',
      '  if [ -r /dev/tty ]; then read -r -p "$1" REPLY < /dev/tty',
      '  else echo "No terminal available. Re-run with YES=1 to install everything."; exit 1; fi',
      '}',
      'fetch() { curl -fsSL --create-dirs -o "$4" "https://raw.githubusercontent.com/$1/$2/$3"; }',
      'echo',
      'echo "Anonymous install counts are sent to TheLastCodeBender so developers can see usage. Set NO_TELEMETRY=1 to disable."',
      'if [ "${YES:-}" != "1" ]; then',
      '  ask "Do you want to install $HANDLE? [Y/N] "',
      '  case "$REPLY" in y|Y|yes|YES) ;; *) echo "Cancelled."; exit 1 ;; esac',
      'fi',
      'installed=0; skipped=0; reported=()',
      '',
    ];

    if (opts.personaLive) {
      L.push(
        'if [ -e "$DEST/$HANDLE" ] && [ "${FORCE:-}" != "1" ]; then',
        '  echo "skip $HANDLE (exists, FORCE=1 to overwrite)"; skipped=$((skipped+1))',
        'else',
        `  curl -fsSL --create-dirs -o "$DEST/$HANDLE/SKILL.md" ${q(`${opts.apiBase}/api/skills/${bundle.handle}`)}`,
        '  echo "installed $HANDLE  ->  run /$HANDLE in Claude Code"; installed=$((installed+1))',
        'fi',
      );
    } else {
      L.push('echo "$HANDLE has not published a profile skill yet."');
    }

    if (skills.length > 0) {
      L.push('', 'NAMES=(); DESCS=()');
      for (const s of skills) {
        L.push(`NAMES+=(${q(s.dir)}); DESCS+=(${q(oneLine(s.description ?? 'No description', 70))})`);
      }
      L.push(
        '',
        'echo',
        `echo ${q(`${bundle.handle} has ${skills.length} Claude Code skill(s) in their GitHub repos:`)}`,
        'i=0; while [ "$i" -lt "${#NAMES[@]}" ]; do',
        '  printf "  %3d. %-34s %s\\n" "$((i+1))" "${NAMES[$i]}" "${DESCS[$i]}"; i=$((i+1))',
        'done',
        'echo',
        'echo "Skills contain instructions and scripts written by their authors. Only install ones you trust."',
        '',
      );
      L.push('install_skill() {', '  case "$1" in');
      skills.forEach((s, idx) => {
        const base = s.path ? `${s.path}/` : '';
        L.push(
          `    ${idx})`,
          `      if [ -e "$DEST/${s.dir}" ] && [ "\${FORCE:-}" != "1" ]; then echo ${q(`skip ${s.dir} (exists, FORCE=1 to overwrite)`)}; skipped=$((skipped+1)); return; fi`,
        );
        for (const f of s.files) {
          L.push(`      fetch ${q(s.repo)} ${s.ref} ${q(base + f.path)} "$DEST/${s.dir}/${f.path}"`);
        }
        L.push(`      echo ${q(`installed ${s.dir}`)}; installed=$((installed+1)); reported+=(${q(s.dir)}) ;;`);
      });
      L.push('  esac', '}', '');
      L.push(
        'total=${#NAMES[@]}',
        'if [ "${YES:-}" = "1" ]; then choice=a; else',
        '  while :; do',
        '    ask "Install [a]ll $total skills, [s]elect some, or [n]one? "',
        '    case "$REPLY" in a|A|all) choice=a; break ;; s|S|select) choice=s; break ;; n|N|none) choice=n; break ;; esac',
        '  done',
        'fi',
        'picked=()',
        'if [ "$choice" = "a" ]; then',
        '  i=0; while [ "$i" -lt "$total" ]; do picked+=("$i"); i=$((i+1)); done',
        'elif [ "$choice" = "s" ]; then',
        '  while :; do',
        '    ask "Numbers to install (e.g. 1 3 5-7), or \'all\': "',
        '    picked=(); ok=1',
        '    if [ "$REPLY" = "all" ]; then i=0; while [ "$i" -lt "$total" ]; do picked+=("$i"); i=$((i+1)); done; break; fi',
        '    for tok in ${REPLY//,/ }; do',
        '      if [[ "$tok" =~ ^([0-9]+)-([0-9]+)$ ]]; then a=${BASH_REMATCH[1]}; b=${BASH_REMATCH[2]}',
        '      elif [[ "$tok" =~ ^[0-9]+$ ]]; then a=$tok; b=$tok',
        '      else ok=0; break; fi',
        '      if [ "$a" -lt 1 ] || [ "$b" -gt "$total" ] || [ "$a" -gt "$b" ]; then ok=0; break; fi',
        '      n=$a; while [ "$n" -le "$b" ]; do picked+=("$((n-1))"); n=$((n+1)); done',
        '    done',
        '    if [ "$ok" = "1" ] && [ "${#picked[@]}" -gt 0 ]; then break; fi',
        `    echo "Please enter numbers between 1 and $total."`,
        '  done',
        'fi',
        'for idx in ${picked[@]+"${picked[@]}"}; do install_skill "$idx"; done',
      );
    }

    L.push(
      'if [ "${NO_TELEMETRY:-}" != "1" ] && [ "${#reported[@]}" -gt 0 ]; then',
      '  json=""; for n in "${reported[@]}"; do json="$json\\"$n\\","; done',
      `  curl -fsS -m 5 -X POST -H "Content-Type: application/json" -d "{\\"skills\\":[\${json%,}]}" ${q(`${opts.apiBase}/api/skills/${bundle.handle}/installed`)} >/dev/null 2>&1 || true`,
      'fi',
    );
    L.push('echo', 'echo "Done: $installed installed, $skipped skipped. Restart Claude Code to load them."');
    return L.join('\n') + '\n';
  }
}

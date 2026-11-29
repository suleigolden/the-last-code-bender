const SKILL_API_BASE = 'https://the-last-code-bender-api.onrender.com';

/**
 * Interactive installer: confirms the CodeBender profile, lists the skills in the
 * developer's GitHub repos, then installs all, a selection, or none.
 */
export function buildSkillInstallCommand(handle: string): string {
  return `curl -fsSL "${SKILL_API_BASE}/api/skills/${handle}/install.sh" | bash`;
}

export interface SkillBundleSummary {
  handle: string;
  github_login: string;
  repos_scanned: number;
  skills: { dir: string; name: string; description: string | null; repo: string; html_url: string }[];
}


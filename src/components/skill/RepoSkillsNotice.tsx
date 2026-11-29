import { Package } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useSkillBundle } from '@/hooks/useSkillBundle';

/** Tells developers that installing their CodeBender can bring all their public GitHub skills along. */
export function RepoSkillsNotice({ handle }: { handle: string }) {
  const { data } = useSkillBundle(handle);
  const count = data?.skills.length;

  return (
    <Card className="bg-ide-sidebar border-border">
      <CardContent className="flex gap-3 p-4 sm:p-5">
        <Package className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div className="space-y-1.5">
          <p className="font-mono text-sm font-semibold text-foreground">One install. All your skills.</p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            When someone installs your CodeBender, they can add every Claude skill from your public GitHub repos
            in one go. No more installing them one by one.
          </p>
          <p className="font-mono text-xs text-foreground">
            {count === undefined
              ? 'Checking your repos…'
              : count > 0
                ? `We found ${count} skill${count === 1 ? '' : 's'} in your public repos.`
                : 'No skills found yet. Add a SKILL.md to a public repo and it will show up here.'}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

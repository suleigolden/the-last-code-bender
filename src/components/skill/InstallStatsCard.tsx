import { Download, Package, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useInstallStats } from '@/hooks/useInstallStats';

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-lg sm:text-2xl font-bold text-foreground tabular-nums">{value.toLocaleString()}</p>
      <p className="font-mono text-[12px] text-muted-foreground">{label}</p>
    </div>
  );
}

export function InstallStatsCard({ handle }: { handle: string }) {
  const { data, isLoading, error } = useInstallStats(handle);

  return (
    <Card className="bg-ide-sidebar border-border">
      <CardContent className="space-y-4 p-4 sm:p-6">
        <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
          <Download className="h-3.5 w-3.5" />
          <span>{'// installs'}</span>
        </div>

        {isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : error || !data ? (
          <p className="font-mono text-xs text-muted-foreground">Install stats are unavailable right now.</p>
        ) : data.totals.installs === 0 ? (
          <p className="font-mono text-xs text-muted-foreground">
            No installs recorded yet. Publish your skill and share your install command from your profile.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Metric label="Total installs" value={data.totals.installs} />
              <Metric label="Unique installers" value={data.totals.unique_clients} />
              <Metric label="Last 7 days" value={data.last_7d} />
              <Metric label="Last 30 days" value={data.last_30d} />
            </div>

            <div>
              <p className="mb-1 font-mono text-[12px] text-muted-foreground">Installs per day, last 30 days</p>
              <div className="flex h-16 items-end gap-[2px]" role="img" aria-label="Installs per day for the last 30 days">
                {(() => {
                  const max = Math.max(1, ...data.daily.map((d) => d.installs));
                  return data.daily.map((d) => (
                    <div
                      key={d.date}
                      title={`${d.date}: ${d.installs}`}
                      className="flex-1 rounded-sm bg-primary/70"
                      style={{ height: `${Math.max(d.installs ? 8 : 2, (d.installs / max) * 100)}%`, opacity: d.installs ? 1 : 0.25 }}
                    />
                  ));
                })()}
              </div>
            </div>

            <div className="space-y-1">
              <p className="font-mono text-[12px] text-muted-foreground">By skill</p>
              {data.per_skill.slice(0, 8).map((s) => (
                <div key={`${s.source}:${s.skill}`} className="flex items-center gap-2 font-mono text-xs">
                  {s.source === 'profile' ? (
                    <Users className="h-3 w-3 shrink-0 text-primary" />
                  ) : (
                    <Package className="h-3 w-3 shrink-0 text-muted-foreground" />
                  )}
                  <span className="min-w-0 flex-1 truncate text-foreground">
                    {s.source === 'profile' ? `${handle} (profile)` : s.skill}
                  </span>
                  <span className="tabular-nums text-foreground">{s.installs}</span>
                  <span className="w-20 text-right tabular-nums text-muted-foreground">{s.unique_clients} unique</span>
                </div>
              ))}
            </div>
            <p className="font-mono text-[11px] text-muted-foreground">
              Counts one install per person per skill per 24 hours. Installers can opt out of repo-skill counts.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

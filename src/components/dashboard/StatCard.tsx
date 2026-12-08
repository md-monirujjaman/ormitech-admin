import { Activity, ArrowDown, ArrowRight, ArrowUp, Building2, Coins, MessageSquare, Network, Server, UserCheck, Users, Wallet, type LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { DashboardStat } from '@/types/admin';

const DIRECTION_ICON = { up: ArrowUp, down: ArrowDown, flat: ArrowRight } as const;

/** One icon per known stat; anything else gets the generic activity icon. Purely decorative. */
const STAT_ICONS: Record<string, LucideIcon> = {
  'total-organizations': Building2,
  'active-organizations': Network,
  'total-users': Users,
  'total-conversations': MessageSquare,
  'total-customers': UserCheck,
  'active-subscriptions': Coins,
  'monthly-revenue': Wallet,
  'messages-today': MessageSquare,
  'ai-conversations': MessageSquare,
  'api-requests': Server,
};

export function StatCard({ stat }: { stat: DashboardStat }) {
  const DirectionIcon = stat.change ? DIRECTION_ICON[stat.change.direction] : null;
  const Icon = STAT_ICONS[stat.id] ?? Activity;

  return (
    <Card className="relative overflow-hidden p-5">
      {/* A large, faint copy of the icon behind the numbers. */}
      <Icon aria-hidden className="pointer-events-none absolute -bottom-3 -right-2 size-24 text-primary opacity-[0.08]" strokeWidth={1.25} />
      <div className="relative flex items-center gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/30 shadow-[0_0_22px_-6px_color-mix(in_srgb,var(--primary)_70%,transparent)]">
          <Icon className="size-6" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-muted-foreground">{stat.label}</p>
          <p className="text-3xl font-semibold tracking-tight text-foreground">{stat.value}</p>
          {stat.change && DirectionIcon && (
            <span
              title={stat.change.label}
              className={cn(
                'mt-0.5 flex items-center gap-0.5 text-xs font-medium',
                stat.change.direction === 'up' && 'text-success',
                stat.change.direction === 'down' && 'text-destructive',
                stat.change.direction === 'flat' && 'text-muted-foreground',
              )}
            >
              <DirectionIcon className="size-3" aria-hidden />
              {stat.change.value}
            </span>
          )}
          {stat.detail && <p className="mt-0.5 text-xs text-muted-foreground">{stat.detail}</p>}
        </div>
      </div>
    </Card>
  );
}

import { NavLink } from 'react-router-dom';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { hasNestedNavItem } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import type { NavItem as NavItemType } from '@/types/navigation';

export function NavItem({ item, collapsed, onNavigate }: { item: NavItemType; collapsed?: boolean; onNavigate?: () => void }) {
  const link = (
    <NavLink
      to={item.href}
      end={hasNestedNavItem(item.href)}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'group flex items-center gap-3 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
          'text-sidebar-foreground/70 hover:bg-white/10 hover:text-sidebar-accent-foreground',
          isActive && 'bg-sidebar-primary text-sidebar-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_8px_22px_-8px_color-mix(in_srgb,var(--sidebar-primary)_85%,transparent)] hover:bg-sidebar-primary/90 hover:text-sidebar-primary-foreground',
          item.soon && 'opacity-65',
          collapsed && 'justify-center px-2',
        )
      }
    >
      {({ isActive }) => (
        <>
          <item.icon className="size-4 shrink-0" aria-hidden />
          {!collapsed && <span className="min-w-0 truncate">{item.label}</span>}
          {!collapsed && item.badge && (
            <span className={cn('ml-auto shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold', isActive ? 'bg-white/20 text-white' : item.soon ? 'bg-white/10 text-sidebar-foreground/70' : 'bg-sidebar-primary/15 text-sidebar-primary')}>{item.badge}</span>
          )}
        </>
      )}
    </NavLink>
  );

  if (!collapsed) return link;

  return (
    <Tooltip delayDuration={200}>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  );
}

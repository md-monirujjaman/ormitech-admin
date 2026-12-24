import { ChevronDown } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { usePermissions } from '@/hooks/usePermissions';
import { useAuthStore } from '@/store/authStore';
import { useUIStore } from '@/store/uiStore';
import { NavItem } from '@/components/navigation/NavItem';
import { findNavMatch, navDestinations } from '@/lib/navigation';
import { cn } from '@/lib/utils';
import type { NavSection as NavSectionType } from '@/types/navigation';

export function NavSection({ section, collapsed, onNavigate }: { section: NavSectionType; collapsed?: boolean; onNavigate?: () => void }) {
  const { can } = usePermissions();
  const { pathname } = useLocation();
  const folded = useUIStore((state) => state.collapsedSections.includes(section.label));
  const toggleSection = useUIStore((state) => state.toggleSection);
  // A moderator has Fast Support and nothing else: the links that need no permission (the dashboard) are not for them either.
  const moderator = useAuthStore((state) => state.admin?.roles.includes('MODERATOR') ?? false);
  // In the narrow icon-only sidebar the entries that are not built yet would only be noise.
  const visibleItems = section.items.flatMap((item) => {
    if (collapsed && item.soon) return [];
    const first = navDestinations(item).find((page) => can(page.permission) && (!moderator || page.permission !== undefined));
    return first ? [{ item, href: first.href }] : [];
  });

  if (visibleItems.length === 0) return null;

  // The section holding the page being looked at is always open, so the active entry is never hidden.
  const current = findNavMatch(pathname)?.item;
  const holdsCurrentPage = visibleItems.some(({ item }) => item === current);
  const open = collapsed || !folded || holdsCurrentPage;

  return (
    <div className="space-y-1">
      {!collapsed && (
        <button
          type="button"
          onClick={() => toggleSection(section.label)}
          aria-expanded={open}
          className="flex w-full items-center justify-between rounded-md px-2.5 pb-1 pt-3 text-left text-[11px] font-semibold uppercase tracking-wider text-sidebar-foreground/40 transition-colors hover:text-sidebar-foreground/70"
        >
          {section.label}
          <ChevronDown className={cn('size-3.5 transition-transform', !open && '-rotate-90')} aria-hidden />
        </button>
      )}
      {open && (
        <div className={cn('space-y-0.5', collapsed && 'pt-3')}>
          {visibleItems.map(({ item, href }) => (
            <NavItem key={item.label} item={item} href={href} isActive={item === current} collapsed={collapsed} onNavigate={onNavigate} />
          ))}
        </div>
      )}
    </div>
  );
}

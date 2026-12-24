import { Link, useLocation } from 'react-router-dom';
import { usePermissions } from '@/hooks/usePermissions';
import { findNavMatch } from '@/lib/navigation';
import { cn } from '@/lib/utils';

/**
 * The tabs of a sidebar entry that groups several pages. They are links, because every tab is a page with its own address. Nothing is shown on a
 * detail page (one conversation, one article), or when the administrator may open only one of the tabs.
 */
export function HubTabs() {
  const { pathname } = useLocation();
  const { can } = usePermissions();
  const match = findNavMatch(pathname);
  if (!match?.item.tabs || match.tab.href !== pathname.replace(/\/+$/, '')) return null;

  const tabs = match.item.tabs.filter((tab) => can(tab.permission));
  if (tabs.length < 2) return null;

  return (
    <nav aria-label={`${match.item.label} pages`} className="mb-6 flex w-full items-center gap-1 overflow-x-auto border-b border-border/60">
      {tabs.map((tab) => {
        const active = tab === match.tab;
        return (
          <Link
            key={tab.href}
            to={tab.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors',
              'hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
              active && 'border-primary text-foreground',
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

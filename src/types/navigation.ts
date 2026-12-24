import type { LucideIcon } from 'lucide-react';
import type { Permission } from './auth';

/** One page of a sidebar entry that groups several. */
export interface NavTab {
  label: string;
  href: string;
  /** The tab is hidden when the admin lacks this permission; the page's route checks it as well. */
  permission?: Permission;
}

interface NavItemBase {
  label: string;
  icon: LucideIcon;
  badge?: string;
  /** Not built yet: shown with a "Soon" tag and opens a placeholder page. */
  soon?: boolean;
}

/** An entry is either one page, or a group of pages shown as tabs. */
export type NavItem = NavItemBase &
  (
    | {
        href: string;
        /** Hidden from the sidebar (not just disabled) when the admin lacks this permission. */
        permission?: Permission;
        tabs?: undefined;
      }
    | { tabs: NavTab[]; href?: undefined; permission?: undefined }
  );

export interface NavSection {
  label: string;
  items: NavItem[];
}

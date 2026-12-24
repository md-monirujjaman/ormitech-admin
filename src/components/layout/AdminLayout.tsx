import { Outlet, useLocation } from 'react-router-dom';
import { ROUTES } from '@/lib/constants';
import { MobileSidebar } from '@/components/layout/MobileSidebar';
import { Sidebar } from '@/components/layout/Sidebar';
import { SupportRealtime } from '@/features/fast-support/SupportRealtime';
import { Topbar } from '@/components/layout/Topbar';
import { HubTabs } from '@/components/navigation/HubTabs';

export function AdminLayout() {
  // The documentation and pricing editors use the full width: the form and its live preview sit side by side.
  const { pathname } = useLocation();
  const wide = [ROUTES.docs, ROUTES.pricing].some((route) => pathname === route || pathname.startsWith(`${route}/`));
  return (
    <SupportRealtime>
    <div className="glass-app flex min-h-svh">
      <Sidebar />
      <MobileSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 px-4 py-6 lg:px-6 lg:py-8">
          <div className={`mx-auto w-full ${wide ? 'max-w-[120rem]' : 'max-w-7xl'}`}>
            <HubTabs />
            <Outlet />
          </div>
        </main>
      </div>
    </div>
    </SupportRealtime>
  );
}

import { Plug } from 'lucide-react';
import { useState } from 'react';
import { isMockDataSource } from '@/api/dataSource';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { DashboardTab } from '../components/DashboardTab';
import { FilterBar } from '../components/FilterBar';
import { blankDraft, periodToFilters, type FilterDraft } from '../period';
import type { Filters } from '../types';

/** What AI cost and what the wallets hold, platform-wide. The wallets themselves, and the rules behind them, are on the Credits page. */
export default function CreditUsagePage() {
  const [draft, setDraft] = useState<FilterDraft>(blankDraft);
  const [filters, setFilters] = useState<Filters>(() => periodToFilters(draft));

  return (
    <div className="space-y-6">
      <PageHeader title="Credit Usage" description="What the AI cost and what was charged in credits, for the chosen dates." showMockNotice={false} />
      {isMockDataSource ? (
        <EmptyState icon={Plug} title="This page needs the live API" description="The credit system holds real platform finance, so nothing is shown from mock data. Set VITE_ADMIN_DATA_SOURCE=api and sign in to a real super admin account." />
      ) : (
        <>
          <FilterBar
            key={JSON.stringify(draft)}
            initial={draft}
            onApply={(next, nextDraft) => {
              setFilters(next);
              setDraft(nextDraft);
            }}
          />
          <DashboardTab filters={filters} />
        </>
      )}
    </div>
  );
}

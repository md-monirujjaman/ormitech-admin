import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { PlanAndFeaturesPanel } from '@/features/addons/components/PlanAndFeaturesPanel';
import { useUserSubscription } from '@/features/addons/hooks';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { ROUTES } from '@/lib/constants';

/** One user's page: their plan and add-ons. The only place a plan is set. */
export default function UserPlanPage() {
  const { userId = '' } = useParams();
  const { can } = usePermissions();
  const query = useUserSubscription(userId);
  const data = query.data;

  return (
    <div className="space-y-6">
      <Link to={ROUTES.users} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Users
      </Link>
      <PageHeader title={data ? `${data.user.name} · Plan & features` : 'Plan & features'} description={data ? data.user.email : undefined} showMockNotice={false} />
      {query.isError && !data ? (
        <ErrorState title="Couldn't load this user's plan" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <PlanAndFeaturesPanel subscription={data} canWrite={can('users.write')} />
      )}
    </div>
  );
}

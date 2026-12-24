import { PageHeader } from '@/components/shared/PageHeader';
import { usePermissions } from '@/hooks/usePermissions';
import { DeliveryTab } from '../components/DeliveryTab';
import { TemplatesTab } from '../components/TemplatesTab';

/**
 * Email Management (Messaging → Templates and Delivery): the platform's email templates (each one is the whole email: header, body, footer and CSS) and a log of what was delivered. All of it is
 * the ormitech-api `/admin/email` service, which only super admins may use; this screen hides what a role cannot do and the API refuses it.
 */
export default function EmailPage({ view }: { view: 'templates' | 'delivery' }) {
  const { can } = usePermissions();
  const canWrite = can('email.write');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Email"
        description="Write and preview the emails customers receive, in full HTML and CSS, and see what was delivered."
        showMockNotice={false}
      />
      {view === 'templates' ? <TemplatesTab canWrite={canWrite} /> : <DeliveryTab canWrite={canWrite} />}
    </div>
  );
}

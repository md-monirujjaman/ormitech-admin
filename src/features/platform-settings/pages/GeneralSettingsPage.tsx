import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { useGeneralSettings, useSaveSetting } from '../hooks';
import type { PlatformSetting } from '../types';

const PLACEHOLDERS: Record<string, string> = {
  'platform.support_email': 'support@example.com',
  'platform.status_page_url': 'https://status.example.com',
  'platform.default_timezone': 'Asia/Dhaka',
  'platform.default_currency': 'BDT',
};

/**
 * The platform's own details: name, support address, status page, and the default timezone and currency. Saved one setting at a time; the API checks
 * each value again and says what is wrong with one it refuses. The public ones are served at /system/platform for the other apps to read.
 */
export default function GeneralSettingsPage() {
  const { can } = usePermissions();
  const canWrite = can('settings.write');
  const query = useGeneralSettings();
  const save = useSaveSetting();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const settings = query.data;
  useEffect(() => {
    if (settings) setDraft(Object.fromEntries(settings.map((setting) => [setting.key, String(setting.value)])));
  }, [settings]);

  const changed = (settings ?? []).filter((setting) => draft[setting.key] !== undefined && draft[setting.key] !== String(setting.value));

  async function saveAll(): Promise<void> {
    setErrors({});
    setSavedAt(null);
    const failed: Record<string, string> = {};
    for (const setting of changed) {
      try {
        await save.mutateAsync({ key: setting.key, value: draft[setting.key]! });
      } catch (error) {
        failed[setting.key] = apiErrorMessage(error, 'That value could not be saved.');
      }
    }
    setErrors(failed);
    if (Object.keys(failed).length === 0) setSavedAt(Date.now());
  }

  const field = (setting: PlatformSetting) => (
    <div key={setting.key} className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor={setting.key}>{setting.label}</Label>
        <Badge variant={setting.isCustom ? 'default' : 'outline'}>{setting.isCustom ? 'Customised' : 'Default'}</Badge>
      </div>
      <Input
        id={setting.key}
        value={draft[setting.key] ?? ''}
        disabled={!canWrite}
        placeholder={PLACEHOLDERS[setting.key]}
        aria-invalid={errors[setting.key] ? true : undefined}
        onChange={(event) => setDraft((current) => ({ ...current, [setting.key]: event.target.value }))}
      />
      <p className="text-xs text-muted-foreground">{setting.description}</p>
      {errors[setting.key] && <p className="text-xs text-destructive">{errors[setting.key]}</p>}
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="General Settings" description="The platform's name, contact details and defaults." showMockNotice={false} />

      {query.isError ? (
        <ErrorState title="Couldn't load the settings" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !settings ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <Card className="max-w-2xl space-y-5 p-5">
          {settings.map(field)}
          {canWrite ? (
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
              <Button disabled={changed.length === 0 || save.isPending} onClick={() => void saveAll()}>
                {save.isPending ? 'Saving…' : changed.length > 1 ? `Save ${changed.length} changes` : 'Save changes'}
              </Button>
              {changed.length > 0 && !save.isPending && (
                <Button variant="ghost" onClick={() => setDraft(Object.fromEntries(settings.map((setting) => [setting.key, String(setting.value)])))}>
                  Discard
                </Button>
              )}
              {savedAt !== null && changed.length === 0 && <span className="text-sm text-success">Saved.</span>}
            </div>
          ) : (
            <p className="border-t border-border pt-4 text-xs text-muted-foreground">You can view these settings but not change them.</p>
          )}
        </Card>
      )}
    </div>
  );
}

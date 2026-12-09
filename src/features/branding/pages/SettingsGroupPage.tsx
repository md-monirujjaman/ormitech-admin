import { useEffect, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
import { brandingApi, type Group, type GroupSetting } from '../api';

interface Props {
  group: Group;
  title: string;
  description: string;
  /** Rendered under the form with the values as they stand on screen, e.g. a live preview. */
  extra?: (values: Record<string, string>) => ReactNode;
}

/** One group of platform settings, saved one by one: the API validates each value and says what is wrong with one it refuses. */
export default function SettingsGroupPage({ group, title, description, extra }: Props) {
  const { can } = usePermissions();
  const canWrite = can('settings.write');
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['platform-settings', group], queryFn: () => brandingApi.list(group) });
  const save = useMutation({ mutationFn: ({ key, value }: { key: string; value: string | boolean }) => brandingApi.save(key, value), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['platform-settings', group] }) });
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const settings = query.data;

  useEffect(() => {
    if (settings) setDraft(Object.fromEntries(settings.map((setting) => [setting.key, String(setting.value)])));
  }, [settings]);

  const changed = (settings ?? []).filter((setting) => draft[setting.key] !== undefined && draft[setting.key] !== String(setting.value));

  async function saveAll(): Promise<void> {
    setErrors({});
    setSaved(false);
    const failed: Record<string, string> = {};
    for (const setting of changed) {
      const raw = draft[setting.key]!;
      try {
        await save.mutateAsync({ key: setting.key, value: setting.type === 'boolean' ? raw === 'true' : raw });
      } catch (error) {
        failed[setting.key] = apiErrorMessage(error, 'That value could not be saved.');
      }
    }
    setErrors(failed);
    if (Object.keys(failed).length === 0) setSaved(true);
  }

  const field = (setting: GroupSetting) => (
    <div key={setting.key} className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor={setting.key}>{setting.label}</Label>
        <Badge variant={setting.isCustom ? 'default' : 'outline'}>{setting.isCustom ? 'Customised' : 'Default'}</Badge>
      </div>
      {setting.type === 'boolean' ? (
        <label className="flex items-center gap-2 text-sm">
          <input id={setting.key} type="checkbox" checked={draft[setting.key] === 'true'} disabled={!canWrite} onChange={(event) => setDraft((current) => ({ ...current, [setting.key]: String(event.target.checked) }))} />
          On
        </label>
      ) : (
        <Input id={setting.key} value={draft[setting.key] ?? ''} disabled={!canWrite} aria-invalid={errors[setting.key] ? true : undefined} onChange={(event) => setDraft((current) => ({ ...current, [setting.key]: event.target.value }))} />
      )}
      <p className="text-xs text-muted-foreground">{setting.description}</p>
      {errors[setting.key] && <p role="alert" className="text-xs text-destructive">{errors[setting.key]}</p>}
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader title={title} description={description} showMockNotice={false} />
      {query.isError ? (
        <ErrorState title="Couldn't load the settings" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !settings ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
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
                {saved && changed.length === 0 && <span className="text-sm text-success">Saved.</span>}
              </div>
            ) : (
              <p className="border-t border-border pt-4 text-xs text-muted-foreground">You can view these settings but not change them.</p>
            )}
          </Card>
          {extra?.(draft)}
        </>
      )}
    </div>
  );
}

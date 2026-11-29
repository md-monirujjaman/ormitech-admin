import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { LimitField } from '@/components/shared/LimitField';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { aiConfigurationSchema, type AiConfigurationFormValues } from '@/features/organizations/schemas';
import type { ResolvedEntitlements } from '@/types/entitlements';
import type { Organization } from '@/types/organization';

const ORIGIN_LABELS: Record<string, string> = {
  business_information: 'Business information',
  rules_digest: 'Rules found in a long business information (automatic)',
  product_pdf: 'Product PDF',
  file_manager: 'File Manager document',
  lesson: 'Taught in AI Train',
  document: 'Uploaded document',
};
const originLabel = (source: Organization['ai']['knowledgeSources'][number]): string => (source.origin ? ORIGIN_LABELS[source.origin] ?? source.origin : source.type);

/** "12 sources: 9 ready, 2 off, 1 failed" so a long list can be read at a glance. */
function summarizeSources(sources: Organization['ai']['knowledgeSources']): string {
  const count = (status: string) => sources.filter((source) => source.status === status).length;
  const parts = [`${count('ready')} ready`, `${count('disabled')} off`, `${count('failed')} failed`, `${count('pending')} waiting`].filter((part) => !part.startsWith('0 '));
  return `${sources.length} source${sources.length === 1 ? '' : 's'}${parts.length > 0 ? `: ${parts.join(', ')}` : ''}`;
}

export function AiTab({
  organization,
  resolved,
  canWrite,
  isPending,
  onSave,
}: {
  organization: Organization;
  resolved: ResolvedEntitlements;
  canWrite: boolean;
  isPending: boolean;
  onSave: (configuration: Organization['ai']) => void;
}) {
  const aiEntitled = resolved.features.ai_bot?.enabled ?? false;
  const advancedEntitled = resolved.features.advanced_ai?.enabled ?? false;
  const handoverEntitled = resolved.features.human_handover?.enabled ?? false;

  const form = useForm<AiConfigurationFormValues>({
    resolver: zodResolver(aiConfigurationSchema),
    defaultValues: {
      aiEnabled: organization.ai.aiEnabled,
      aiBotEnabled: organization.ai.aiBotEnabled,
      humanHandoverEnabled: organization.ai.humanHandoverEnabled,
      conversationLimit: organization.ai.conversationLimit,
      messageLimit: organization.ai.messageLimit,
      model: organization.ai.model,
      systemPrompt: organization.ai.systemPrompt,
      imageReadEnabled: organization.ai.imageReadEnabled,
      voiceEnabled: organization.ai.voiceEnabled,
      commentReplyEnabled: organization.ai.commentReplyEnabled,
      followUpEnabled: organization.ai.followUpEnabled,
      followUpDelayMinutes: organization.ai.followUpDelayMinutes,
      linkReadEnabled: organization.ai.linkReadEnabled,
    },
  });

  const { control, register, handleSubmit, reset, formState } = form;

  useEffect(() => {
    reset({
      aiEnabled: organization.ai.aiEnabled,
      aiBotEnabled: organization.ai.aiBotEnabled,
      humanHandoverEnabled: organization.ai.humanHandoverEnabled,
      conversationLimit: organization.ai.conversationLimit,
      messageLimit: organization.ai.messageLimit,
      model: organization.ai.model,
      systemPrompt: organization.ai.systemPrompt,
      imageReadEnabled: organization.ai.imageReadEnabled,
      voiceEnabled: organization.ai.voiceEnabled,
      commentReplyEnabled: organization.ai.commentReplyEnabled,
      followUpEnabled: organization.ai.followUpEnabled,
      followUpDelayMinutes: organization.ai.followUpDelayMinutes,
      linkReadEnabled: organization.ai.linkReadEnabled,
    });
  }, [organization.ai, reset]);

  const disabled = !canWrite || isPending;

  function submit(values: AiConfigurationFormValues) {
    onSave({ ...organization.ai, ...values, updatedAt: new Date().toISOString() });
  }

  return (
    <form className="grid gap-4 xl:grid-cols-2" onSubmit={handleSubmit(submit)}>
      <div className="space-y-4">
        {!aiEntitled && (
          <p className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-foreground">
            This organization&apos;s plan doesn&apos;t include the AI Bot feature. Settings below can still be prepared, but enable the feature on
            the Features tab before AI will run for this tenant.
          </p>
        )}

        <Card>
          <CardHeader>
            <CardTitle>AI settings</CardTitle>
            <CardDescription>What AI is allowed to do for this organization.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <ToggleField control={control} name="aiEnabled" label="AI enabled" description="Master switch for every AI capability." disabled={disabled} />
            <ToggleField control={control} name="aiBotEnabled" label="AI bot enabled" description="Automated replies on enabled channels." disabled={disabled} />
            <ToggleField
              control={control}
              name="humanHandoverEnabled"
              label="Human handover"
              description="Let an AI conversation be escalated to a human agent."
              disabled={disabled || !handoverEntitled}
              badge={!handoverEntitled ? <Badge variant="outline">Not in plan</Badge> : undefined}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>AI limits</CardTitle>
            <CardDescription>Caps ormitech-api will enforce once AI runs for this tenant.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Label htmlFor="ai-conversation-limit">AI conversation limit</Label>
              <Controller
                control={control}
                name="conversationLimit"
                render={({ field }) => <LimitField id="ai-conversation-limit" value={field.value} onChange={field.onChange} disabled={disabled} />}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Label htmlFor="ai-message-limit">AI message limit</Label>
              <Controller
                control={control}
                name="messageLimit"
                render={({ field }) => <LimitField id="ai-message-limit" value={field.value} onChange={field.onChange} disabled={disabled} />}
              />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>AI feature controls</CardTitle>
            <CardDescription>Enable or disable individual AI capabilities for this organization.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <ToggleField control={control} name="imageReadEnabled" label="Image reading" description="AI can read and analyze images sent by customers." disabled={disabled} />
            <ToggleField control={control} name="voiceEnabled" label="Voice messages" description="AI can process and respond to voice messages." disabled={disabled} />
            <ToggleField control={control} name="commentReplyEnabled" label="Comment replies" description="AI can reply to Facebook/Instagram comments." disabled={disabled} />
            <ToggleField control={control} name="linkReadEnabled" label="Link reading" description="AI can read and preview links shared by customers." disabled={disabled} />
            <ToggleField control={control} name="followUpEnabled" label="Follow-up messages" description="AI sends a follow-up when the customer reads but does not reply." disabled={disabled} />
            <div className="flex items-center justify-between gap-4 rounded-lg border border-border px-4 py-3">
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-medium text-foreground">Follow-up delay</p>
                <p className="text-xs text-muted-foreground">Minutes to wait before sending a follow-up (1–1440).</p>
              </div>
              <Controller
                control={control}
                name="followUpDelayMinutes"
                render={({ field }) => (
                  <Input
                    type="number"
                    min={1}
                    max={1440}
                    className="w-24"
                    disabled={disabled}
                    value={field.value}
                    onChange={(e) => field.onChange(Number(e.target.value))}
                  />
                )}
              />
            </div>
            {formState.errors.followUpDelayMinutes && (
              <p className="text-xs text-destructive">{formState.errors.followUpDelayMinutes.message}</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Model & instructions</CardTitle>
            <CardDescription>
              The model that answers, and the instructions this workspace’s owner wrote (including what AI Train added). The platform’s own instructions sit above these under AI Gateway &amp; Models.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Answering model</Label>
              <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-foreground">
                {organization.ai.model ?? 'Not set'}
              </p>
              <p className="text-xs text-muted-foreground">
                The same for every workspace: it is the platform’s Model 1, chosen under AI Gateway &amp; Models. A workspace does not pick a model.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ai-prompt">Workspace instructions</Label>
              <Textarea id="ai-prompt" rows={6} disabled={disabled || !advancedEntitled} {...register('systemPrompt')} />
              {formState.errors.systemPrompt && <p className="text-xs text-destructive">{formState.errors.systemPrompt.message}</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Knowledge sources</CardTitle>
            <CardDescription>What the AI reads for this workspace, and whether the owner switched a file off. Read-only: the owner changes it in their dashboard.</CardDescription>
          </CardHeader>
          <CardContent>
            {organization.ai.knowledgeSources.length === 0 ? (
              <EmptyState className="border-0 py-8" title="No knowledge sources" description="This workspace has not given the AI any document, product PDF or long business information yet." />
            ) : (
              <>
                <p className="mb-3 text-xs text-muted-foreground">{summarizeSources(organization.ai.knowledgeSources)}</p>
                <ul className="space-y-2">
                  {organization.ai.knowledgeSources.map((source) => (
                    <li key={source.id} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm text-foreground">{source.label}</p>
                        <p className="text-xs text-muted-foreground">
                          {originLabel(source)}
                          {typeof source.chunkCount === 'number' && source.status !== 'failed' ? ` · ${source.chunkCount} piece${source.chunkCount === 1 ? '' : 's'}` : ''}
                        </p>
                      </div>
                      <Badge variant={source.status === 'ready' ? 'success' : source.status === 'failed' ? 'destructive' : source.status === 'disabled' ? 'secondary' : 'warning'}>
                        {source.status === 'disabled' ? 'Off' : source.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>

        {canWrite && (
          <div className="flex justify-end">
            <Button type="submit" disabled={disabled || !formState.isDirty}>
              {isPending ? 'Saving…' : 'Save AI settings'}
            </Button>
          </div>
        )}
      </div>
    </form>
  );
}

function ToggleField({
  control,
  name,
  label,
  description,
  disabled,
  badge,
}: {
  control: ReturnType<typeof useForm<AiConfigurationFormValues>>['control'];
  name: 'aiEnabled' | 'aiBotEnabled' | 'humanHandoverEnabled' | 'imageReadEnabled' | 'voiceEnabled' | 'commentReplyEnabled' | 'linkReadEnabled' | 'followUpEnabled';
  label: string;
  description: string;
  disabled: boolean;
  badge?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-border px-4 py-3">
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-foreground">{label}</p>
          {badge}
        </div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Controller
        control={control}
        name={name}
        render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} disabled={disabled} aria-label={label} />}
      />
    </div>
  );
}

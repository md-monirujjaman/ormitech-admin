import { TriangleAlert, Wand2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { LoadFailed } from '@/features/ai-catalog/components/LoadFailed';
import { apiErrorMessage } from '@/lib/apiError';
import { canonical, isDecimal, isZero, places, toUnits } from '../decimal';
import { effectiveCredits, rateFromCreditValue } from '../conversion';
import { useCreditSettings, useSaveConversion } from '../hooks';
import type { CreditSettings } from '../types';
import { Notice, Problem, type NoticeState } from './shared';

interface ConversionForm {
  rate: string;
  currency: string;
  markup: string;
}

const SUGGESTED_CURRENCY = 'USD';
const SUGGESTED_MARKUP = '20';

const formFrom = (settings: CreditSettings): ConversionForm => ({
  rate: settings.legacyConversion.creditsPerCostUnit ?? '',
  currency: settings.legacyConversion.costCurrency ?? '',
  markup: settings.legacyConversion.markupPercent ?? '',
});

const same = (a: ConversionForm, b: ConversionForm) => canonical(a.rate || null) === canonical(b.rate || null) && a.currency === b.currency && canonical(a.markup || null) === canonical(b.markup || null);

function validate(form: ConversionForm): Record<string, string> {
  const problems: Record<string, string> = {};
  if (!isDecimal(form.rate.trim()) || isZero(form.rate.trim())) problems.rate = 'A number above zero, such as 1000';
  else if (places(form.rate.trim()) > 8) problems.rate = 'At most 8 decimal places';
  else if ((form.rate.trim().split('.')[0] ?? '').replace(/^0+(?=\d)/, '').length > 16) problems.rate = 'Too large';
  if (!/^[A-Z]{3}$/.test(form.currency.trim())) problems.currency = 'A three-letter upper-case code, such as USD';
  if (!isDecimal(form.markup.trim())) problems.markup = 'A percentage such as 20 (0 means no markup)';
  else if (places(form.markup.trim()) > 4) problems.markup = 'At most 4 decimal places';
  else if (toUnits(form.markup.trim(), 4) > 10_000n * 10_000n) problems.markup = 'At most 10000';
  return problems;
}

/**
 * The credit conversion on the platform's credit policy: credits per one US dollar of provider cost BEFORE markup, the cost currency, and the
 * markup. A mode other than off needs all three (the database refuses it otherwise). The markup is added once, on top of the rate, so for a credit
 * worth $0.001 the rate is 1,000 and a 20% markup makes 1,200 credits per $1 of provider cost. Putting 1,200 in the rate AND 20 in the markup would
 * charge 1,440: the card shows the result so that cannot happen unseen.
 */
export function ConversionCard({ canWrite, onDirtyChange }: { canWrite: boolean; onDirtyChange: (dirty: boolean) => void }) {
  const query = useCreditSettings();
  const save = useSaveConversion();
  const [values, setValues] = useState<ConversionForm | null>(null);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<ConversionForm | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const loadedVersion = useRef<string | null>(null);
  const settings = query.data;

  const key = settings ? JSON.stringify(formFrom(settings)) : null;
  const dirty = Boolean(settings && values && !same(values, formFrom(settings)));
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);
  useEffect(() => {
    if (!settings) return;
    if (loadedVersion.current === null || (!dirty && loadedVersion.current !== key)) {
      setValues(formFrom(settings));
      loadedVersion.current = key;
    }
  }, [settings, key, dirty]);

  if (query.isError) return <LoadFailed error={query.error} what="the credit conversion" onRetry={() => void query.refetch()} />;
  if (query.isLoading || !settings || !values) return <Skeleton className="h-64 w-full" />;

  const saved = formFrom(settings);
  const creditValue = settings.financial.creditValueUsd;
  const matching = creditValue ? rateFromCreditValue(creditValue) : null;
  const set = <K extends keyof ConversionForm>(field: K, value: ConversionForm[K]) => setValues((current) => (current ? { ...current, [field]: value } : current));
  const effective = Object.keys(validate(values)).length === 0 ? effectiveCredits(values.rate.trim(), values.markup.trim()) : null;
  const doubled = matching && effective && values.currency.trim() === 'USD' && canonical(values.rate.trim()) !== canonical(matching) && canonical(values.markup.trim()) !== '0';

  const fillSuggested = () => {
    setValues({ rate: matching ?? '1000', currency: SUGGESTED_CURRENCY, markup: SUGGESTED_MARKUP });
    setProblems({});
  };
  const review = () => {
    const found = validate(values);
    setProblems(found);
    if (Object.keys(found).length === 0) setConfirm({ rate: values.rate.trim(), currency: values.currency.trim(), markup: values.markup.trim() });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Credit conversion</CardTitle>
        <CardDescription>
          How a provider cost becomes credits on the estimate path: credits = cost × rate × (1 + markup ÷ 100). The rate is credits per one unit of the cost currency <strong>before</strong> markup; the markup is added once, on top. A mode other than off cannot be switched on until all three are saved. This is only the estimate in the request list: customers are charged with their plan’s markup from the Budgets tab. Changes apply within about 15 seconds, with no deploy.
        </CardDescription>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={settings.legacyConversion.decided ? 'success' : 'warning'}>{settings.legacyConversion.decided ? 'Set' : 'Not set'}</Badge>
          {settings.legacyConversion.decided && <span className="text-xs text-muted-foreground">{settings.legacyConversion.consistency.detail}</span>}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Notice notice={notice} onDismiss={() => setNotice(null)} />
        <form
          className="space-y-4"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            save.reset();
            review();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="conv-rate">Rate (credits per 1 {values.currency || 'USD'})</Label>
                <span className="text-xs text-muted-foreground">Saved: {saved.rate ? <span className="font-mono">{saved.rate}</span> : <Badge variant="outline">Not set</Badge>}</span>
              </div>
              <Input id="conv-rate" value={values.rate} placeholder="e.g. 1000" disabled={!canWrite} autoComplete="off" inputMode="decimal" onChange={(event) => set('rate', event.target.value)} />
              <Problem>{problems.rate}</Problem>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="conv-currency">Currency of the provider cost</Label>
                <span className="text-xs text-muted-foreground">Saved: {saved.currency ? <span className="font-mono">{saved.currency}</span> : <Badge variant="outline">Not set</Badge>}</span>
              </div>
              <Input id="conv-currency" value={values.currency} placeholder="e.g. USD" maxLength={3} disabled={!canWrite} autoComplete="off" onChange={(event) => set('currency', event.target.value.toUpperCase())} />
              <Problem>{problems.currency}</Problem>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="conv-markup">Markup (%)</Label>
                <span className="text-xs text-muted-foreground">Saved: {saved.markup ? <span className="font-mono">{saved.markup}</span> : <Badge variant="outline">Not set</Badge>}</span>
              </div>
              <Input id="conv-markup" value={values.markup} placeholder="e.g. 20" disabled={!canWrite} autoComplete="off" inputMode="decimal" onChange={(event) => set('markup', event.target.value)} />
              <Problem>{problems.markup}</Problem>
            </div>
          </div>

          <p className="text-sm" aria-live="polite">
            {effective ? (
              <>
                Result: <strong className="tabular-nums">{effective}</strong> credits per 1 {values.currency.trim()} of provider cost ({values.rate.trim()} × (1 + {values.markup.trim()}% )).
              </>
            ) : (
              <span className="text-muted-foreground">Fill all three to see how many credits one unit of provider cost costs.</span>
            )}
          </p>
          {matching && (
            <p className="text-xs text-muted-foreground">
              The credit value saved above ($ {creditValue} per credit) matches a rate of <span className="font-mono">{matching}</span> credits per 1 USD (no markup in the rate).
            </p>
          )}
          {doubled && (
            <div role="status" className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-xs">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>The rate is not the one the credit value gives ({matching}). With a markup on top, customers would pay more than the markup says. Check that the markup is not counted twice.</span>
            </div>
          )}

          {canWrite && (
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={save.isPending || !dirty}>
                Review changes
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={fillSuggested}>
                <Wand2 className="mr-1 size-4" aria-hidden /> Fill USD, {SUGGESTED_MARKUP}% and the rate from the credit value
              </Button>
              {dirty && <span className="text-xs text-warning">Unsaved changes</span>}
              {dirty && (
                <Button type="button" variant="ghost" size="sm" onClick={() => { setValues(saved); setProblems({}); }}>
                  Discard
                </Button>
              )}
            </div>
          )}
        </form>
      </CardContent>

      {confirm && (
        <ConfirmDialog
          open
          onOpenChange={(open) => (open || save.isPending ? undefined : setConfirm(null))}
          title="Save the credit conversion?"
          description="Every workspace is converted with these values from the next request on (within about 15 seconds). Nothing already charged is changed."
          confirmLabel="Save conversion"
          isPending={save.isPending}
          onConfirm={() =>
            save.mutate(
              { creditsPerCostUnit: confirm.rate, costCurrency: confirm.currency, markupPercent: confirm.markup },
              {
                onSuccess: () => {
                  setConfirm(null);
                  setNotice({ message: 'The credit conversion was saved.', tone: 'success' });
                },
              },
            )
          }
        >
          <div className="space-y-1 text-sm">
            <p className="font-mono text-xs">rate: {saved.rate || 'not set'} → {confirm.rate}</p>
            <p className="font-mono text-xs">currency: {saved.currency || 'not set'} → {confirm.currency}</p>
            <p className="font-mono text-xs">markup: {saved.markup ? `${saved.markup}%` : 'not set'} → {confirm.markup}%</p>
            {save.error ? <Problem>{apiErrorMessage(save.error, 'The conversion could not be saved.')}</Problem> : null}
          </div>
        </ConfirmDialog>
      )}
    </Card>
  );
}

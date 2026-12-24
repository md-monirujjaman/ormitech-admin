import { Percent } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { formatWhen } from '@/features/announcements/schedule';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { GatewaysCard } from '@/features/credit-packs/components/GatewaysCard';
import { usePermissions } from '@/hooks/usePermissions';
import { apiErrorMessage } from '@/lib/apiError';
import { percentToRate, ratePercent } from '../format';
import { useBillingSettings, useSaveBillingSetting, useTaxCurrencyOverview } from '../hooks';

/**
 * Billing settings: the defaults that pre-fill a new invoice, what billing already uses, and which payment methods clients can use at checkout. OrmiTech does not
 * collect tax, so the default tax rate only fills in a form, and every invoice keeps the rate and currency it was made with. Saving a default never changes an invoice.
 */
export default function TaxCurrencyPage() {
  const { can } = usePermissions();
  const canWrite = can('settings.write');
  const settings = useBillingSettings();
  const overview = useTaxCurrencyOverview();
  const save = useSaveBillingSetting();
  const [currency, setCurrency] = useState('');
  const [percent, setPercent] = useState('');
  const [label, setLabel] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [gatewayError, setGatewayError] = useState<string | null>(null);

  const stored = (key: string) => String(settings.data?.find((setting) => setting.key === key)?.value ?? '');
  useEffect(() => {
    if (!settings.data) return;
    setCurrency(stored('billing.default_currency'));
    setPercent(String(Number((Number(stored('billing.default_tax_rate')) * 100).toFixed(2))));
    setLabel(stored('billing.tax_label'));
  }, [settings.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const rate = percentToRate(percent);
  const rateProblem = percent.trim() !== '' && rate === null ? 'Enter a percentage from 0 to 50, for example 5 or 7.5.' : null;
  const wanted: Array<[string, string | null, string]> = [
    ['billing.default_currency', currency.trim().toUpperCase(), stored('billing.default_currency')],
    ['billing.default_tax_rate', rate, stored('billing.default_tax_rate')],
    ['billing.tax_label', label.trim(), stored('billing.tax_label')],
  ];
  const changed = wanted.filter(([, value, current]) => value !== null && value !== current);

  async function saveAll(): Promise<void> {
    setErrors({});
    setSaved(false);
    const failed: Record<string, string> = {};
    for (const [key, value] of changed) {
      try {
        await save.mutateAsync({ key, value: value! });
      } catch (error) {
        failed[key] = apiErrorMessage(error, 'That value could not be saved.');
      }
    }
    setErrors(failed);
    if (Object.keys(failed).length === 0) setSaved(true);
  }

  const data = overview.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tax, Currency & Payment Methods"
        description="What a new invoice is pre-filled with, and the currencies and tax rates billing already uses. OrmiTech does not collect tax itself. The payment methods clients can use at checkout are at the end."
        showMockNotice={false}
      />

      {settings.isError && !settings.data ? (
        <ErrorState title="Couldn't load the billing defaults" description={apiErrorMessage(settings.error, 'The OrmiTech API refused the request.')} onRetry={() => settings.refetch()} />
      ) : !settings.data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Card className="max-w-2xl space-y-5 p-5">
          <h3 className="text-sm font-semibold">Defaults for a new invoice</h3>
          <p className="text-xs text-muted-foreground">These only fill in the New invoice form, and you can change them there. Saving them never changes an invoice that exists, and an invoice made through the API without a tax rate still has none.</p>
          <div className="space-y-1.5">
            <Label htmlFor="default-currency">Default currency</Label>
            <Input id="default-currency" className="w-32" maxLength={3} value={currency} disabled={!canWrite} onChange={(event) => setCurrency(event.target.value.toUpperCase())} />
            <p className="text-xs text-muted-foreground">One of the currencies listed below, and it must be enabled.</p>
            {errors['billing.default_currency'] && <p className="text-xs text-destructive">{errors['billing.default_currency']}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="default-tax">Default tax rate (%)</Label>
            <Input id="default-tax" className="w-32" inputMode="decimal" value={percent} disabled={!canWrite} aria-invalid={rateProblem ? true : undefined} onChange={(event) => setPercent(event.target.value)} />
            <p className="text-xs text-muted-foreground">0 means no tax. Stored as a fraction: 5 is saved as 0.05.</p>
            {(rateProblem || errors['billing.default_tax_rate']) && <p className="text-xs text-destructive">{rateProblem ?? errors['billing.default_tax_rate']}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tax-label">Tax name</Label>
            <Input id="tax-label" className="w-48" maxLength={24} value={label} disabled={!canWrite} onChange={(event) => setLabel(event.target.value)} />
            <p className="text-xs text-muted-foreground">For example VAT or GST.</p>
            {errors['billing.tax_label'] && <p className="text-xs text-destructive">{errors['billing.tax_label']}</p>}
          </div>
          {canWrite ? (
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
              <Button disabled={changed.length === 0 || rateProblem !== null || save.isPending} onClick={() => void saveAll()}>
                {save.isPending ? 'Saving…' : 'Save defaults'}
              </Button>
              {saved && changed.length === 0 && <span className="text-sm text-success">Saved.</span>}
            </div>
          ) : (
            <p className="border-t border-border pt-4 text-xs text-muted-foreground">You can view these defaults but not change them.</p>
          )}
        </Card>
      )}

      {overview.isError && !data ? (
        <ErrorState title="Couldn't load what billing uses" description={apiErrorMessage(overview.error, 'The OrmiTech API refused the request.')} onRetry={() => overview.refetch()} />
      ) : !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <Card className="space-y-3 p-5">
            <h3 className="text-sm font-semibold">Currencies</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Currency</TableHead>
                  <TableHead>Decimal places</TableHead>
                  <TableHead className="text-right">Plans</TableHead>
                  <TableHead className="text-right">Invoices</TableHead>
                  <TableHead className="text-right">Payments</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.currencies.map((row) => (
                  <TableRow key={row.code}>
                    <TableCell>
                      <span className="font-mono text-xs font-semibold">{row.code}</span> <span className="text-muted-foreground">{row.name}</span>
                    </TableCell>
                    <TableCell>{row.minorUnits}</TableCell>
                    <TableCell className="text-right">{row.plans}</TableCell>
                    <TableCell className="text-right">{row.invoices}</TableCell>
                    <TableCell className="text-right">{row.payments}</TableCell>
                    <TableCell>
                      <Badge variant={row.enabled ? 'success' : 'outline'}>{row.enabled ? 'Enabled' : 'Disabled'}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {data.unlisted.length > 0 && (
              <div role="alert" className="rounded-md border border-warning/50 bg-warning/10 p-3 text-sm">
                {data.unlisted.map((row) => row.code).join(', ')} {data.unlisted.length === 1 ? 'is' : 'are'} used by plans, invoices or payments but not in this list. Billing accepts any three-letter currency code, so nothing stopped it:{' '}
                {data.unlisted.map((row) => `${row.code} (${row.plans} plans, ${row.invoices} invoices, ${row.payments} payments)`).join('; ')}.
              </div>
            )}
            <p className="text-xs text-muted-foreground">This list is read-only here. Billing does not check it when a plan or invoice is made, so enabling or disabling a currency would change nothing; it is used for the default above.</p>
          </Card>

          <Card className="space-y-3 p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Percent className="size-4" aria-hidden /> Tax rates invoices were made with
            </h3>
            {data.taxRatesInUse.length === 0 ? (
              <p className="text-sm text-muted-foreground">No invoice has been made yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Rate</TableHead>
                    <TableHead className="text-right">Invoices</TableHead>
                    <TableHead className="text-right">Issued</TableHead>
                    <TableHead>Last issued</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.taxRatesInUse.map((row) => (
                    <TableRow key={row.rate}>
                      <TableCell>
                        {Number(row.rate) === 0 ? 'No tax' : ratePercent(row.rate)} <span className="font-mono text-xs text-muted-foreground">({Number(row.rate)})</span>
                      </TableCell>
                      <TableCell className="text-right">{row.invoices}</TableCell>
                      <TableCell className="text-right">{row.issued}</TableCell>
                      <TableCell>{row.lastIssuedAt ? formatWhen(row.lastIssuedAt) : '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            <p className="text-xs text-muted-foreground">Each invoice stores its own rate and the tax amount it was charged, so changing a default never restates one.</p>
          </Card>
        </>
      )}

      {gatewayError && <p role="alert" className="text-sm text-destructive">{gatewayError}</p>}
      <GatewaysCard canWrite={canWrite} onError={setGatewayError} />
    </div>
  );
}

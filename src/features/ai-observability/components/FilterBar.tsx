import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { KINDS, RANGES, STATUSES, type FilterState, type RangeValue } from '../filters';
import type { LogStatus, UsageKind } from '../types';

const SELECT = 'h-9 rounded-md border border-input bg-background px-3 text-sm';

/**
 * The filters shared by the two AI pages. Whatever is set is shown, and each narrowing filter can be cleared; the workspace filter is set by
 * clicking a workspace in a table, so it is shown as a chip rather than a picker of every workspace.
 */
export function FilterBar({
  state,
  onChange,
  organizationName,
  withStatus = false,
}: {
  state: FilterState;
  onChange: (next: FilterState) => void;
  organizationName?: string;
  withStatus?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filters">
      <select aria-label="Date range" className={SELECT} value={state.range} onChange={(event) => onChange({ ...state, range: event.target.value as RangeValue })}>
        {RANGES.map((range) => (
          <option key={range.value} value={range.value}>
            {range.label}
          </option>
        ))}
      </select>
      <select aria-label="Kind of request" className={SELECT} value={state.kind ?? ''} onChange={(event) => onChange({ ...state, kind: (event.target.value || undefined) as UsageKind | undefined })}>
        <option value="">All kinds</option>
        {KINDS.map((kind) => (
          <option key={kind.value} value={kind.value}>
            {kind.label}
          </option>
        ))}
      </select>
      {withStatus && (
        <select aria-label="Status" className={SELECT} value={state.status ?? ''} onChange={(event) => onChange({ ...state, status: (event.target.value || undefined) as LogStatus | undefined })}>
          <option value="">Any status</option>
          {STATUSES.map((status) => (
            <option key={status.value} value={status.value}>
              {status.label}
            </option>
          ))}
        </select>
      )}
      <Input
        aria-label="Model"
        className="h-9 w-56"
        placeholder="Model, for example vendor/model"
        value={state.model ?? ''}
        maxLength={100}
        onChange={(event) => onChange({ ...state, model: event.target.value.trim() || undefined })}
      />
      {state.organizationId && (
        <Button variant="outline" size="sm" onClick={() => onChange({ ...state, organizationId: undefined })}>
          Workspace: {organizationName ?? state.organizationId.slice(0, 8)}
          <X className="size-3.5" aria-hidden />
          <span className="sr-only">Clear the workspace filter</span>
        </Button>
      )}
    </div>
  );
}

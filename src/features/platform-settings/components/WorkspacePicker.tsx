import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useOrganizations } from '@/features/organizations/hooks';

const RESULTS = 6;

/** Finds workspaces by name for a flag, and shows the names behind the ids already chosen. The ids themselves stay the form's one value. */
export function WorkspacePicker({ ids, onChange }: { ids: string[]; onChange: (ids: string[]) => void }) {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  // Read once for the names of the ids already chosen, and searched on the server when something is typed.
  const known = useOrganizations({ page: 1, pageSize: 100 });
  const found = useOrganizations({ page: 1, pageSize: term ? RESULTS + ids.length : 100, ...(term ? { query: term } : {}) });
  const [picked, setPicked] = useState<Record<string, string>>({});
  const nameOf = (id: string) => picked[id] ?? known.data?.items.find((organization) => organization.id === id)?.name;
  const results = term ? (found.data?.items ?? []).filter((organization) => !ids.includes(organization.id)).slice(0, RESULTS) : [];

  return (
    <div className="space-y-2">
      <Input type="search" aria-label="Find a workspace by name" placeholder="Find a workspace by name" value={search} onChange={(event) => setSearch(event.target.value)} />
      {term && (
        <ul className="divide-y divide-border rounded-md border border-border" aria-label="Workspaces found">
          {results.map((organization) => (
            <li key={organization.id} className="flex items-center justify-between gap-2 px-3 py-1.5 text-sm">
              <span className="min-w-0 truncate">
                {organization.name} <span className="text-xs text-muted-foreground">{organization.slug}</span>
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={`Add ${organization.name}`}
                onClick={() => {
                  setPicked((current) => ({ ...current, [organization.id]: organization.name }));
                  onChange([...ids, organization.id]);
                  setSearch('');
                  setTerm('');
                }}
              >
                Add
              </Button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="px-3 py-1.5 text-xs text-muted-foreground">{found.isError ? 'Workspaces could not be searched.' : found.isFetching ? 'Searching…' : 'No other workspace matches.'}</li>
          )}
        </ul>
      )}
      {ids.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Chosen workspaces">
          {ids.map((id) => {
            const name = nameOf(id) ?? id;
            return (
              <li key={id} className="flex max-w-full items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs" title={id}>
                <span className="truncate">{name}</span>
                <button type="button" aria-label={`Remove ${name}`} className="shrink-0 rounded-sm hover:text-destructive" onClick={() => onChange(ids.filter((other) => other !== id))}>
                  <X className="size-3" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

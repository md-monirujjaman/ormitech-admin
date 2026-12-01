import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Pagination } from '@/components/shared/Pagination';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { apiErrorMessage } from '@/lib/apiError';
import { ROUTES } from '@/lib/constants';
import { usePlatformUsers } from '../hooks';

const PAGE_SIZE = 20;
const ALL = 'all';
/** Organizations shown per person before the rest fold into "+N more". */
const VISIBLE_MEMBERSHIPS = 3;

const formatDate = (value: string | null) => (value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'Never');

/**
 * Every person with a workspace login, across all organizations. Read-only: changing someone's role or access happens on their
 * organization's Users tab, which each organization name below links to.
 */
export default function UsersPage() {
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState<string>(ALL);
  const [page, setPage] = useState(1);

  // The list is searched on the server, so typing must not send a request per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const query = usePlatformUsers({ search: debounced || undefined, status: status === ALL ? undefined : (status as 'active' | 'disabled'), page, limit: PAGE_SIZE });
  const data = query.data;

  return (
    <div className="space-y-6">
      <PageHeader title="Platform Users" description="Everyone with a workspace login, across every organization. To change someone's access, open their organization. To change their plan, open Plan & features." showMockNotice={false} />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input className="pl-8" placeholder="Search by name or email" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search users" />
        </div>
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="disabled">Disabled</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {query.isError && !data ? (
        <ErrorState title="Couldn't load users" description={apiErrorMessage(query.error, 'The OrmiTech API refused the request.')} onRetry={() => query.refetch()} />
      ) : !data ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <EmptyState icon={Users} title="No users found" description={debounced || status !== ALL ? 'Nobody matches this search.' : 'Nobody has signed up yet.'} />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Person</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Workspaces</TableHead>
                <TableHead>Last active</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <div className="min-w-0">
                      <Link to={`${ROUTES.users}/${user.id}`} className="truncate font-medium text-foreground hover:underline">
                        {user.name}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={user.status === 'active' ? 'success' : 'secondary'}>{user.status}</Badge>
                  </TableCell>
                  <TableCell>
                    {user.memberships.length === 0 ? (
                      <span className="text-xs text-muted-foreground">None</span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {user.memberships.slice(0, VISIBLE_MEMBERSHIPS).map((membership) => (
                          <Link key={membership.organizationId} to={`${ROUTES.organizations}/${membership.organizationId}`} className="inline-flex">
                            <Badge variant="outline" className="gap-1 hover:border-primary hover:text-primary">
                              {membership.organizationName}
                              <span className="text-muted-foreground">· {membership.role}</span>
                            </Badge>
                          </Link>
                        ))}
                        {user.memberships.length > VISIBLE_MEMBERSHIPS && <span className="text-xs text-muted-foreground">+{user.memberships.length - VISIBLE_MEMBERSHIPS} more</span>}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(user.lastActiveAt)}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(user.createdAt)}</TableCell>
                  <TableCell className="whitespace-nowrap text-right">
                    <Link to={`${ROUTES.users}/${user.id}`} className="text-sm text-primary hover:underline" aria-label={`Plan and features of ${user.name}`}>
                      Plan &amp; features
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={data.meta.page} pageSize={data.meta.limit} total={data.meta.total} onPageChange={setPage} />
        </Card>
      )}
    </div>
  );
}

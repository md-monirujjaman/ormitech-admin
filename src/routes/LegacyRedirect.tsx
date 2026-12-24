import { Navigate, useLocation } from 'react-router-dom';
import { ROUTES } from '@/lib/constants';

/** Sends an address a page had before to the one it has now, keeping the rest of the path, the query and the hash. */
export function LegacyRedirect({ from, to }: { from: string; to: string }) {
  const { pathname, search, hash } = useLocation();
  return <Navigate to={{ pathname: `${to}${pathname.slice(from.length)}`, search, hash }} replace />;
}

/** `/email` was one page whose view was in the query (`?tab=delivery`); its two views are pages now. */
export function LegacyEmailRedirect() {
  const { search } = useLocation();
  return <Navigate to={new URLSearchParams(search).get('tab') === 'delivery' ? ROUTES.emailDelivery : ROUTES.email} replace />;
}

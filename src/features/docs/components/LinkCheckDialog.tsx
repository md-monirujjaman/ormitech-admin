import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { apiErrorMessage } from '@/lib/apiError';
import { useLinkCheck } from '../hooks';

/** Links into the docs that lead nowhere or to an unpublished page, and images that are gone. */
export function LinkCheckDialog({ open, onOpenChange, onOpenPage }: { open: boolean; onOpenChange: (open: boolean) => void; onOpenPage: (pageId: string) => void }) {
  const check = useLinkCheck(open);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Check links</DialogTitle>
          <DialogDescription>Links between documentation pages and their images. Links to other websites are not checked.</DialogDescription>
        </DialogHeader>
        {check.isFetching ? (
          <Skeleton className="h-24 w-full" />
        ) : check.isError ? (
          <p role="alert" className="text-sm text-destructive">{apiErrorMessage(check.error, 'The check could not be run.')}</p>
        ) : check.data?.length === 0 ? (
          <p className="text-sm text-muted-foreground">No broken links or missing images.</p>
        ) : (
          <ul className="space-y-3">
            {check.data?.map((page) => (
              <li key={page.pageId} className="rounded-md border border-border p-3">
                <button type="button" className="text-sm font-medium text-primary underline-offset-2 hover:underline" onClick={() => onOpenPage(page.pageId)}>
                  {page.title}
                </button>
                <p className="text-xs text-muted-foreground">{page.path}</p>
                <ul className="mt-1 space-y-0.5 text-xs">
                  {page.problems.map((problem) => (
                    <li key={problem.link}>
                      <code className="break-all">{problem.link}</code> — {problem.reason}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}

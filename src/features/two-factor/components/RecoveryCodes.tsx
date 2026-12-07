import { Check, Copy, Download } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

/**
 * The recovery codes, shown once. They are not stored in clear text anywhere, so this is the only time they can be read: the caller decides when to
 * stop showing them, and the "I have saved them" box is what lets the person move on.
 */
export function RecoveryCodes({ codes, onSaved, savedLabel = 'I have saved these codes' }: { codes: string[]; onSaved: () => void; savedLabel?: string }) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const text = codes.join('\n');

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([`OrmiTech admin recovery codes\nEach works once.\n\n${text}\n`], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ormitech-recovery-codes.txt';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div role="alert" className="rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-3 text-sm">
        <p className="font-medium">Save these recovery codes now.</p>
        <p className="mt-1 text-muted-foreground">
          If you lose your authenticator app, each code signs you in once. They are shown only this one time and cannot be read again; keep them somewhere other than your phone.
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-2 rounded-xl border bg-muted/40 p-4 font-mono text-sm" aria-label="Recovery codes">
        {codes.map((code) => (
          <li key={code} className="tabular-nums">
            {code}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={copy}>
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={download}>
          <Download className="size-4" aria-hidden />
          Download
        </Button>
      </div>
      <label className="flex cursor-pointer items-center gap-2.5 text-sm">
        <input type="checkbox" checked={saved} onChange={(event) => setSaved(event.target.checked)} className="size-4 accent-primary" />
        {savedLabel}
      </label>
      <Button type="button" disabled={!saved} onClick={onSaved}>
        Continue
      </Button>
    </div>
  );
}

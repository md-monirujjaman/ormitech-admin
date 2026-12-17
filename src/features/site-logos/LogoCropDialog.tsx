import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

/** Side of the square the picture is framed in, in screen pixels. */
const VIEW = 280;
/** Side of the saved square picture, in pixels. The website shows it as a circle. */
const OUTPUT = 512;
const MAX_ZOOM = 4;

interface Props {
  /** The picture being framed; the dialog is open while this is set. */
  file: File | null;
  /** How many more pictures wait after this one (shown as a hint). */
  remaining: number;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (cropped: File) => void;
}

/**
 * Frames one logo into a square that the website draws as a circle: drag to move, slide to zoom (zooming out leaves a margin, which stays
 * transparent). The result is a 512 x 512 PNG, so every logo has the same shape and size however the original was cut.
 */
export function LogoCropDialog({ file, remaining, busy, onCancel, onConfirm }: Props) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [failed, setFailed] = useState(false);
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    setImage(null);
    setFailed(false);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    if (!file) return;
    const url = URL.createObjectURL(file);
    const element = new Image();
    element.onload = () => setImage(element);
    element.onerror = () => setFailed(true);
    element.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  /** Size of the picture on screen: at zoom 1 its short side fills the frame. */
  const shown = image ? { w: image.naturalWidth * (VIEW / Math.min(image.naturalWidth, image.naturalHeight)) * zoom, h: image.naturalHeight * (VIEW / Math.min(image.naturalWidth, image.naturalHeight)) * zoom } : { w: 0, h: 0 };
  /** Keep the picture from being dragged out of the frame (when it is bigger than the frame) or off-centre (when smaller). */
  const clamp = (x: number, y: number, size = shown) => {
    const limitX = Math.abs(size.w - VIEW) / 2;
    const limitY = Math.abs(size.h - VIEW) / 2;
    return { x: Math.max(-limitX, Math.min(limitX, x)), y: Math.max(-limitY, Math.min(limitY, y)) };
  };

  const changeZoom = (value: number) => {
    if (!image) return;
    const base = VIEW / Math.min(image.naturalWidth, image.naturalHeight);
    const size = { w: image.naturalWidth * base * value, h: image.naturalHeight * base * value };
    setZoom(value);
    setOffset((current) => clamp(current.x, current.y, size));
  };

  const confirm = () => {
    if (!image || !file) return;
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT;
    canvas.height = OUTPUT;
    const context = canvas.getContext('2d');
    if (!context) return;
    const k = OUTPUT / VIEW;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, (VIEW / 2 - shown.w / 2 + offset.x) * k, (VIEW / 2 - shown.h / 2 + offset.y) * k, shown.w * k, shown.h * k);
    canvas.toBlob((blob) => {
      if (blob) onConfirm(new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.png`, { type: 'image/png' }));
    }, 'image/png');
  };

  return (
    <Dialog open={file !== null} onOpenChange={(open) => !open && !busy && onCancel()}>
      <DialogContent className="max-w-sm">
        <DialogHeader className="px-6 pt-6">
          <DialogTitle>Fit the logo in the circle</DialogTitle>
          <DialogDescription>Drag to move, slide to resize. The website shows the logo as a circle{remaining > 0 ? `. ${remaining} more after this one.` : '.'}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4 px-6">
          {failed ? (
            <p role="alert" className="text-sm text-destructive">This file could not be opened as a picture.</p>
          ) : (
            <div
              className="relative touch-none select-none overflow-hidden rounded-full border border-border bg-white"
              style={{ width: VIEW, height: VIEW, cursor: image ? 'grab' : 'default' }}
              onPointerDown={(event) => {
                if (!image) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                drag.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y };
              }}
              onPointerMove={(event) => {
                if (!drag.current) return;
                setOffset(clamp(drag.current.ox + event.clientX - drag.current.x, drag.current.oy + event.clientY - drag.current.y));
              }}
              onPointerUp={() => { drag.current = null; }}
              onPointerCancel={() => { drag.current = null; }}
            >
              {image && (
                <img
                  src={image.src}
                  alt="Logo preview"
                  draggable={false}
                  className="pointer-events-none absolute max-w-none"
                  style={{ width: shown.w, height: shown.h, left: VIEW / 2 - shown.w / 2 + offset.x, top: VIEW / 2 - shown.h / 2 + offset.y }}
                />
              )}
            </div>
          )}
          <label className="flex w-full items-center gap-3 text-xs text-muted-foreground">
            Size
            <input type="range" min={0.3} max={MAX_ZOOM} step={0.01} value={zoom} disabled={!image} onChange={(event) => changeZoom(Number(event.target.value))} className="w-full" aria-label="Logo size" />
          </label>
        </div>
        <DialogFooter className="px-6 pb-6">
          <Button variant="outline" onClick={onCancel} disabled={busy}>{remaining > 0 ? 'Skip' : 'Cancel'}</Button>
          <Button onClick={confirm} disabled={!image || busy}>{busy ? 'Uploading…' : 'Save logo'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

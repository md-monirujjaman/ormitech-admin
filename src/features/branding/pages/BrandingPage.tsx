import { Card } from '@/components/ui/card';
import { contrast, isHexColor } from '../color';
import SettingsGroupPage from './SettingsGroupPage';

/**
 * Platform branding. The defaults are today's look (red #e10032, no custom logo, "Powered by OrmiTech" shown), so nothing changes until a value is
 * saved. Saving here stores the values and publishes them at /system/branding for the apps that apply them; it does not restyle this admin panel.
 */
export default function BrandingPage() {
  return (
    <SettingsGroupPage
      group="branding"
      title="Branding & White-label"
      description="Logo, colour, tagline and the powered-by credit. Defaults keep the current look."
      extra={(values) => {
        const color = values['branding.primary_color'] ?? '';
        if (!isHexColor(color)) return null;
        const ratio = contrast(color);
        return (
          <Card className="max-w-2xl space-y-3 p-5">
            <h2 className="text-sm font-medium">Preview</h2>
            <div className="flex flex-wrap items-center gap-4">
              {values['branding.logo_url'] ? <img src={values['branding.logo_url']} alt="Logo preview" className="h-10 max-w-40 object-contain" /> : <span className="text-sm text-muted-foreground">Built-in logo</span>}
              <span style={{ backgroundColor: color, color: '#ffffff' }} className="rounded-md px-3 py-1.5 text-sm font-medium">
                White text on brand
              </span>
              <span style={{ backgroundColor: '#ffffff', color, border: `1px solid ${color}` }} className="rounded-md px-3 py-1.5 text-sm font-medium">
                Brand on white
              </span>
              <span style={{ backgroundColor: '#000000', color }} className="rounded-md px-3 py-1.5 text-sm font-medium">
                Brand on black
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Contrast: {ratio.onWhite}:1 on white, {ratio.onBlack}:1 on black.{' '}
              {Math.max(ratio.onWhite, ratio.onBlack) < 4.5 ? 'This colour is hard to read on both. Pick a darker or lighter one.' : ratio.onWhite < 4.5 ? 'Small text in this colour is hard to read on white.' : 'Readable on white.'}
            </p>
            {values['branding.tagline'] && <p className="text-sm">{values['branding.tagline']}</p>}
          </Card>
        );
      }}
    />
  );
}

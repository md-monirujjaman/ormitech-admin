import { Check, Monitor, Moon, Palette, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useUIStore, type Accent, type Theme } from '@/store/uiStore';

const MODES: { value: Theme; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

/** `swatch` is the accent's own brand colour, so the dot is right in every mode. */
const ACCENTS: { value: Accent; label: string; swatch: string }[] = [
  { value: 'red', label: 'Red', swatch: '#e10032' },
  { value: 'blue', label: 'Blue', swatch: '#006bff' },
];

export function ThemeToggle() {
  const theme = useUIStore((state) => state.theme);
  const setTheme = useUIStore((state) => state.setTheme);
  const accent = useUIStore((state) => state.accent);
  const setAccent = useUIStore((state) => state.setAccent);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Change theme">
          <Palette className="size-4" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel>Mode</DropdownMenuLabel>
        {MODES.map((option) => (
          <DropdownMenuItem key={option.value} onSelect={() => setTheme(option.value)} className={theme === option.value ? 'text-primary' : undefined}>
            <option.icon className="size-4" aria-hidden />
            {option.label}
            {theme === option.value && <Check className="ml-auto size-4" aria-hidden />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Accent</DropdownMenuLabel>
        {ACCENTS.map((option) => (
          <DropdownMenuItem key={option.value} onSelect={() => setAccent(option.value)} className={accent === option.value ? 'text-primary' : undefined}>
            <span className="size-3.5 rounded-full ring-1 ring-black/10" style={{ backgroundColor: option.swatch }} aria-hidden />
            {option.label}
            {accent === option.value && <Check className="ml-auto size-4" aria-hidden />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

import { Package } from 'lucide-react';
import { ADDON_ICONS } from './addon-model';

export function AddonIcon({ code, className }: { code: string; className?: string }) {
  const Icon = ADDON_ICONS[code] ?? Package;
  return <Icon aria-hidden="true" className={className} />;
}

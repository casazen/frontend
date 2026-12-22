import type { PublicOrgDto } from '@/types';

export function coastalPalette(theme?: string | null, font?: string | null, color?: string | null) {
  return theme === 'mare' && font === 'editoriale' && color?.toLowerCase() === '#006c73';
}

export function coastalSite(org?: PublicOrgDto | null) {
  return Boolean(org?.demoCheckout || coastalPalette(org?.publicThemeId, org?.publicFontId, org?.primaryColor));
}

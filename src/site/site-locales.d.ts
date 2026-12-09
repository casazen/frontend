declare module 'virtual:site-locales' {
  type SiteTexts = (typeof import('@/i18n/locales/it.json'))['site'];
  export const itSite: SiteTexts;
  export const enSite: SiteTexts;
}

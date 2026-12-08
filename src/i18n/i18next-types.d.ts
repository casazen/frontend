import 'i18next';

declare module 'i18next' {
  // Le risorse non sono tipizzate: con le chiavi come stringhe libere i18next 27 non può dedurre le variabili e chiederebbe sempre le opzioni.
  interface CustomTypeOptions {
    strictInterpolationChecks: false;
  }
}

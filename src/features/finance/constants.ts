import type { AccountKind } from '../../db/types';

// Nombres de Feather válidos para el picker de iconos de categorías.
export const ICON_CHOICES = [
  'shopping-cart',
  'truck',
  'home',
  'heart',
  'film',
  'music',
  'shopping-bag',
  'repeat',
  'book',
  'coffee',
  'gift',
  'briefcase',
  'trending-up',
  'smartphone',
  'zap',
  'star',
  'flag',
  'droplet',
  'scissors',
  'map',
  'navigation',
  'activity',
  'code',
  'more-horizontal',
] as const;

export const PRESET_CATEGORY_IDS: string[] = [
  'cat-comida',
  'cat-transporte',
  'cat-vivienda',
  'cat-salud',
  'cat-ocio',
  'cat-compras',
  'cat-suscripciones',
  'cat-educacion',
  'cat-otros',
  'cat-salario',
  'cat-freelance',
  'cat-regalos',
  'cat-otros-ingresos',
];

export const ACCOUNT_KIND_LABELS: Record<AccountKind, string> = {
  cash: 'Efectivo',
  bank: 'Banco',
  card: 'Tarjeta',
  other: 'Otra',
};

export const ACCOUNT_KIND_ICONS: Record<AccountKind, 'dollar-sign' | 'briefcase' | 'credit-card' | 'more-horizontal'> = {
  cash: 'dollar-sign',
  bank: 'briefcase',
  card: 'credit-card',
  other: 'more-horizontal',
};

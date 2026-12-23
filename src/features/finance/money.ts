import type { CurrencyCode } from '../../db/types';

export const CURRENCIES: CurrencyCode[] = ['CUP', 'USD', 'EUR'];

export function isCurrencyCode(v: string | null | undefined): v is CurrencyCode {
  return v === 'CUP' || v === 'USD' || v === 'EUR';
}

export type CurrencyMap = Partial<Record<CurrencyCode, number>>;

// Une importes por moneda omitiendo ceros: «2.000,00 CUP · 50,00 USD».
// Si todo es cero, muestra 0 en la moneda de respaldo.
export function formatMultiCents(byCurrency: CurrencyMap, fallback: CurrencyCode): string {
  const parts = CURRENCIES.filter((c) => (byCurrency[c] ?? 0) !== 0).map((c) =>
    formatCents(byCurrency[c] ?? 0, c)
  );
  return parts.length > 0 ? parts.join(' · ') : formatCents(0, fallback);
}

// Formato determinista es-ES (punto de millar, coma decimal) sin depender de ICU.
export function formatCents(cents: number, symbol: string): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(cents));
  const grouped = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const dec = String(abs % 100).padStart(2, '0');
  return `${sign}${grouped},${dec} ${symbol}`;
}

// Acepta "12", "12.5", "12,50", "1.234,56"; devuelve céntimos o null si es inválido.
export function parseAmountToCents(raw: string): number | null {
  const s = raw.trim();
  if (!s) return null;
  let normalized = s;
  if (s.includes(',')) {
    // coma decimal: quita puntos de millar y cambia coma por punto
    normalized = s.replace(/\./g, '').replace(',', '.');
  }
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const cents = Math.round(Number.parseFloat(normalized) * 100);
  if (!Number.isFinite(cents) || cents <= 0) return null;
  return cents;
}

export function isValidDateKey(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
}

/**
 * Formatting helpers with integer-safe PKR rounding to prevent floating-point drift.
 */

export function roundPKR(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value);
}

export function formatPKR(value: number): string {
  const rounded = roundPKR(value);
  const abs = Math.abs(rounded).toLocaleString('en-US');
  return rounded < 0 ? `-PKR ${abs}` : `PKR ${abs}`;
}

export function formatNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function toKg(qty: number, unit: 'kg' | 'maund'): number {
  if (!Number.isFinite(qty) || qty < 0) return 0;
  return unit === 'maund' ? Math.round(qty * 40 * 100) / 100 : Math.round(qty * 100) / 100;
}

export function kgToMaunds(kg: number): number {
  if (!Number.isFinite(kg)) return 0;
  return Math.round((kg / 40) * 100) / 100;
}

export function sanitizeText(input: string): string {
  return input.replace(/[<>]/g, '').trim();
}

const DISPLAY_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatIsoToDisplayDate(isoDate: string): string {
  const trimmed = isoDate.trim().slice(0, 10);
  const parts = trimmed.split('-');
  if (parts.length !== 3) return isoDate;
  const year = parts[0];
  const monthIdx = Number(parts[1]) - 1;
  const day = parts[2];
  const monthLabel = DISPLAY_MONTHS[monthIdx];
  if (!monthLabel || !day || !year) return isoDate;
  return `${day} ${monthLabel} ${year}`;
}

export function parseDisplayDateToIso(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const m = /^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/.exec(trimmed);
  if (m) {
    const idx = DISPLAY_MONTHS.findIndex((mon) => mon.toLowerCase() === m[2]!.toLowerCase());
    if (idx !== -1) {
      return `${m[3]}-${String(idx + 1).padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
    }
  }
  return todayIsoDate();
}

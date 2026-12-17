/**
 * Convert a datetime-local input value (entered in IST / UTC+5:30) to a UTC ISO string.
 */
export function istLocalInputToUTCISOString(value) {
  if (!value) return '';
  const trimmed = String(value).trim();
  const hasExplicitOffset = /([zZ]|[+-]\d{2}:\d{2})$/.test(trimmed);
  const parsed = new Date(hasExplicitOffset ? trimmed : `${trimmed}+05:30`);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString();
}

/**
 * Convert a UTC date value to a datetime-local input value in IST (UTC+5:30).
 */
export function utcToISTLocalInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const istDate = new Date(date.getTime() + 330 * 60 * 1000);
  const y = istDate.getUTCFullYear();
  const m = String(istDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(istDate.getUTCDate()).padStart(2, '0');
  const hh = String(istDate.getUTCHours()).padStart(2, '0');
  const mm = String(istDate.getUTCMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

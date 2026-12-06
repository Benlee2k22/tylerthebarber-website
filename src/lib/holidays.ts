/* Special opening days. Dates are YYYY-MM-DD.
   closed: no bookings that day. close: finish early at this time. Leave both out for normal hours. */
export type SpecialDay = { label: string; closed?: boolean; close?: string };

export const specialDays: Record<string, SpecialDay> = {
  '2026-12-24': { label: 'Christmas Eve' },
  '2026-12-25': { label: 'Christmas Day', closed: true },
  '2026-12-26': { label: 'Boxing Day', closed: true },
  '2026-12-31': { label: "New Year's Eve", close: '14:00' },
  '2027-01-01': { label: "New Year's Day", closed: true },
};

/* Apply a special day to that day's normal hours. */
export function hoursFor(date: string, normal: { open: string | null; close: string | null } | undefined) {
  const special = specialDays[date];
  if (!normal?.open || !normal.close) return { open: null, close: null };
  if (special?.closed) return { open: null, close: null };
  if (special?.close && special.close < normal.close) return { open: normal.open, close: special.close };
  return normal;
}

/* Special days from today onwards, for the notice on the site. */
export function upcomingSpecialDays(today: string) {
  return Object.entries(specialDays).filter(([date]) => date >= today).map(([date, day]) => ({ date, ...day }));
}

export function specialDayNote(day: SpecialDay, normalOpen?: string | null) {
  if (day.closed) return 'Closed';
  if (day.close) return `${normalOpen ? `${shortTime(normalOpen)} – ` : 'Finishing at '}${shortTime(day.close)}`;
  return 'Normal hours';
}

function shortTime(t: string) {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

export function formatDisplayDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatMonthYear(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatDayLabel(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function monthKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function matchesDateSearch(iso: string, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  const d = new Date(iso);
  const candidates = [
    formatDisplayDate(iso),
    formatMonthYear(iso),
    formatDayLabel(iso),
    d.toLocaleDateString('en-GB'),
    d.toISOString().slice(0, 10),
    String(d.getDate()),
    d.toLocaleDateString('en-GB', { month: 'long' }),
    d.toLocaleDateString('en-GB', { month: 'short' }),
  ].map(s => s.toLowerCase());

  return candidates.some(c => c.includes(q));
}

export function groupByMonth<T extends { created_at: string }>(items: T[]) {
  const sorted = [...items].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  const groups = new Map<string, T[]>();
  for (const item of sorted) {
    const key = monthKey(item.created_at);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(item);
  }

  return Array.from(groups.entries()).map(([key, groupItems]) => ({
    key,
    label: formatMonthYear(groupItems[0].created_at),
    items: groupItems.sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    ),
  }));
}

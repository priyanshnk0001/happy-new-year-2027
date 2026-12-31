// IST (Asia/Kolkata) formatting, analytics aggregation, and safe CSV export helpers

const IST_TZ = 'Asia/Kolkata';

const istDateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: IST_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const istDateDisplayFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: IST_TZ,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const istTimeDisplayFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: IST_TZ,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});

const istShortDayFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: IST_TZ,
  day: '2-digit',
  month: 'short',
});

export function getISTDateKey(input) {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  return istDateKeyFormatter.format(date); // YYYY-MM-DD
}

export function formatISTDate(input) {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '—';
  return istDateDisplayFormatter.format(date);
}

export function formatISTTime(input) {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '—';
  return `${istTimeDisplayFormatter.format(date).toUpperCase()} IST`;
}

export function computeVisitorStats(records = []) {
  const now = new Date();
  const todayKey = getISTDateKey(now);
  const yesterdayKey = getISTDateKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));

  let todayCount = 0;
  let yesterdayCount = 0;
  let latest = null;
  const dailyMap = new Map();

  for (const row of records) {
    if (!row?.created_at) continue;
    const key = getISTDateKey(row.created_at);
    if (key === todayKey) todayCount += 1;
    if (key === yesterdayKey) yesterdayCount += 1;
    if (key) dailyMap.set(key, (dailyMap.get(key) || 0) + 1);

    if (!latest || new Date(row.created_at).getTime() > new Date(latest.created_at).getTime()) {
      latest = row;
    }
  }

  // Build continuous 7-day IST activity series (or include older days if present)
  const days = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
    const key = getISTDateKey(d);
    days.push({
      key,
      label: istShortDayFormatter.format(d),
      count: dailyMap.get(key) || 0,
    });
  }

  return {
    total: records.length,
    todayCount,
    yesterdayCount,
    latest,
    dailySeries: days,
  };
}

function escapeCsvCell(value) {
  let str = value == null ? '' : String(value);
  // Neutralize spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replaceAll('"', '""')}"`;
}

export function exportVisitorsToCsv(records = []) {
  const header = ['ID', 'Visitor Name', 'Submission Date (IST)', 'Submission Time (IST)', 'ISO Timestamp'];
  const rows = records.map((r) => [
    escapeCsvCell(r.id),
    escapeCsvCell(r.name),
    escapeCsvCell(formatISTDate(r.created_at)),
    escapeCsvCell(formatISTTime(r.created_at)),
    escapeCsvCell(r.created_at),
  ]);

  const csvContent = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = getISTDateKey(new Date()) || 'export';
  link.href = url;
  link.download = `new-year-2027-visitors-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

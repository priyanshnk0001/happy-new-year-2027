// IST (Asia/Kolkata) formatting, Visitor Intelligence aggregation, and safe CSV export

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

export function normalizeVisitorName(name) {
  if (typeof name !== 'string') return '';
  return name.replace(/\s+/g, ' ').trim().toLowerCase();
}

export function shortDeviceId(deviceId) {
  if (!deviceId || typeof deviceId !== 'string') return 'Unknown';
  if (deviceId.length <= 12) return deviceId;
  return `${deviceId.slice(0, 8)}…${deviceId.slice(-4)}`;
}

export function formatLocation(row) {
  const parts = [row?.city, row?.region, row?.country]
    .map((p) => (typeof p === 'string' ? p.trim() : ''))
    .filter((p) => p && p !== 'Unknown');
  return parts.length > 0 ? `${parts.join(', ')} (IP-based approximate)` : 'Unknown';
}

export function buildDeviceProfiles(records = []) {
  const map = new Map();

  for (const row of records) {
    if (!row?.device_id) continue;
    const id = row.device_id;
    let profile = map.get(id);
    if (!profile) {
      profile = {
        deviceId: id,
        deviceType: row.device_type || 'Unknown',
        operatingSystem: row.operating_system || 'Unknown',
        browser: row.browser || 'Unknown',
        screenResolution: row.screen_resolution || '—',
        timezone: row.timezone || '—',
        totalSubmissions: 0,
        uniqueNamesSet: new Set(),
        locationsSet: new Set(),
        firstSubmittedAt: row.created_at,
        latestSubmittedAt: row.created_at,
        submissions: [],
      };
      map.set(id, profile);
    }

    profile.totalSubmissions += 1;
    if (row.name) profile.uniqueNamesSet.add(row.name.replace(/\s+/g, ' ').trim());
    profile.locationsSet.add(formatLocation(row));
    profile.submissions.push(row);

    const rowTs = new Date(row.created_at).getTime();
    if (!Number.isNaN(rowTs)) {
      if (rowTs < new Date(profile.firstSubmittedAt).getTime()) {
        profile.firstSubmittedAt = row.created_at;
      }
      if (rowTs > new Date(profile.latestSubmittedAt).getTime()) {
        profile.latestSubmittedAt = row.created_at;
        // Prefer latest known metadata values
        if (row.device_type && row.device_type !== 'Unknown') profile.deviceType = row.device_type;
        if (row.operating_system) profile.operatingSystem = row.operating_system;
        if (row.browser) profile.browser = row.browser;
        if (row.screen_resolution) profile.screenResolution = row.screen_resolution;
        if (row.timezone) profile.timezone = row.timezone;
      }
    }
  }

  return Array.from(map.values())
    .map((p) => ({
      deviceId: p.deviceId,
      deviceType: p.deviceType,
      operatingSystem: p.operatingSystem,
      browser: p.browser,
      screenResolution: p.screenResolution,
      timezone: p.timezone,
      totalSubmissions: p.totalSubmissions,
      isRepeat: p.totalSubmissions > 1,
      uniqueNames: Array.from(p.uniqueNamesSet),
      locations: Array.from(p.locationsSet),
      firstSubmittedAt: p.firstSubmittedAt,
      latestSubmittedAt: p.latestSubmittedAt,
      submissions: p.submissions.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ),
    }))
    .sort((a, b) => b.totalSubmissions - a.totalSubmissions || new Date(b.latestSubmittedAt).getTime() - new Date(a.latestSubmittedAt).getTime());
}

export function buildNameProfiles(records = []) {
  const map = new Map();

  for (const row of records) {
    const key = normalizeVisitorName(row?.name);
    if (!key) continue;

    let profile = map.get(key);
    if (!profile) {
      profile = {
        normalizedKey: key,
        displayName: row.name.replace(/\s+/g, ' ').trim(),
        totalSubmissions: 0,
        deviceIdsSet: new Set(),
        deviceTypesSet: new Set(),
        locationsSet: new Set(),
        firstSubmittedAt: row.created_at,
        latestSubmittedAt: row.created_at,
        submissions: [],
      };
      map.set(key, profile);
    }

    profile.totalSubmissions += 1;
    if (row.device_id) profile.deviceIdsSet.add(row.device_id);
    profile.deviceTypesSet.add(row.device_type || 'Unknown');
    profile.locationsSet.add(formatLocation(row));
    profile.submissions.push(row);

    const rowTs = new Date(row.created_at).getTime();
    if (!Number.isNaN(rowTs)) {
      if (rowTs < new Date(profile.firstSubmittedAt).getTime()) {
        profile.firstSubmittedAt = row.created_at;
      }
      if (rowTs > new Date(profile.latestSubmittedAt).getTime()) {
        profile.latestSubmittedAt = row.created_at;
        profile.displayName = row.name.replace(/\s+/g, ' ').trim();
      }
    }
  }

  return Array.from(map.values())
    .map((p) => ({
      normalizedKey: p.normalizedKey,
      displayName: p.displayName,
      totalSubmissions: p.totalSubmissions,
      uniqueDeviceCount: p.deviceIdsSet.size,
      isMultiDevice: p.deviceIdsSet.size > 1,
      deviceTypes: Array.from(p.deviceTypesSet),
      locations: Array.from(p.locationsSet),
      firstSubmittedAt: p.firstSubmittedAt,
      latestSubmittedAt: p.latestSubmittedAt,
      submissions: p.submissions.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ),
    }))
    .sort((a, b) => b.uniqueDeviceCount - a.uniqueDeviceCount || b.totalSubmissions - a.totalSubmissions);
}

export function computeVisitorStats(records = []) {
  const now = new Date();
  const todayKey = getISTDateKey(now);
  const yesterdayKey = getISTDateKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));

  let todayCount = 0;
  let yesterdayCount = 0;
  let mobileCount = 0;
  let desktopCount = 0;
  let tabletCount = 0;
  let unknownDeviceCount = 0;
  let latest = null;

  const dailyMap = new Map();
  const countryMap = new Map();
  const cityMap = new Map();

  for (const row of records) {
    if (!row?.created_at) continue;
    const key = getISTDateKey(row.created_at);
    if (key === todayKey) todayCount += 1;
    if (key === yesterdayKey) yesterdayCount += 1;
    if (key) dailyMap.set(key, (dailyMap.get(key) || 0) + 1);

    if (!latest || new Date(row.created_at).getTime() > new Date(latest.created_at).getTime()) {
      latest = row;
    }

    const dtype = row.device_type || 'Unknown';
    if (dtype === 'Mobile') mobileCount += 1;
    else if (dtype === 'Desktop') desktopCount += 1;
    else if (dtype === 'Tablet') tabletCount += 1;
    else unknownDeviceCount += 1;

    const country = row.country && row.country.trim() ? row.country.trim() : 'Unknown';
    countryMap.set(country, (countryMap.get(country) || 0) + 1);

    const city = row.city && row.city.trim() ? row.city.trim() : 'Unknown';
    const cityLabel = country !== 'Unknown' && city !== 'Unknown' ? `${city}, ${country}` : city;
    cityMap.set(cityLabel, (cityMap.get(cityLabel) || 0) + 1);
  }

  const deviceProfiles = buildDeviceProfiles(records);
  const nameProfiles = buildNameProfiles(records);

  const repeatDeviceProfiles = deviceProfiles.filter((d) => d.totalSubmissions > 1);
  const repeatDeviceSubmissions = repeatDeviceProfiles.reduce(
    (sum, d) => sum + (d.totalSubmissions - 1),
    0
  );
  const multiDeviceNamesCount = nameProfiles.filter((n) => n.uniqueDeviceCount > 1).length;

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

  const toTopList = (map, limit = 8) =>
    Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

  return {
    total: records.length,
    todayCount,
    yesterdayCount,
    latest,
    dailySeries: days,
    uniqueDevices: deviceProfiles.length,
    mobileCount,
    desktopCount,
    tabletCount,
    unknownDeviceCount,
    repeatDeviceCount: repeatDeviceProfiles.length,
    repeatDeviceSubmissions,
    multiDeviceNamesCount,
    deviceTypeSeries: [
      { label: 'Mobile', count: mobileCount, color: '#e8c77b' },
      { label: 'Desktop', count: desktopCount, color: '#7ea6ff' },
      { label: 'Tablet', count: tabletCount, color: '#b492ff' },
      ...(unknownDeviceCount > 0
        ? [{ label: 'Unknown', count: unknownDeviceCount, color: '#5f6780' }]
        : []),
    ],
    countrySeries: toTopList(countryMap, 8),
    citySeries: toTopList(cityMap, 8),
    repeatDeviceSeries: repeatDeviceProfiles.slice(0, 6),
    deviceProfiles,
    nameProfiles,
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
  const header = [
    'ID',
    'Visitor Name',
    'Browser Profile ID',
    'Device Type',
    'Browser',
    'Operating System',
    'Screen Resolution',
    'Timezone',
    'City',
    'State / Region',
    'Country',
    'Country Code',
    'Submission Date (IST)',
    'Submission Time (IST)',
    'ISO Timestamp',
  ];

  const rows = records.map((r) => [
    escapeCsvCell(r.id),
    escapeCsvCell(r.name),
    escapeCsvCell(r.device_id || 'Unknown'),
    escapeCsvCell(r.device_type || 'Unknown'),
    escapeCsvCell(r.browser || 'Unknown'),
    escapeCsvCell(r.operating_system || 'Unknown'),
    escapeCsvCell(r.screen_resolution || ''),
    escapeCsvCell(r.timezone || ''),
    escapeCsvCell(r.city || 'Unknown'),
    escapeCsvCell(r.region || 'Unknown'),
    escapeCsvCell(r.country || 'Unknown'),
    escapeCsvCell(r.country_code || ''),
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

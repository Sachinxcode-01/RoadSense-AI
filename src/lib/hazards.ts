import {
  HazardCategory,
  HazardReport,
  HazardSeverity,
  HazardStatus,
  LatLng,
} from '../data/demoHazards';

export type SortOption = 'newest' | 'confirmations' | 'severity';

export const HAZARDS_STORAGE_KEY = 'roadsense.hazards.v3';
export const CONFIRMED_STORAGE_KEY = 'roadsense.confirmedIds.v2';

export const HAZARD_CATEGORIES: readonly HazardCategory[] = [
  'Pothole',
  'Flooding',
  'Obstruction',
  'Poor Lighting',
];

export const HAZARD_SEVERITIES: readonly HazardSeverity[] = [
  'High',
  'Moderate',
  'Low',
];

const VALID_CATEGORIES = new Set<string>(HAZARD_CATEGORIES);
const VALID_SEVERITIES = new Set<string>(HAZARD_SEVERITIES);

export const SEVERITY_RANK: Record<HazardSeverity, number> = {
  High: 3,
  Moderate: 2,
  Low: 1,
};

export function isValidLatLng(coords: unknown): coords is LatLng {
  if (typeof coords !== 'object' || coords === null) return false;
  const c = coords as LatLng;
  return (
    typeof c.lat === 'number' &&
    Number.isFinite(c.lat) &&
    c.lat >= -90 &&
    c.lat <= 90 &&
    typeof c.lng === 'number' &&
    Number.isFinite(c.lng) &&
    c.lng >= -180 &&
    c.lng <= 180
  );
}

export function isValidHazardReport(item: unknown): item is HazardReport {
  if (typeof item !== 'object' || item === null) return false;
  const h = item as HazardReport;
  return (
    typeof h.id === 'string' &&
    h.id.length > 0 &&
    typeof h.location === 'string' &&
    VALID_CATEGORIES.has(h.category) &&
    VALID_SEVERITIES.has(h.severity) &&
    typeof h.note === 'string' &&
    typeof h.reportedAt === 'string' &&
    typeof h.confirmations === 'number' &&
    Number.isFinite(h.confirmations) &&
    h.confirmations >= 0 &&
    typeof h.isDemo === 'boolean' &&
    isValidLatLng(h.coords)
  );
}

export function parseStoredHazards(
  raw: string | null,
  fallback: HazardReport[]
): HazardReport[] {
  if (!raw) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;
    const valid = parsed.filter(isValidHazardReport);
    return valid.length > 0 ? valid : fallback;
  } catch {
    return fallback;
  }
}

export function parseStoredConfirmedIds(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

export function filterAndSortHazards(
  hazards: HazardReport[],
  categoryFilter: 'All' | HazardCategory,
  severityFilter: 'All' | HazardSeverity,
  sortBy: SortOption,
  searchQuery: string = '',
  statusFilter: 'All' | HazardStatus = 'All'
): HazardReport[] {
  const query = searchQuery.trim().toLowerCase();
  const filtered = hazards.filter((h) => {
    const matchesCategory = categoryFilter === 'All' || h.category === categoryFilter;
    const matchesSeverity = severityFilter === 'All' || h.severity === severityFilter;
    const itemStatus: HazardStatus = h.status === 'Resolved' ? 'Resolved' : 'Active';
    const matchesStatus = statusFilter === 'All' || itemStatus === statusFilter;
    const matchesSearch =
      !query ||
      h.location.toLowerCase().includes(query) ||
      h.category.toLowerCase().includes(query) ||
      h.note.toLowerCase().includes(query) ||
      (h.referenceId ?? '').toLowerCase().includes(query);
    return matchesCategory && matchesSeverity && matchesStatus && matchesSearch;
  });

  return filtered.sort((a, b) => {
    if (sortBy === 'confirmations') return b.confirmations - a.confirmations;
    if (sortBy === 'severity') return SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    const timeA = Date.parse(a.reportedAt);
    const timeB = Date.parse(b.reportedAt);
    if (Number.isNaN(timeA) || Number.isNaN(timeB)) return 0;
    return timeB - timeA;
  });
}

export interface HazardSummary {
  total: number;
  activeCount: number;
  resolvedCount: number;
  highCount: number;
  moderateCount: number;
  lowCount: number;
  totalConfirmations: number;
  topCategory: HazardCategory | null;
}

export function summarizeHazards(hazards: HazardReport[]): HazardSummary {
  let activeCount = 0;
  let resolvedCount = 0;
  let highCount = 0;
  let moderateCount = 0;
  let lowCount = 0;
  let totalConfirmations = 0;
  const counts = new Map<HazardCategory, number>();

  for (const h of hazards) {
    if (h.status === 'Resolved') resolvedCount += 1;
    else activeCount += 1;
    if (h.severity === 'High') highCount += 1;
    else if (h.severity === 'Moderate') moderateCount += 1;
    else lowCount += 1;
    totalConfirmations += h.confirmations;
    counts.set(h.category, (counts.get(h.category) ?? 0) + 1);
  }

  let topCategory: HazardCategory | null = null;
  let maxCount = 0;
  for (const [cat, count] of counts) {
    if (count > maxCount) {
      maxCount = count;
      topCategory = cat;
    }
  }

  return {
    total: hazards.length,
    activeCount,
    resolvedCount,
    highCount,
    moderateCount,
    lowCount,
    totalConfirmations,
    topCategory,
  };
}

function csvCell(value: string | number): string {
  const str = String(value);
  // Neutralize spreadsheet formula prefixes on user-submitted strings.
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function hazardsToCsv(hazards: HazardReport[]): string {
  const header = [
    'ID',
    'Location',
    'Category',
    'Severity',
    'Status',
    'Confirmations',
    'Latitude',
    'Longitude',
    'Reported At',
    'Note',
    'Source',
    'Reference ID',
  ].join(',');

  const rows = hazards.map((h) =>
    [
      csvCell(h.id),
      csvCell(h.location),
      csvCell(h.category),
      csvCell(h.severity),
      csvCell(h.status === 'Resolved' ? 'Resolved' : 'Active'),
      h.confirmations,
      h.coords.lat,
      h.coords.lng,
      csvCell(h.reportedAt),
      csvCell(h.note),
      csvCell(h.source ?? (h.isDemo ? 'demo' : 'user')),
      csvCell(h.referenceId ?? ''),
    ].join(',')
  );

  return [header, ...rows].join('\r\n');
}

export function toggleConfirmation(
  hazards: HazardReport[],
  confirmedIds: string[],
  id: string
): { hazards: HazardReport[]; confirmedIds: string[]; confirmed: boolean } {
  const alreadyConfirmed = confirmedIds.includes(id);
  const nextConfirmedIds = alreadyConfirmed
    ? confirmedIds.filter((item) => item !== id)
    : [...confirmedIds, id];
  const nextHazards = hazards.map((h) =>
    h.id === id
      ? {
          ...h,
          confirmations: Math.max(0, h.confirmations + (alreadyConfirmed ? -1 : 1)),
        }
      : h
  );
  return {
    hazards: nextHazards,
    confirmedIds: nextConfirmedIds,
    confirmed: !alreadyConfirmed,
  };
}

export function formatRelativeTime(iso: string, nowMs: number = Date.now()): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffMins = Math.max(0, Math.floor((nowMs - ts) / 60_000));
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins} min${diffMins === 1 ? '' : 's'} ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? '' : 's'} ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
}

export function roundCoord(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

export function getSeverityBadgeClass(severity: HazardSeverity): string {
  if (severity === 'High') return 'badge-high';
  if (severity === 'Moderate') return 'badge-moderate';
  return 'badge-low';
}

export function getSeverityColor(severity: HazardSeverity): string {
  if (severity === 'High') return '#B42318';
  if (severity === 'Moderate') return '#B54708';
  return '#175CD3';
}

export function validateContactForm(input: {
  name: string;
  email: string;
  message: string;
}): { name?: string; email?: string; message?: string } {
  const errors: { name?: string; email?: string; message?: string } = {};
  if (!input.name.trim()) errors.name = 'Please enter your name.';
  if (!input.email.trim()) {
    errors.email = 'Please enter your email address.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }
  if (!input.message.trim()) errors.message = 'Please enter a message.';
  return errors;
}

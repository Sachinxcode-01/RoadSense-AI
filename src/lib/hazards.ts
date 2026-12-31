import {
  HazardCategory,
  HazardReport,
  HazardSeverity,
  LatLng,
} from '../data/demoHazards';

export type SortOption = 'newest' | 'confirmations' | 'severity';

export const HAZARDS_STORAGE_KEY = 'roadsense.hazards.v2';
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
  sortBy: SortOption
): HazardReport[] {
  const filtered = hazards.filter(
    (h) =>
      (categoryFilter === 'All' || h.category === categoryFilter) &&
      (severityFilter === 'All' || h.severity === severityFilter)
  );

  return filtered.sort((a, b) => {
    if (sortBy === 'confirmations') return b.confirmations - a.confirmations;
    if (sortBy === 'severity') return SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    const timeA = Date.parse(a.reportedAt);
    const timeB = Date.parse(b.reportedAt);
    if (Number.isNaN(timeA) || Number.isNaN(timeB)) return 0;
    return timeB - timeA;
  });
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
  if (severity === 'High') return '#B91C1C';
  if (severity === 'Moderate') return '#D97706';
  return '#0F4C81';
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

import { describe, expect, it } from 'vitest';
import { DEMO_HAZARDS, HazardReport, REAL_SEATTLE_HAZARDS } from '../data/demoHazards';
import {
  filterAndSortHazards,
  formatRelativeTime,
  hazardsToCsv,
  parseStoredConfirmedIds,
  parseStoredHazards,
  summarizeHazards,
  toggleConfirmation,
  validateContactForm,
} from './hazards';

describe('filterAndSortHazards', () => {
  it('filters by category and severity together', () => {
    const result = filterAndSortHazards(DEMO_HAZARDS, 'Pothole', 'High', 'newest');
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('demo-1');

    const empty = filterAndSortHazards(DEMO_HAZARDS, 'Pothole', 'Low', 'newest');
    expect(empty).toEqual([]);
  });

  it('filters by search query across location, category, and note', () => {
    expect(filterAndSortHazards(DEMO_HAZARDS, 'All', 'All', 'newest', 'underpass')).toHaveLength(1);
    expect(filterAndSortHazards(DEMO_HAZARDS, 'All', 'All', 'newest', 'streetlights')[0].id).toBe(
      'demo-4'
    );
    expect(filterAndSortHazards(DEMO_HAZARDS, 'All', 'All', 'newest', 'nonexistent')).toEqual([]);
  });

  it('filters by status (Active vs Resolved)', () => {
    const items: HazardReport[] = [
      { ...DEMO_HAZARDS[0], id: 'a', status: 'Active' },
      { ...DEMO_HAZARDS[1], id: 'r', status: 'Resolved' },
    ];
    expect(filterAndSortHazards(items, 'All', 'All', 'newest', '', 'Active').map((h) => h.id)).toEqual(['a']);
    expect(filterAndSortHazards(items, 'All', 'All', 'newest', '', 'Resolved').map((h) => h.id)).toEqual(['r']);
  });

  it('sorts by confirmations and severity', () => {
    const byConfirmations = filterAndSortHazards(DEMO_HAZARDS, 'All', 'All', 'confirmations');
    expect(byConfirmations.map((h) => h.confirmations)).toEqual([4, 3, 2, 1]);

    const bySeverity = filterAndSortHazards(DEMO_HAZARDS, 'All', 'All', 'severity');
    expect(bySeverity[0].severity).toBe('High');
    expect(bySeverity[bySeverity.length - 1].severity).toBe('Low');
  });

  it('sorts newest ISO timestamps first', () => {
    const older: HazardReport = {
      ...DEMO_HAZARDS[0],
      id: 'older',
      reportedAt: '2026-01-01T00:00:00.000Z',
    };
    const newer: HazardReport = {
      ...DEMO_HAZARDS[0],
      id: 'newer',
      reportedAt: '2026-12-01T00:00:00.000Z',
    };
    expect(filterAndSortHazards([older, newer], 'All', 'All', 'newest').map((h) => h.id)).toEqual([
      'newer',
      'older',
    ]);
  });
});

describe('toggleConfirmation', () => {
  it('increments once and decrements on second toggle without going below zero', () => {
    const first = toggleConfirmation(DEMO_HAZARDS, [], 'demo-4');
    expect(first.confirmed).toBe(true);
    expect(first.confirmedIds).toEqual(['demo-4']);
    expect(first.hazards.find((h) => h.id === 'demo-4')?.confirmations).toBe(2);

    const second = toggleConfirmation(first.hazards, first.confirmedIds, 'demo-4');
    expect(second.confirmed).toBe(false);
    expect(second.confirmedIds).toEqual([]);
    expect(second.hazards.find((h) => h.id === 'demo-4')?.confirmations).toBe(1);

    const zeroClamped = toggleConfirmation(
      [{ ...DEMO_HAZARDS[0], id: 'z', confirmations: 0 }],
      ['z'],
      'z'
    );
    expect(zeroClamped.hazards[0].confirmations).toBe(0);
  });
});

describe('localStorage parsing', () => {
  it('falls back safely on corrupted or legacy {x, y} hazard data', () => {
    expect(parseStoredHazards(null, DEMO_HAZARDS)).toBe(DEMO_HAZARDS);
    expect(parseStoredHazards('{bad json', DEMO_HAZARDS)).toBe(DEMO_HAZARDS);
    const legacy = JSON.stringify([
      {
        id: 'old-1',
        location: 'Main St',
        category: 'Pothole',
        severity: 'High',
        note: 'Legacy coords',
        reportedAt: '25 mins ago',
        confirmations: 1,
        isDemo: true,
        coords: { x: 25, y: 40 },
      },
    ]);
    expect(parseStoredHazards(legacy, DEMO_HAZARDS)).toBe(DEMO_HAZARDS);
  });

  it('keeps valid hazard reports and confirmed IDs', () => {
    const raw = JSON.stringify([DEMO_HAZARDS[0], { id: 123 }]);
    expect(parseStoredHazards(raw, DEMO_HAZARDS)).toEqual([DEMO_HAZARDS[0]]);
    expect(parseStoredConfirmedIds('["a", 42, "b"]')).toEqual(['a', 'b']);
    expect(parseStoredConfirmedIds('not-json')).toEqual([]);
  });
});

describe('formatRelativeTime', () => {
  it('formats ISO timestamps relative to now', () => {
    const now = Date.parse('2026-12-31T10:00:00.000Z');
    expect(formatRelativeTime('2026-12-31T09:59:45.000Z', now)).toBe('Just now');
    expect(formatRelativeTime('2026-12-31T09:35:00.000Z', now)).toBe('25 mins ago');
    expect(formatRelativeTime('2026-12-31T08:00:00.000Z', now)).toBe('2 hours ago');
    expect(formatRelativeTime('2026-12-29T10:00:00.000Z', now)).toBe('2 days ago');
  });
});

describe('validateContactForm', () => {
  it('reports missing fields and invalid email', () => {
    expect(validateContactForm({ name: ' ', email: 'bad', message: '' })).toEqual({
      name: 'Please enter your name.',
      email: 'Please enter a valid email address.',
      message: 'Please enter a message.',
    });
    expect(
      validateContactForm({ name: 'Ada', email: 'ada@example.com', message: 'Hello!' })
    ).toEqual({});
  });
});

describe('summarizeHazards and hazardsToCsv', () => {
  it('computes accurate counts and escapes CSV formulas and quotes', () => {
    const summary = summarizeHazards([
      ...DEMO_HAZARDS.slice(0, 3),
      { ...DEMO_HAZARDS[3], status: 'Resolved' },
    ]);
    expect(summary).toEqual({
      total: 4,
      activeCount: 3,
      resolvedCount: 1,
      highCount: 1,
      moderateCount: 2,
      lowCount: 1,
      totalConfirmations: 10,
      topCategory: 'Pothole',
    });

    const csv = hazardsToCsv([
      {
        ...DEMO_HAZARDS[0],
        status: 'Active',
        location: '=HYPERLINK("bad")',
        note: 'Lane "right" closed',
        source: 'seattle-311',
        referenceId: '26-0001',
      },
    ]);
    expect(csv).toContain('Status');
    expect(csv).toContain('Reference ID');
    expect(csv).toContain('"\'=HYPERLINK(""bad"")"');
    expect(csv).toContain('"Lane ""right"" closed"');
    expect(csv).toContain('"seattle-311","26-0001"');
  });

  it('includes a valid real Seattle 311 snapshot covering all four categories', () => {
    expect(REAL_SEATTLE_HAZARDS.length).toBeGreaterThanOrEqual(20);
    const categories = new Set(REAL_SEATTLE_HAZARDS.map((h) => h.category));
    expect(categories).toEqual(
      new Set(['Pothole', 'Flooding', 'Obstruction', 'Poor Lighting'])
    );
    expect(REAL_SEATTLE_HAZARDS.every((h) => h.source === 'seattle-311' && !h.isDemo)).toBe(
      true
    );
  });
});

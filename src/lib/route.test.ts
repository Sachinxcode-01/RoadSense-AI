import { describe, expect, it } from 'vitest';
import { DEMO_HAZARDS, HazardReport } from '../data/demoHazards';
import {
  distanceToPolylineMeters,
  findHazardsAlongRoute,
  formatDistance,
  formatDuration,
  haversineMeters,
} from './route';

describe('route corridor geometry', () => {
  it('computes realistic Haversine distances', () => {
    const dist = haversineMeters(
      { lat: 47.6115, lng: -122.3418 },
      { lat: 47.6168, lng: -122.3205 }
    );
    expect(dist).toBeGreaterThan(1600);
    expect(dist).toBeLessThan(1800);
  });

  it('finds hazards strictly inside corridor distance from route polyline', () => {
    const line = [
      { lat: 47.61, lng: -122.345 },
      { lat: 47.61, lng: -122.325 },
    ];
    const onRoute: HazardReport = {
      ...DEMO_HAZARDS[0],
      id: 'near',
      coords: { lat: 47.6108, lng: -122.335 }, // ~89 m north
    };
    const farOff: HazardReport = {
      ...DEMO_HAZARDS[1],
      id: 'far',
      coords: { lat: 47.625, lng: -122.335 }, // ~1.67 km north
    };

    expect(distanceToPolylineMeters(onRoute.coords, line)).toBeLessThan(120);
    expect(distanceToPolylineMeters(farOff.coords, line)).toBeGreaterThan(1500);

    const matches = findHazardsAlongRoute([farOff, onRoute], line, 250);
    expect(matches.map((m) => m.hazard.id)).toEqual(['near']);
  });

  it('formats distance and duration cleanly', () => {
    expect(formatDistance(420)).toBe('420 m');
    expect(formatDistance(2250)).toBe('2.3 km');
    expect(formatDuration(298)).toBe('5 min');
    expect(formatDuration(3900)).toBe('1 hr 5 min');
  });
});

import { HazardReport, LatLng } from '../data/demoHazards';

export interface RoutePlan {
  startLabel: string;
  endLabel: string;
  start: LatLng;
  end: LatLng;
  coordinates: LatLng[];
  distanceMeters: number;
  durationSeconds: number;
}

export interface CorridorHazardMatch {
  hazard: HazardReport;
  distanceMeters: number;
}

const EARTH_RADIUS_M = 6_371_000;

export function haversineMeters(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Equirectangular local projection distance from point P to segment A->B in meters. */
export function distanceToSegmentMeters(p: LatLng, a: LatLng, b: LatLng): number {
  const meanLatRad = (((a.lat + b.lat + p.lat) / 3) * Math.PI) / 180;
  const cosLat = Math.cos(meanLatRad);
  const mPerDegLat = 111_320;
  const mPerDegLng = 111_320 * cosLat;

  const px = (p.lng - a.lng) * mPerDegLng;
  const py = (p.lat - a.lat) * mPerDegLat;
  const bx = (b.lng - a.lng) * mPerDegLng;
  const by = (b.lat - a.lat) * mPerDegLat;

  const lenSq = bx * bx + by * by;
  if (lenSq <= 1e-6) {
    return Math.hypot(px, py);
  }
  const t = Math.max(0, Math.min(1, (px * bx + py * by) / lenSq));
  return Math.hypot(px - t * bx, py - t * by);
}

export function distanceToPolylineMeters(point: LatLng, polyline: LatLng[]): number {
  if (polyline.length === 0) return Number.POSITIVE_INFINITY;
  if (polyline.length === 1) return haversineMeters(point, polyline[0]);

  let minDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < polyline.length - 1; i += 1) {
    const d = distanceToSegmentMeters(point, polyline[i], polyline[i + 1]);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

export function findHazardsAlongRoute(
  hazards: HazardReport[],
  polyline: LatLng[],
  corridorMeters: number
): CorridorHazardMatch[] {
  if (polyline.length < 2) return [];
  const matches: CorridorHazardMatch[] = [];
  for (const hazard of hazards) {
    const distance = distanceToPolylineMeters(hazard.coords, polyline);
    if (distance <= corridorMeters) {
      matches.push({ hazard, distanceMeters: Math.round(distance) });
    }
  }
  matches.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return matches;
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hrs} hr` : `${hrs} hr ${rem} min`;
}

interface NominatimItem {
  lat?: string;
  lon?: string;
  display_name?: string;
}

export async function geocodePlace(
  query: string,
  near?: LatLng
): Promise<{ coords: LatLng; label: string }> {
  const trimmed = query.trim();
  if (!trimmed) throw new Error('Enter a start and destination address.');

  // Support raw "lat, lng" input directly without calling Nominatim.
  const coordMatch = trimmed.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (coordMatch) {
    const lat = Number(coordMatch[1]);
    const lng = Number(coordMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { coords: { lat, lng }, label: `${lat.toFixed(4)}, ${lng.toFixed(4)}` };
    }
  }

  const params = new URLSearchParams({
    q: trimmed,
    format: 'json',
    limit: '1',
  });
  if (near) {
    // Soft bias near the active city without hard-blocking global queries.
    const delta = 0.6;
    params.set(
      'viewbox',
      `${near.lng - delta},${near.lat + delta},${near.lng + delta},${near.lat - delta}`
    );
  }

  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`);
  if (!res.ok) throw new Error(`Geocoding failed (${res.status}).`);
  const data: unknown = await res.json();
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(`Could not locate "${trimmed}". Try adding the city name.`);
  }
  const first = data[0] as NominatimItem;
  const lat = Number(first.lat);
  const lng = Number(first.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error(`Invalid coordinates returned for "${trimmed}".`);
  }
  const shortLabel = (first.display_name ?? trimmed).split(',').slice(0, 2).join(', ');
  return { coords: { lat, lng }, label: shortLabel };
}

interface OsrmResponse {
  code?: string;
  routes?: Array<{
    distance?: number;
    duration?: number;
    geometry?: { coordinates?: [number, number][] };
  }>;
}

export async function fetchDrivingRoute(
  start: LatLng,
  end: LatLng,
  startLabel: string,
  endLabel: string
): Promise<RoutePlan> {
  const path = `${start.lng},${start.lat};${end.lng},${end.lat}`;
  const url = `https://router.project-osrm.org/route/v1/driving/${path}?overview=full&geometries=geojson`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Route service returned HTTP ${res.status}.`);
  const data = (await res.json()) as OsrmResponse;
  const route = data.routes?.[0];
  const rawCoords = route?.geometry?.coordinates;
  if (data.code !== 'Ok' || !route || !Array.isArray(rawCoords) || rawCoords.length < 2) {
    throw new Error('No driving route found between those two places.');
  }

  const coordinates: LatLng[] = rawCoords.map(([lng, lat]) => ({ lat, lng }));
  return {
    startLabel,
    endLabel,
    start,
    end,
    coordinates,
    distanceMeters: Number(route.distance ?? 0),
    durationSeconds: Number(route.duration ?? 0),
  };
}

import seattleHazardsData from './seattleHazards.json';

export type HazardCategory = 'Pothole' | 'Flooding' | 'Obstruction' | 'Poor Lighting';
export type HazardSeverity = 'Low' | 'Moderate' | 'High';
export type HazardStatus = 'Active' | 'Resolved';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface HazardReport {
  id: string;
  location: string;
  category: HazardCategory;
  severity: HazardSeverity;
  note: string;
  reportedAt: string; // ISO 8601 timestamp
  confirmations: number;
  isDemo: boolean;
  coords: LatLng;
  status?: HazardStatus;
  source?: string;
  referenceId?: string;
}

export const SEATTLE_311_PORTAL_URL =
  'https://data.seattle.gov/City-Administration/Customer-Service-Requests/5ngg-rpne';

export const REAL_SEATTLE_HAZARDS: HazardReport[] =
  seattleHazardsData as HazardReport[];

export const DEFAULT_MAP_CENTER: LatLng = { lat: 47.6062, lng: -122.3321 };

// Relative timestamps anchored to load time so demo reports stay fresh in any session.
const NOW = Date.now();
const minsAgo = (mins: number) => new Date(NOW - mins * 60_000).toISOString();

export const DEMO_HAZARDS: HazardReport[] = [
  {
    id: 'demo-1',
    location: 'Oakwood Ave & 4th St (Northbound)',
    category: 'Pothole',
    severity: 'High',
    note: 'Deep pothole in the right lane near the crosswalk.',
    reportedAt: minsAgo(25),
    confirmations: 4,
    isDemo: true,
    coords: { lat: 47.6115, lng: -122.3418 },
  },
  {
    id: 'demo-2',
    location: 'Riverfront Underpass, Exit 12',
    category: 'Flooding',
    severity: 'Moderate',
    note: 'Standing water covering the outer lane after rain.',
    reportedAt: minsAgo(60),
    confirmations: 3,
    isDemo: true,
    coords: { lat: 47.6012, lng: -122.3264 },
  },
  {
    id: 'demo-3',
    location: 'Maple Blvd near Central Park',
    category: 'Obstruction',
    severity: 'Moderate',
    note: 'Fallen tree branch partially blocking the shoulder.',
    reportedAt: minsAgo(120),
    confirmations: 2,
    isDemo: true,
    coords: { lat: 47.6168, lng: -122.3205 },
  },
  {
    id: 'demo-4',
    location: 'Industrial Pkwy, Mile 3',
    category: 'Poor Lighting',
    severity: 'Low',
    note: 'Two consecutive streetlights out along the curve.',
    reportedAt: minsAgo(240),
    confirmations: 1,
    isDemo: true,
    coords: { lat: 47.5965, lng: -122.3372 },
  },
];

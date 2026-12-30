export type HazardCategory = 'Pothole' | 'Flooding' | 'Obstruction' | 'Poor Lighting';
export type HazardSeverity = 'Low' | 'Moderate' | 'High';

export interface HazardReport {
  id: string;
  location: string;
  category: HazardCategory;
  severity: HazardSeverity;
  note: string;
  reportedAt: string;
  confirmations: number;
  isDemo: boolean;
  coords: { x: number; y: number }; // Percentage coordinates for the interactive demo map
}

export const DEMO_HAZARDS: HazardReport[] = [
  {
    id: 'demo-1',
    location: 'Oakwood Ave & 4th St (Northbound)',
    category: 'Pothole',
    severity: 'High',
    note: 'Deep pothole in the right lane near the crosswalk.',
    reportedAt: '25 mins ago',
    confirmations: 4,
    isDemo: true,
    coords: { x: 28, y: 36 },
  },
  {
    id: 'demo-2',
    location: 'Riverfront Underpass, Exit 12',
    category: 'Flooding',
    severity: 'Moderate',
    note: 'Standing water covering the outer lane after rain.',
    reportedAt: '1 hour ago',
    confirmations: 3,
    isDemo: true,
    coords: { x: 62, y: 54 },
  },
  {
    id: 'demo-3',
    location: 'Maple Blvd near Central Park',
    category: 'Obstruction',
    severity: 'Moderate',
    note: 'Fallen tree branch partially blocking the shoulder.',
    reportedAt: '2 hours ago',
    confirmations: 2,
    isDemo: true,
    coords: { x: 46, y: 24 },
  },
  {
    id: 'demo-4',
    location: 'Industrial Pkwy, Mile 3',
    category: 'Poor Lighting',
    severity: 'Low',
    note: 'Two consecutive streetlights out along the curve.',
    reportedAt: '4 hours ago',
    confirmations: 1,
    isDemo: true,
    coords: { x: 74, y: 72 },
  },
];

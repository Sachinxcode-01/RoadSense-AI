import {
  HazardCategory,
  HazardReport,
  HazardSeverity,
  HazardStatus,
  LatLng,
} from '../data/demoHazards';
import { isValidHazardReport } from './hazards';

const API_BASE = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');

export const isApiConfigured = API_BASE.length > 0;

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export interface CreateHazardPayload {
  location: string;
  category: HazardCategory;
  severity: HazardSeverity;
  note: string;
  coords: LatLng;
}

export interface UpdateHazardPayload {
  location?: string;
  category?: HazardCategory;
  severity?: HazardSeverity;
  note?: string;
  status?: HazardStatus;
}

export interface ApiHealth {
  status: string;
  version?: string;
  storage?: string;
  adminProtection?: boolean;
  photoAiProvider?: string;
  emailConfigured?: boolean;
}

export interface PhotoDetection {
  label: string;
  category: HazardCategory;
  severity: HazardSeverity;
  confidence: number;
  box: { x: number; y: number; w: number; h: number };
}

export interface PhotoAnalysisResult {
  category: HazardCategory;
  severity: HazardSeverity;
  confidence: number;
  summary: string;
  provider: 'yolo' | 'gemini-vision' | 'local-heuristic';
  detections?: PhotoDetection[];
}

export interface ContactPayload {
  name: string;
  email: string;
  message: string;
}

export async function fetchHealth(): Promise<ApiHealth> {
  const res = await fetch(apiUrl('/api/health'));
  if (!res.ok) throw new Error(`Health check failed (${res.status})`);
  return (await res.json()) as ApiHealth;
}

export async function fetchHazards(): Promise<HazardReport[]> {
  const res = await fetch(apiUrl('/api/hazards'));
  if (!res.ok) throw new Error(`Failed to load hazards (${res.status})`);
  const data: unknown = await res.json();
  if (!Array.isArray(data)) throw new Error('Invalid hazards response');
  return data.filter(isValidHazardReport);
}

export async function createHazard(payload: CreateHazardPayload): Promise<HazardReport> {
  const res = await fetch(apiUrl('/api/hazards'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Failed to submit hazard (${res.status})`);
  const data: unknown = await res.json();
  if (!isValidHazardReport(data)) throw new Error('Invalid created hazard response');
  return data;
}

export async function updateHazard(
  id: string,
  payload: UpdateHazardPayload
): Promise<HazardReport> {
  const res = await fetch(apiUrl(`/api/hazards/${encodeURIComponent(id)}`), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Failed to update hazard (${res.status})`);
  const data: unknown = await res.json();
  if (!isValidHazardReport(data)) throw new Error('Invalid updated hazard response');
  return data;
}

export async function setHazardConfirmation(
  id: string,
  action: 'confirm' | 'unconfirm'
): Promise<HazardReport> {
  const res = await fetch(apiUrl(`/api/hazards/${encodeURIComponent(id)}/confirm`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action }),
  });
  if (!res.ok) throw new Error(`Failed to update confirmation (${res.status})`);
  const data: unknown = await res.json();
  if (!isValidHazardReport(data)) throw new Error('Invalid confirmation response');
  return data;
}

export async function deleteHazard(id: string): Promise<void> {
  const res = await fetch(apiUrl(`/api/hazards/${encodeURIComponent(id)}`), {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(`Failed to delete hazard (${res.status})`);
}

export async function sendContactFeedback(payload: ContactPayload): Promise<void> {
  const res = await fetch(apiUrl('/api/contact'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Failed to send feedback (${res.status})`);
}

export type CityKey = 'seattle' | 'sf' | 'chicago' | 'nyc';

export interface CityInfo {
  key: CityKey;
  label: string;
  source: string;
  portalUrl: string;
  center: LatLng;
}

export const SUPPORTED_CITIES: readonly CityInfo[] = [
  {
    key: 'seattle',
    label: 'Seattle, WA',
    source: 'seattle-311',
    portalUrl: 'https://data.seattle.gov/City-Administration/Customer-Service-Requests/5ngg-rpne',
    center: { lat: 47.6062, lng: -122.3321 },
  },
  {
    key: 'sf',
    label: 'San Francisco, CA',
    source: 'sf-311',
    portalUrl: 'https://data.sf.gov/City-Infrastructure/311-Cases/vw6y-z8j6',
    center: { lat: 37.7749, lng: -122.4194 },
  },
  {
    key: 'chicago',
    label: 'Chicago, IL',
    source: 'chicago-311',
    portalUrl: 'https://data.cityofchicago.org/Service-Requests/311-Service-Requests/v6vf-nfxy',
    center: { lat: 41.8781, lng: -87.6298 },
  },
  {
    key: 'nyc',
    label: 'New York City, NY',
    source: 'nyc-311',
    portalUrl: 'https://data.cityofnewyork.us/Social-Services/311-Service-Requests-from-2010-to-Present/erm2-nwe9',
    center: { lat: 40.7128, lng: -74.006 },
  },
];

export function getCityBySource(source?: string): CityInfo | undefined {
  return SUPPORTED_CITIES.find((c) => c.source === source);
}

export interface SyncHazardsResult {
  city?: CityKey;
  cityLabel?: string;
  synced: number;
  inserted: number;
  updated: number;
  source: string;
  fetchedAt?: string;
}

export async function syncHazards(
  limit = 40,
  city: CityKey = 'seattle'
): Promise<SyncHazardsResult> {
  const res = await fetch(
    apiUrl(
      `/api/hazards/sync?city=${encodeURIComponent(city)}&limit=${encodeURIComponent(String(limit))}`
    ),
    { method: 'POST' }
  );
  if (!res.ok) throw new Error(`Failed to sync live 311 data (${res.status})`);
  return (await res.json()) as SyncHazardsResult;
}

export async function analyzeHazardPhoto(
  imageBase64: string,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp'
): Promise<PhotoAnalysisResult> {
  const res = await fetch(apiUrl('/api/hazards/analyze-photo'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageBase64, mimeType }),
  });
  if (!res.ok) {
    let detail = `Photo analysis failed (${res.status})`;
    try {
      const err = (await res.json()) as { detail?: string };
      if (err.detail) detail = err.detail;
    } catch {
      // Keep fallback message.
    }
    throw new Error(detail);
  }
  return (await res.json()) as PhotoAnalysisResult;
}

export function getExportCsvUrl(): string {
  return apiUrl('/api/hazards/export');
}

interface CivicCityClientConfig {
  info: CityInfo;
  endpoint: string;
  bounds: [number, number, number, number];
  select: string;
  typeField: string;
  dateField: string;
  latField: string;
  lngField: string;
  locationField: string;
  statusField: string;
  idField: string;
  departmentField: string;
  areaField?: string;
  categoryQueries: Record<HazardCategory, string[]>;
}

const CITY_CLIENT_CONFIGS: Record<CityKey, CivicCityClientConfig> = {
  seattle: {
    info: SUPPORTED_CITIES[0],
    endpoint: 'https://data.seattle.gov/resource/5ngg-rpne.json',
    bounds: [47.45, 47.75, -122.46, -122.22],
    select:
      'servicerequestnumber,webintakeservicerequests,departmentname,createddate,methodreceivedname,servicerequeststatusname,location,latitude,longitude,community_reporting_area',
    typeField: 'webintakeservicerequests',
    dateField: 'createddate',
    latField: 'latitude',
    lngField: 'longitude',
    locationField: 'location',
    statusField: 'servicerequeststatusname',
    idField: 'servicerequestnumber',
    departmentField: 'departmentname',
    areaField: 'community_reporting_area',
    categoryQueries: {
      Pothole: ['Pothole'],
      Flooding: ['Clogged Storm Drain'],
      Obstruction: ['Overgrown Vegetation', 'Snow and Ice', 'Damaged Sidewalk'],
      'Poor Lighting': ['Streetlight Maintenance'],
    },
  },
  sf: {
    info: SUPPORTED_CITIES[1],
    endpoint: 'https://data.sf.gov/resource/vw6y-z8j6.json',
    bounds: [37.7, 37.84, -122.52, -122.35],
    select:
      'service_request_id,service_name,service_subtype,agency_responsible,requested_datetime,status_description,address,lat,long,neighborhoods_sffind_boundaries',
    typeField: 'service_name',
    dateField: 'requested_datetime',
    latField: 'lat',
    lngField: 'long',
    locationField: 'address',
    statusField: 'status_description',
    idField: 'service_request_id',
    departmentField: 'agency_responsible',
    areaField: 'neighborhoods_sffind_boundaries',
    categoryQueries: {
      Pothole: ['Street Defect'],
      Flooding: ['Sewer'],
      Obstruction: ['Blocked Street and Sidewalk', 'Tree Maintenance'],
      'Poor Lighting': ['Streetlights'],
    },
  },
  chicago: {
    info: SUPPORTED_CITIES[2],
    endpoint: 'https://data.cityofchicago.org/resource/v6vf-nfxy.json',
    bounds: [41.64, 42.03, -87.95, -87.52],
    select:
      'sr_number,sr_type,owner_department,created_date,status,street_address,latitude,longitude,community_area',
    typeField: 'sr_type',
    dateField: 'created_date',
    latField: 'latitude',
    lngField: 'longitude',
    locationField: 'street_address',
    statusField: 'status',
    idField: 'sr_number',
    departmentField: 'owner_department',
    areaField: 'community_area',
    categoryQueries: {
      Pothole: ['Pothole in Street Complaint', 'Alley Pothole Complaint'],
      Flooding: ['Sewer Cleaning Inspection Request'],
      Obstruction: ['Tree Debris Clean-Up Request', 'Tree Emergency'],
      'Poor Lighting': ['Street Light Out Complaint', 'Alley Light Out Complaint'],
    },
  },
  nyc: {
    info: SUPPORTED_CITIES[3],
    endpoint: 'https://data.cityofnewyork.us/resource/erm2-nwe9.json',
    bounds: [40.49, 40.92, -74.26, -73.7],
    select:
      'unique_key,complaint_type,descriptor,agency_name,created_date,status,incident_address,street_name,intersection_street_1,intersection_street_2,latitude,longitude,borough',
    typeField: 'complaint_type',
    dateField: 'created_date',
    latField: 'latitude',
    lngField: 'longitude',
    locationField: 'incident_address',
    statusField: 'status',
    idField: 'unique_key',
    departmentField: 'agency_name',
    areaField: 'borough',
    categoryQueries: {
      Pothole: ['Street Condition'],
      Flooding: ['Sewer Maintenance', 'Water Maintenance'],
      Obstruction: ['Damaged Tree', 'Blocked Driveway'],
      'Poor Lighting': ['Street Light Condition'],
    },
  },
};

const CLOSED_STATUSES = new Set(['closed', 'completed', 'resolved', 'cancelled', 'canceled']);

function formatCivicLocation(raw: string): string {
  const cleaned = raw
    .replace(/,\s*virtual\b/gi, '')
    .replace(/,\s*us\s*$/i, '')
    .replace(/,\s*(SEATTLE,\s*WA|SAN FRANCISCO,\s*CA)/i, '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\s+\d{5}$/, '');
  return cleaned
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .replace(/\b(Ne|Nw|Se|Sw|Wa|Ca|Il|Ny)\b/g, (m) => m.toUpperCase())
    .replace(/(\d)(St|Nd|Rd|Th)\b/g, (_, d: string, s: string) => `${d}${s.toLowerCase()}`)
    .slice(0, 200);
}

function deriveCivicSeverity(
  category: HazardCategory,
  intakeType: string,
  statusName: string,
  ageDays: number
): HazardSeverity {
  if (CLOSED_STATUSES.has(statusName.toLowerCase())) return 'Low';
  const lowType = intakeType.toLowerCase();
  if (lowType.includes('snow') || lowType.includes('emergency')) return 'High';
  if (category === 'Pothole') return ageDays >= 3 ? 'High' : 'Moderate';
  if (category === 'Flooding') return ageDays <= 3 ? 'High' : 'Moderate';
  if (category === 'Obstruction') return 'Moderate';
  return 'Low';
}

export async function fetchLiveCity311(
  city: CityKey = 'seattle',
  limit = 40
): Promise<HazardReport[]> {
  const cfg = CITY_CLIENT_CONFIGS[city];
  const safeLimit = Math.max(4, Math.min(100, limit));
  const perCategory = Math.max(1, Math.ceil(safeLimit / 4));
  const nowMs = Date.now();
  const seenIds = new Set<string>();
  const results: HazardReport[] = [];

  const entries = Object.entries(cfg.categoryQueries) as [HazardCategory, string[]][];
  await Promise.all(
    entries.map(async ([category, intakeTypes]) => {
      const inList = intakeTypes.map((t) => `'${t.replace(/'/g, "''")}'`).join(',');
      const params = new URLSearchParams({
        $select: cfg.select,
        $where: `${cfg.typeField} IN (${inList}) AND ${cfg.latField} IS NOT NULL AND ${cfg.lngField} IS NOT NULL`,
        $order: `${cfg.dateField} DESC`,
        $limit: String(Math.min(150, perCategory * 4)),
      });
      const res = await fetch(`${cfg.endpoint}?${params.toString()}`);
      if (!res.ok) throw new Error(`${cfg.info.label} Open Data request failed (${res.status})`);
      const rows = (await res.json()) as unknown;
      if (!Array.isArray(rows)) throw new Error(`Unexpected ${cfg.info.label} response`);

      const bySpot = new Map<string, HazardReport>();
      let added = 0;

      for (const raw of rows as Record<string, string | undefined>[]) {
        const refId = (raw[cfg.idField] ?? '').trim();
        const id = `${city}-${refId}`;
        if (!refId || seenIds.has(id)) continue;

        let rawLoc = (raw[cfg.locationField] ?? '').trim();
        if (!rawLoc && city === 'nyc') {
          const s1 = (raw.intersection_street_1 ?? '').trim();
          const s2 = (raw.intersection_street_2 ?? '').trim();
          rawLoc = s1 && s2 ? `${s1} & ${s2}` : (raw.street_name ?? '').trim();
        }
        const location = formatCivicLocation(rawLoc);
        const lat = Number(raw[cfg.latField]);
        const lng = Number(raw[cfg.lngField]);
        const [minLat, maxLat, minLng, maxLng] = cfg.bounds;
        if (
          !location ||
          !Number.isFinite(lat) ||
          !Number.isFinite(lng) ||
          lat < minLat ||
          lat > maxLat ||
          lng < minLng ||
          lng > maxLng
        ) {
          continue;
        }

        seenIds.add(id);
        const spotKey = `${category}:${location.toLowerCase()}`;
        const existing = bySpot.get(spotKey);
        if (existing) {
          existing.confirmations += 1;
          continue;
        }
        if (added >= perCategory) continue;

        const intakeType = (raw[cfg.typeField] ?? category).trim();
        const descriptor = (raw.descriptor ?? raw.service_subtype ?? '').trim();
        const typeLabel =
          descriptor && !intakeType.toLowerCase().includes(descriptor.toLowerCase())
            ? `${intakeType} - ${descriptor}`
            : intakeType;
        const statusName = (raw[cfg.statusField] ?? 'Open').trim();
        const status: HazardStatus = CLOSED_STATUSES.has(statusName.toLowerCase())
          ? 'Resolved'
          : 'Active';
        const rawDate = (raw[cfg.dateField] ?? '').trim();
        const parsedMs = Date.parse(rawDate.endsWith('Z') ? rawDate : `${rawDate}Z`);
        const reportedAt = Number.isNaN(parsedMs)
          ? new Date(nowMs).toISOString()
          : new Date(parsedMs).toISOString();
        const ageDays = Number.isNaN(parsedMs) ? 0 : Math.max(0, (nowMs - parsedMs) / 86_400_000);
        const severity = deriveCivicSeverity(category, intakeType, statusName, ageDays);

        const noteParts = [`${cfg.info.label} 311 (${typeLabel}) · SR #${refId} · Status: ${statusName}`];
        const area = cfg.areaField ? (raw[cfg.areaField] ?? '').trim() : '';
        if (area) {
          noteParts.push(`Area: ${area.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase())}`);
        }
        const dept = (raw[cfg.departmentField] ?? '').trim();
        if (dept) noteParts.push(`Dept: ${dept}`);
        const method = (raw.methodreceivedname ?? '').trim();
        if (method) noteParts.push(`Via: ${method}`);

        const item: HazardReport = {
          id,
          location,
          category,
          severity,
          note: noteParts.join(' | ').slice(0, 1000),
          reportedAt,
          confirmations: 1,
          isDemo: false,
          coords: {
            lat: Math.round(lat * 100_000) / 100_000,
            lng: Math.round(lng * 100_000) / 100_000,
          },
          status,
          source: cfg.info.source,
          referenceId: refId,
        };
        bySpot.set(spotKey, item);
        results.push(item);
        added += 1;
      }
    })
  );

  results.sort((a, b) => Date.parse(b.reportedAt) - Date.parse(a.reportedAt));
  return results.slice(0, safeLimit);
}

export async function fetchLiveSeattle311(limit = 40): Promise<HazardReport[]> {
  return fetchLiveCity311('seattle', limit);
}

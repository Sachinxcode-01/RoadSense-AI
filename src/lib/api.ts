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

export interface SyncHazardsResult {
  synced: number;
  inserted: number;
  updated: number;
  source: string;
  fetchedAt?: string;
}

export async function syncHazards(limit = 40): Promise<SyncHazardsResult> {
  const res = await fetch(apiUrl(`/api/hazards/sync?limit=${encodeURIComponent(String(limit))}`), {
    method: 'POST',
  });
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

const SEATTLE_311_ENDPOINT = 'https://data.seattle.gov/resource/5ngg-rpne.json';

const SEATTLE_CATEGORY_QUERIES: Record<HazardCategory, string[]> = {
  Pothole: ['Pothole'],
  Flooding: ['Clogged Storm Drain'],
  Obstruction: ['Overgrown Vegetation', 'Snow and Ice', 'Damaged Sidewalk'],
  'Poor Lighting': ['Streetlight Maintenance'],
};

const CLOSED_STATUSES = new Set(['closed', 'completed', 'resolved', 'cancelled', 'canceled']);

function formatSeattleLocation(raw: string): string {
  const cleaned = raw
    .replace(/,\s*SEATTLE,\s*WA/i, '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\s+\d{5}$/, '');
  return cleaned
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .replace(/\b(Ne|Nw|Se|Sw|Wa)\b/g, (m) => m.toUpperCase())
    .replace(/(\d)(St|Nd|Rd|Th)\b/g, (_, d: string, s: string) => `${d}${s.toLowerCase()}`)
    .slice(0, 200);
}

function deriveSeattleSeverity(
  category: HazardCategory,
  intakeType: string,
  statusName: string,
  ageDays: number
): HazardSeverity {
  if (CLOSED_STATUSES.has(statusName.toLowerCase())) return 'Low';
  if (intakeType === 'Snow and Ice') return 'High';
  if (category === 'Pothole') return ageDays >= 3 ? 'High' : 'Moderate';
  if (category === 'Flooding') return ageDays <= 3 ? 'High' : 'Moderate';
  if (category === 'Obstruction') return 'Moderate';
  return 'Low';
}

interface RawSeattleRecord {
  servicerequestnumber?: string;
  webintakeservicerequests?: string;
  departmentname?: string;
  createddate?: string;
  methodreceivedname?: string;
  servicerequeststatusname?: string;
  location?: string;
  latitude?: string;
  longitude?: string;
  community_reporting_area?: string;
}

export async function fetchLiveSeattle311(limit = 40): Promise<HazardReport[]> {
  const safeLimit = Math.max(4, Math.min(100, limit));
  const perCategory = Math.max(1, Math.ceil(safeLimit / 4));
  const nowMs = Date.now();
  const seenIds = new Set<string>();
  const results: HazardReport[] = [];

  const entries = Object.entries(SEATTLE_CATEGORY_QUERIES) as [HazardCategory, string[]][];
  await Promise.all(
    entries.map(async ([category, intakeTypes]) => {
      const inList = intakeTypes.map((t) => `'${t.replace(/'/g, "''")}'`).join(',');
      const params = new URLSearchParams({
        $select:
          'servicerequestnumber,webintakeservicerequests,departmentname,createddate,methodreceivedname,servicerequeststatusname,location,latitude,longitude,community_reporting_area',
        $where: `webintakeservicerequests IN (${inList}) AND latitude IS NOT NULL AND longitude IS NOT NULL AND location IS NOT NULL`,
        $order: 'createddate DESC',
        $limit: String(Math.min(150, perCategory * 4)),
      });
      const res = await fetch(`${SEATTLE_311_ENDPOINT}?${params.toString()}`);
      if (!res.ok) throw new Error(`Seattle Open Data request failed (${res.status})`);
      const rows = (await res.json()) as unknown;
      if (!Array.isArray(rows)) throw new Error('Unexpected Seattle Open Data response');

      const bySpot = new Map<string, HazardReport>();
      let added = 0;

      for (const raw of rows as RawSeattleRecord[]) {
        const srNumber = (raw.servicerequestnumber ?? '').trim();
        const id = `seattle-${srNumber}`;
        if (!srNumber || seenIds.has(id)) continue;

        const location = formatSeattleLocation(raw.location ?? '');
        const lat = Number(raw.latitude);
        const lng = Number(raw.longitude);
        if (
          !location ||
          !Number.isFinite(lat) ||
          !Number.isFinite(lng) ||
          lat < 47.45 ||
          lat > 47.75 ||
          lng < -122.46 ||
          lng > -122.22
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

        const intakeType = (raw.webintakeservicerequests ?? category).trim();
        const statusName = (raw.servicerequeststatusname ?? 'Open').trim();
        const status: HazardStatus = CLOSED_STATUSES.has(statusName.toLowerCase())
          ? 'Resolved'
          : 'Active';
        const rawDate = (raw.createddate ?? '').trim();
        const parsedMs = Date.parse(rawDate.endsWith('Z') ? rawDate : `${rawDate}Z`);
        const reportedAt = Number.isNaN(parsedMs)
          ? new Date(nowMs).toISOString()
          : new Date(parsedMs).toISOString();
        const ageDays = Number.isNaN(parsedMs) ? 0 : Math.max(0, (nowMs - parsedMs) / 86_400_000);
        const severity = deriveSeattleSeverity(category, intakeType, statusName, ageDays);

        const noteParts = [`Seattle 311 (${intakeType}) · SR #${srNumber} · Status: ${statusName}`];
        if (raw.community_reporting_area) {
          noteParts.push(
            `Area: ${raw.community_reporting_area
              .trim()
              .toLowerCase()
              .replace(/\b\w/g, (ch) => ch.toUpperCase())}`
          );
        }
        if (raw.departmentname) noteParts.push(`Dept: ${raw.departmentname.trim()}`);
        if (raw.methodreceivedname) noteParts.push(`Via: ${raw.methodreceivedname.trim()}`);

        const item: HazardReport = {
          id,
          location,
          category,
          severity,
          note: noteParts.join(' | ').slice(0, 1000),
          reportedAt,
          confirmations: 1,
          isDemo: false,
          coords: { lat: Math.round(lat * 100_000) / 100_000, lng: Math.round(lng * 100_000) / 100_000 },
          status,
          source: 'seattle-311',
          referenceId: srNumber,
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

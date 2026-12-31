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

export function getExportCsvUrl(): string {
  return apiUrl('/api/hazards/export');
}

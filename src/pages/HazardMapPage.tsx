import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  Pencil,
  RefreshCw,
  Route,
  Search,
  Sparkles,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { HazardIcon } from '../components/HazardIcon';
import { LeafletMap } from '../components/LeafletMap';
import {
  DEFAULT_MAP_CENTER,
  HazardCategory,
  HazardReport,
  HazardSeverity,
  HazardStatus,
  LatLng,
  SEATTLE_311_PORTAL_URL,
} from '../data/demoHazards';
import {
  CityKey,
  PhotoAnalysisResult,
  SUPPORTED_CITIES,
  SyncHazardsResult,
  UpdateHazardPayload,
  analyzeHazardPhoto,
  getCityBySource,
} from '../lib/api';
import {
  RoutePlan,
  fetchDrivingRoute,
  findHazardsAlongRoute,
  formatDistance,
  formatDuration,
  geocodePlace,
} from '../lib/route';
import {
  HAZARD_CATEGORIES,
  HAZARD_SEVERITIES,
  SortOption,
  filterAndSortHazards,
  formatRelativeTime,
  getSeverityBadgeClass,
  hazardsToCsv,
  roundCoord,
  summarizeHazards,
} from '../lib/hazards';

interface HazardMapPageProps {
  hazards: HazardReport[];
  confirmedIds: string[];
  isLoading: boolean;
  apiMode: boolean;
  apiError: string | null;
  initialSelectedId?: string | null;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
  onAddHazard: (input: {
    location: string;
    category: HazardCategory;
    severity: HazardSeverity;
    note: string;
    coords: LatLng;
  }) => Promise<HazardReport>;
  onConfirmHazard: (id: string) => Promise<void>;
  onToggleStatus: (id: string, nextStatus: HazardStatus) => Promise<void>;
  onUpdateHazard: (id: string, payload: UpdateHazardPayload) => Promise<void>;
  onDeleteHazard: (id: string) => Promise<void>;
  onSyncLive: (city: CityKey) => Promise<SyncHazardsResult>;
}

const CATEGORIES: ('All' | HazardCategory)[] = ['All', ...HAZARD_CATEGORIES];
const SEVERITIES: ('All' | HazardSeverity)[] = ['All', ...HAZARD_SEVERITIES];
const STATUSES: ('All' | HazardStatus)[] = ['All', 'Active', 'Resolved'];
const NOTE_MAX = 1000;

export function HazardMapPage({
  hazards,
  confirmedIds,
  isLoading,
  apiMode,
  apiError,
  initialSelectedId,
  onNotify,
  onAddHazard,
  onConfirmHazard,
  onToggleStatus,
  onUpdateHazard,
  onDeleteHazard,
  onSyncLive,
}: HazardMapPageProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | HazardCategory>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | HazardSeverity>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | HazardStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [selectedId, setSelectedId] = useState<string>(
    initialSelectedId ?? hazards[0]?.id ?? ''
  );
  const [draftCoords, setDraftCoords] = useState<LatLng | null>(null);
  const [focusCoords, setFocusCoords] = useState<LatLng | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [selectedCity, setSelectedCity] = useState<CityKey>('seattle');
  const [isSyncing, setIsSyncing] = useState(false);

  // Pre-trip route corridor planner state
  const [routeStartInput, setRouteStartInput] = useState('');
  const [routeEndInput, setRouteEndInput] = useState('');
  const [corridorMeters, setCorridorMeters] = useState<number>(500);
  const [routePlan, setRoutePlan] = useState<RoutePlan | null>(null);
  const [isRouting, setIsRouting] = useState(false);
  const [onlyCorridor, setOnlyCorridor] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Inline edit state for user-submitted reports
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLocation, setEditLocation] = useState('');
  const [editCategory, setEditCategory] = useState<HazardCategory>('Pothole');
  const [editSeverity, setEditSeverity] = useState<HazardSeverity>('Moderate');
  const [editNote, setEditNote] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Optional photo analysis state
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [photoAnalysis, setPhotoAnalysis] = useState<PhotoAnalysisResult | null>(null);
  const [isAnalyzingPhoto, setIsAnalyzingPhoto] = useState(false);

  // Form state
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<HazardCategory>('Pothole');
  const [severity, setSeverity] = useState<HazardSeverity>('Moderate');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialSelectedId) return;
    setSelectedId(initialSelectedId);
    const match = hazards.find((h) => h.id === initialSelectedId);
    if (match) setFocusCoords({ ...match.coords });
  }, [initialSelectedId, hazards]);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { All: hazards.length };
    for (const h of hazards) {
      map[h.category] = (map[h.category] ?? 0) + 1;
    }
    return map;
  }, [hazards]);

  const baseFiltered = useMemo(
    () =>
      filterAndSortHazards(
        hazards,
        categoryFilter,
        severityFilter,
        sortBy,
        searchQuery,
        statusFilter
      ),
    [hazards, categoryFilter, severityFilter, sortBy, searchQuery, statusFilter]
  );

  const corridorMatches = useMemo(
    () =>
      routePlan
        ? findHazardsAlongRoute(baseFiltered, routePlan.coordinates, corridorMeters)
        : [],
    [baseFiltered, routePlan, corridorMeters]
  );

  const corridorHazardIds = useMemo(
    () => new Set(corridorMatches.map((m) => m.hazard.id)),
    [corridorMatches]
  );

  const corridorDistanceById = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of corridorMatches) map.set(m.hazard.id, m.distanceMeters);
    return map;
  }, [corridorMatches]);

  const filtered = useMemo(
    () =>
      routePlan && onlyCorridor
        ? baseFiltered.filter((h) => corridorHazardIds.has(h.id))
        : baseFiltered,
    [baseFiltered, routePlan, onlyCorridor, corridorHazardIds]
  );

  const summary = useMemo(() => summarizeHazards(filtered), [filtered]);

  const selectedHazard =
    filtered.find((h) => h.id === selectedId) ?? filtered[0] ?? null;

  const isSelectedConfirmed = selectedHazard
    ? confirmedIds.includes(selectedHazard.id)
    : false;

  const hasActiveFilters =
    categoryFilter !== 'All' ||
    severityFilter !== 'All' ||
    statusFilter !== 'All' ||
    searchQuery.trim().length > 0;

  const handleSelectHazard = (id: string) => {
    setSelectedId(id);
    setConfirmDeleteId(null);
    setEditingId(null);
    const match = hazards.find((h) => h.id === id);
    if (match) {
      setFocusCoords({ ...match.coords });
    }
  };

  const handleStartEdit = (hazard: HazardReport) => {
    setEditingId(hazard.id);
    setEditLocation(hazard.location);
    setEditCategory(hazard.category);
    setEditSeverity(hazard.severity);
    setEditNote(hazard.note);
    setConfirmDeleteId(null);
  };

  const handleSaveEdit = async (e: FormEvent, id: string) => {
    e.preventDefault();
    const trimmed = editLocation.trim();
    if (!trimmed) {
      onNotify('error', 'Location cannot be empty.');
      return;
    }
    setIsSavingEdit(true);
    try {
      await onUpdateHazard(id, {
        location: trimmed,
        category: editCategory,
        severity: editSeverity,
        note: editNote.trim() || 'No additional notes provided.',
      });
      setEditingId(null);
      onNotify('success', 'Hazard report updated.');
    } catch {
      onNotify('error', 'Could not save report changes.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleClearPhoto = () => {
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoPreviewUrl(null);
    setPhotoAnalysis(null);
  };

  const handlePhotoSelected = async (file: File | null) => {
    if (!file) return;
    const allowed: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      onNotify('error', 'Upload a JPEG, PNG, or WebP photo.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      onNotify('error', 'Photo must be 4 MB or smaller.');
      return;
    }

    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoPreviewUrl(URL.createObjectURL(file));
    setPhotoAnalysis(null);

    if (!apiMode) {
      onNotify('info', 'Connect the FastAPI backend to enable AI photo analysis.');
      return;
    }

    setIsAnalyzingPhoto(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const result = await analyzeHazardPhoto(
        dataUrl,
        file.type as 'image/jpeg' | 'image/png' | 'image/webp'
      );
      setPhotoAnalysis(result);
      setCategory(result.category);
      setSeverity(result.severity);
      onNotify(
        'success',
        `Suggested ${result.category} (${result.severity}) via ${
          result.provider === 'yolo'
            ? 'YOLO'
            : result.provider === 'gemini-vision'
            ? 'Gemini Vision'
            : 'local heuristic'
        }.`
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Could not analyze photo right now.'
      );
    } finally {
      setIsAnalyzingPhoto(false);
    }
  };

  const handleResetFilters = () => {
    setCategoryFilter('All');
    setSeverityFilter('All');
    setStatusFilter('All');
    setSearchQuery('');
  };

  const handleSyncClick = async () => {
    setIsSyncing(true);
    const cityInfo = SUPPORTED_CITIES.find((c) => c.key === selectedCity) ?? SUPPORTED_CITIES[0];
    try {
      const result = await onSyncLive(selectedCity);
      setFocusCoords({ ...cityInfo.center });
      onNotify(
        'success',
        `Synced ${result.synced} ${cityInfo.label} 311 reports (${result.inserted} new, ${result.updated} refreshed).`
      );
    } catch {
      onNotify('error', `Could not reach ${cityInfo.label} Open Data right now. Try again shortly.`);
    } finally {
      setIsSyncing(false);
    }
  };

  const handlePlanRoute = async (e: FormEvent) => {
    e.preventDefault();
    if (!routeStartInput.trim() || !routeEndInput.trim()) {
      setRouteError('Enter both a start and destination location.');
      return;
    }
    setRouteError(null);
    setIsRouting(true);
    const cityInfo = SUPPORTED_CITIES.find((c) => c.key === selectedCity) ?? SUPPORTED_CITIES[0];
    try {
      const [startGeo, endGeo] = await Promise.all([
        geocodePlace(routeStartInput, cityInfo.center),
        geocodePlace(routeEndInput, cityInfo.center),
      ]);
      const plan = await fetchDrivingRoute(
        startGeo.coords,
        endGeo.coords,
        startGeo.label,
        endGeo.label
      );
      setRoutePlan(plan);
      setOnlyCorridor(true);
      const count = findHazardsAlongRoute(baseFiltered, plan.coordinates, corridorMeters).length;
      onNotify(
        'success',
        `Route plotted (${formatDistance(plan.distanceMeters)}, ${formatDuration(plan.durationSeconds)}): ${count} hazard${count === 1 ? '' : 's'} within ${formatDistance(corridorMeters)}.`
      );
    } catch (err) {
      setRouteError(err instanceof Error ? err.message : 'Could not calculate route.');
    } finally {
      setIsRouting(false);
    }
  };

  const handleClearRoute = () => {
    setRoutePlan(null);
    setOnlyCorridor(false);
    setRouteError(null);
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      onNotify(
        'error',
        'Geolocation is unavailable in this browser. Click the map to place a pin.'
      );
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextCoords: LatLng = {
          lat: roundCoord(pos.coords.latitude),
          lng: roundCoord(pos.coords.longitude),
        };
        setDraftCoords(nextCoords);
        setFocusCoords(nextCoords);
        setIsLocating(false);
        onNotify(
          'info',
          `Draft pin placed at ${nextCoords.lat.toFixed(4)}, ${nextCoords.lng.toFixed(4)}.`
        );
      },
      () => {
        setIsLocating(false);
        onNotify(
          'error',
          'Could not read your location. Allow permission or click the map instead.'
        );
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleCopyCoords = async (hazard: HazardReport) => {
    const text = `${hazard.coords.lat.toFixed(4)}, ${hazard.coords.lng.toFixed(4)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(hazard.id);
      onNotify('success', `Copied coordinates (${text}).`);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === hazard.id ? null : prev));
      }, 2000);
    } catch {
      onNotify('error', 'Clipboard access was blocked. Copy the coordinates manually.');
    }
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      onNotify('info', 'No visible reports to export.');
      return;
    }
    const csv = hazardsToCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'roadsense-hazards.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify('success', `Exported ${filtered.length} hazard report${filtered.length === 1 ? '' : 's'} to CSV.`);
  };

  const handleConfirmClick = async (id: string) => {
    const alreadyConfirmed = confirmedIds.includes(id);
    try {
      await onConfirmHazard(id);
      onNotify(
        'success',
        alreadyConfirmed ? 'Confirmation removed.' : 'Thanks — hazard confirmed still present.'
      );
    } catch {
      onNotify('error', 'Could not update confirmation right now. Try again.');
    }
  };

  const handleDeleteConfirm = async (id: string) => {
    try {
      await onDeleteHazard(id);
      setConfirmDeleteId(null);
      if (selectedId === id) {
        setSelectedId('');
      }
      onNotify('success', 'Hazard report deleted.');
    } catch {
      onNotify('error', 'Could not delete the report right now.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!location.trim()) {
      const message = 'Enter a road name, intersection, or landmark.';
      setLocationError(message);
      onNotify('error', message);
      return;
    }

    setLocationError(null);
    setIsSubmitting(true);

    const coords = draftCoords ?? DEFAULT_MAP_CENTER;

    try {
      const created = await onAddHazard({
        location: location.trim(),
        category,
        severity,
        note: note.trim() || 'No additional notes provided.',
        coords,
      });

      setCategoryFilter('All');
      setSeverityFilter('All');
      setStatusFilter('All');
      setSearchQuery('');
      setSelectedId(created.id);
      setFocusCoords({ ...created.coords });
      setDraftCoords(null);
      setLocation('');
      setNote('');
      handleClearPhoto();
      onNotify(
        'success',
        apiMode
          ? 'Report saved to the shared backend.'
          : 'Report saved locally in this browser.'
      );
    } catch {
      onNotify('error', 'Failed to submit report. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container map-page">
      <div className="map-header">
        <div>
          <h1>Hazard Map</h1>
          <p className="map-header-sub tabular-nums">
            {isLoading
              ? 'Loading reports...'
              : `Showing ${filtered.length} of ${hazards.length} report${hazards.length === 1 ? '' : 's'} · ${apiMode ? 'Connected API + Seattle 311' : 'Seattle 311 Snapshot'}`}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <label htmlFor="civic-city-select" className="sr-only">
            Select city open data source
          </label>
          <select
            id="civic-city-select"
            className="form-select"
            style={{ width: 'auto', minHeight: 34, padding: '0.25rem 0.65rem', fontSize: '0.83rem' }}
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value as CityKey)}
            disabled={isSyncing}
          >
            {SUPPORTED_CITIES.map((city) => (
              <option key={city.key} value={city.key}>
                {city.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => void handleSyncClick()}
            disabled={isSyncing}
          >
            <RefreshCw
              size={15}
              aria-hidden="true"
              className={isSyncing ? 'rs-spin' : undefined}
            />
            {isSyncing ? 'Syncing...' : 'Sync live 311'}
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
          >
            <Download size={15} aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      {apiError && (
        <div className="alert-box alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
          <span>{apiError}</span>
        </div>
      )}

      <div className="map-stats-bar" aria-label="Filtered hazard summary">
        <div className="map-stat">
          <span className="map-stat-label">Visible</span>
          <span className="map-stat-value">{summary.total}</span>
        </div>
        <div className="map-stat">
          <span className="map-stat-label">High severity</span>
          <span className={`map-stat-value ${summary.highCount > 0 ? 'high' : ''}`}>
            {summary.highCount}
          </span>
        </div>
        <div className="map-stat">
          <span className="map-stat-label">Confirmations</span>
          <span className="map-stat-value">{summary.totalConfirmations}</span>
        </div>
        <div className="map-stat">
          <span className="map-stat-label">Top type</span>
          <span className="map-stat-value" style={{ fontSize: '0.96rem' }}>
            {summary.topCategory ?? '—'}
          </span>
        </div>
      </div>

      <div className="map-toolbar">
        <div className="toolbar-row">
          <div className="search-wrap">
            <Search size={16} className="search-icon" aria-hidden="true" />
            <label htmlFor="hazard-search" className="sr-only">
              Search hazard reports
            </label>
            <input
              id="hazard-search"
              type="search"
              className="search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search street, intersection, or note..."
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                <X size={15} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="filter-row" role="group" aria-label="Filter hazards by category">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={categoryFilter === cat}
                className={`pill-btn ${categoryFilter === cat ? 'active' : ''}`}
                onClick={() => setCategoryFilter(cat)}
              >
                {cat !== 'All' && <HazardIcon category={cat} size={14} />}
                <span>{cat}</span>
                <span className="pill-count">{categoryCounts[cat] ?? 0}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="toolbar-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
            <div className="filter-row" role="group" aria-label="Filter hazards by severity">
              <span className="filter-label">Severity</span>
              {SEVERITIES.map((sev) => (
                <button
                  key={sev}
                  type="button"
                  aria-pressed={severityFilter === sev}
                  className={`pill-btn ${severityFilter === sev ? 'active' : ''}`}
                  style={{ minHeight: 32, padding: '0.2rem 0.7rem', fontSize: '0.8rem' }}
                  onClick={() => setSeverityFilter(sev)}
                >
                  {sev}
                </button>
              ))}
            </div>

            <div className="filter-row" role="group" aria-label="Filter hazards by status">
              <span className="filter-label">Status</span>
              {STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  aria-pressed={statusFilter === st}
                  className={`pill-btn ${statusFilter === st ? 'active' : ''}`}
                  style={{ minHeight: 32, padding: '0.2rem 0.7rem', fontSize: '0.8rem' }}
                  onClick={() => setStatusFilter(st)}
                >
                  {st}
                </button>
              ))}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={handleResetFilters}
              >
                Reset
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <label htmlFor="hazard-sort" className="filter-label" style={{ marginRight: 0 }}>
              Sort
            </label>
            <select
              id="hazard-sort"
              className="form-select"
              style={{ width: 'auto', minHeight: 34, padding: '0.25rem 0.7rem', fontSize: '0.83rem' }}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
            >
              <option value="newest">Newest</option>
              <option value="confirmations">Most confirmed</option>
              <option value="severity">Highest severity</option>
            </select>
          </div>
        </div>
      </div>

      <section
        className="surface"
        aria-label="Pre-trip route corridor safety check"
        style={{ padding: '1rem 1.15rem', marginBottom: '1rem' }}
      >
        <form
          onSubmit={(e) => void handlePlanRoute(e)}
          style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '0.65rem' }}
        >
          <div style={{ flex: '1 1 200px', minWidth: 180 }}>
            <label htmlFor="route-start" className="form-label" style={{ marginBottom: '0.25rem' }}>
              Start (pre-trip only)
            </label>
            <input
              id="route-start"
              type="text"
              className="form-input"
              style={{ minHeight: 36, fontSize: '0.86rem' }}
              value={routeStartInput}
              onChange={(e) => setRouteStartInput(e.target.value)}
              placeholder="e.g., Pike Place Market, Seattle"
            />
          </div>
          <div style={{ flex: '1 1 200px', minWidth: 180 }}>
            <label htmlFor="route-end" className="form-label" style={{ marginBottom: '0.25rem' }}>
              Destination
            </label>
            <input
              id="route-end"
              type="text"
              className="form-input"
              style={{ minHeight: 36, fontSize: '0.86rem' }}
              value={routeEndInput}
              onChange={(e) => setRouteEndInput(e.target.value)}
              placeholder="e.g., Space Needle, Seattle"
            />
          </div>
          <div style={{ width: 112 }}>
            <label htmlFor="route-buffer" className="form-label" style={{ marginBottom: '0.25rem' }}>
              Corridor
            </label>
            <select
              id="route-buffer"
              className="form-select"
              style={{ minHeight: 36, fontSize: '0.84rem' }}
              value={corridorMeters}
              onChange={(e) => setCorridorMeters(Number(e.target.value))}
            >
              <option value={250}>250 m</option>
              <option value={500}>500 m</option>
              <option value={1000}>1 km</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary btn-sm" style={{ minHeight: 36 }} disabled={isRouting}>
            <Route size={15} aria-hidden="true" />
            {isRouting ? 'Checking...' : 'Check route'}
          </button>
          {routePlan && (
            <button type="button" className="btn btn-ghost btn-sm" style={{ minHeight: 36 }} onClick={handleClearRoute}>
              Clear route
            </button>
          )}
        </form>

        {routeError && (
          <p className="field-error" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
            {routeError}
          </p>
        )}

        {routePlan && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.6rem',
              marginTop: '0.75rem',
              paddingTop: '0.65rem',
              borderTop: '1px solid var(--border-subtle)',
              fontSize: '0.85rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.65rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontWeight: 600 }}>
                <Navigation size={14} aria-hidden="true" />
                {formatDistance(routePlan.distanceMeters)} · {formatDuration(routePlan.durationSeconds)}
              </span>
              <span className="badge badge-low">
                {corridorMatches.length} hazard{corridorMatches.length === 1 ? '' : 's'} within {formatDistance(corridorMeters)}
              </span>
              {corridorMatches.some((m) => m.hazard.severity === 'High') && (
                <span className="badge badge-high">
                  {corridorMatches.filter((m) => m.hazard.severity === 'High').length} High
                </span>
              )}
            </div>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={onlyCorridor}
                onChange={(e) => setOnlyCorridor(e.target.checked)}
              />
              Only show corridor hazards
            </label>
          </div>
        )}
      </section>

      <div className="map-workspace">
        {/* Left column: Map + Selected Detail + List */}
        <div className="map-column">
          <LeafletMap
            hazards={filtered}
            selectedId={selectedHazard?.id ?? null}
            draftCoords={draftCoords}
            focusCoords={focusCoords}
            routePlan={routePlan}
            corridorHazardIds={corridorHazardIds}
            onSelectHazard={handleSelectHazard}
            onPlaceDraftPin={setDraftCoords}
          />

          {isLoading ? (
            <div className="selected-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              <div className="skeleton-line" style={{ width: '55%', height: 18 }} />
              <div className="skeleton-line" style={{ width: '40%' }} />
              <div className="skeleton-line" style={{ width: '88%' }} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="surface" style={{ textAlign: 'center', padding: '2.25rem 1.5rem' }}>
              <p style={{ margin: '0 0 1rem', color: 'var(--text-secondary)' }}>
                No hazard reports match your current filters
                {searchQuery.trim() ? ` for “${searchQuery.trim()}”` : ''}.
              </p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleResetFilters}
              >
                Reset filters
              </button>
            </div>
          ) : (
            <>
              {selectedHazard && (
                <article className="selected-card" aria-label="Selected hazard details">
                  <div className="selected-head">
                    <div className="selected-title-row">
                      <span
                        className={`cat-glyph ${
                          selectedHazard.severity === 'High'
                            ? 'high'
                            : selectedHazard.severity === 'Moderate'
                            ? 'moderate'
                            : 'low'
                        }`}
                      >
                        <HazardIcon category={selectedHazard.category} size={17} />
                      </span>
                      <h2 style={{ fontSize: '1.15rem', margin: 0 }}>
                        {selectedHazard.location}
                      </h2>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {selectedHazard.status === 'Resolved' && (
                        <span className="badge badge-resolved">Resolved</span>
                      )}
                      <span className={`badge ${getSeverityBadgeClass(selectedHazard.severity)}`}>
                        {selectedHazard.severity}
                      </span>
                    </div>
                  </div>

                  <div className="selected-meta tabular-nums">
                    <strong>{selectedHazard.category}</strong>
                    <span>{formatRelativeTime(selectedHazard.reportedAt)}</span>
                    <span>
                      {selectedHazard.coords.lat.toFixed(4)},{' '}
                      {selectedHazard.coords.lng.toFixed(4)}
                    </span>
                    {selectedHazard.isDemo && <span className="badge badge-demo">Demo</span>}
                    {(() => {
                      const civicCity = getCityBySource(selectedHazard.source);
                      if (!civicCity) return null;
                      return (
                        <a
                          href={civicCity.portalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="badge badge-low"
                          style={{ textDecoration: 'none' }}
                        >
                          {civicCity.label.split(',')[0]} 311
                          {selectedHazard.referenceId ? ` #${selectedHazard.referenceId}` : ''}
                        </a>
                      );
                    })()}
                  </div>

                  {editingId === selectedHazard.id ? (
                    <form
                      onSubmit={(e) => void handleSaveEdit(e, selectedHazard.id)}
                      style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', marginTop: '0.5rem' }}
                    >
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label htmlFor="edit-location" className="form-label">
                          Location
                        </label>
                        <input
                          id="edit-location"
                          type="text"
                          className="form-input"
                          value={editLocation}
                          onChange={(e) => setEditLocation(e.target.value)}
                          required
                        />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label htmlFor="edit-category" className="form-label">
                            Category
                          </label>
                          <select
                            id="edit-category"
                            className="form-select"
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value as HazardCategory)}
                          >
                            {HAZARD_CATEGORIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label htmlFor="edit-severity" className="form-label">
                            Severity
                          </label>
                          <select
                            id="edit-severity"
                            className="form-select"
                            value={editSeverity}
                            onChange={(e) => setEditSeverity(e.target.value as HazardSeverity)}
                          >
                            {HAZARD_SEVERITIES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label htmlFor="edit-note" className="form-label">
                          Note
                        </label>
                        <textarea
                          id="edit-note"
                          className="form-textarea"
                          maxLength={NOTE_MAX}
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                        />
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <button
                          type="submit"
                          className="btn btn-primary btn-sm"
                          disabled={isSavingEdit}
                        >
                          {isSavingEdit ? 'Saving...' : 'Save changes'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <p className="selected-note">{selectedHazard.note}</p>

                      <div className="selected-actions">
                    <button
                      type="button"
                      aria-pressed={isSelectedConfirmed}
                      className={`btn btn-sm ${
                        isSelectedConfirmed ? 'btn-confirmed' : 'btn-secondary'
                      }`}
                      onClick={() => void handleConfirmClick(selectedHazard.id)}
                    >
                      <ThumbsUp size={15} aria-hidden="true" />
                      {isSelectedConfirmed ? 'Confirmed' : 'Still Present'} (
                      <span className="tabular-nums">{selectedHazard.confirmations}</span>)
                    </button>

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        const nextStatus: HazardStatus =
                          selectedHazard.status === 'Resolved' ? 'Active' : 'Resolved';
                        void onToggleStatus(selectedHazard.id, nextStatus)
                          .then(() =>
                            onNotify(
                              'success',
                              nextStatus === 'Resolved'
                                ? 'Marked report as resolved.'
                                : 'Reopened hazard report.'
                            )
                          )
                          .catch(() =>
                            onNotify('error', 'Could not update hazard status.')
                          );
                      }}
                    >
                      <Check size={15} aria-hidden="true" />
                      {selectedHazard.status === 'Resolved' ? 'Reopen' : 'Mark resolved'}
                    </button>

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => void handleCopyCoords(selectedHazard)}
                    >
                      {copiedId === selectedHazard.id ? (
                        <Check size={15} aria-hidden="true" />
                      ) : (
                        <Copy size={15} aria-hidden="true" />
                      )}
                      {copiedId === selectedHazard.id ? 'Copied' : 'Copy coords'}
                    </button>

                    <a
                      className="btn btn-ghost btn-sm"
                      href={`https://www.google.com/maps/search/?api=1&query=${selectedHazard.coords.lat},${selectedHazard.coords.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink size={14} aria-hidden="true" />
                      Google Maps
                    </a>

                    {!selectedHazard.isDemo &&
                      !getCityBySource(selectedHazard.source) && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleStartEdit(selectedHazard)}
                        >
                          <Pencil size={14} aria-hidden="true" />
                          Edit
                        </button>
                      )}

                    {!selectedHazard.isDemo &&
                      !getCityBySource(selectedHazard.source) &&
                      (confirmDeleteId === selectedHazard.id ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => void handleDeleteConfirm(selectedHazard.id)}
                          >
                            Confirm delete
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => setConfirmDeleteId(selectedHazard.id)}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                          Delete
                        </button>
                      ))}
                      </div>
                    </>
                  )}
                </article>
              )}

              <ul className="hazard-list" aria-label="Filtered hazard reports">
                {filtered.map((h) => {
                  const isSelected = selectedHazard?.id === h.id;
                  const glyphTone =
                    h.severity === 'High'
                      ? 'high'
                      : h.severity === 'Moderate'
                      ? 'moderate'
                      : 'low';
                  return (
                    <li key={h.id}>
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        className={`hazard-list-item ${isSelected ? 'active' : ''}`}
                        onClick={() => handleSelectHazard(h.id)}
                      >
                        <span className="hazard-list-left">
                          <span className={`cat-glyph ${glyphTone}`}>
                            <HazardIcon category={h.category} size={16} />
                          </span>
                          <span className="hazard-list-text">
                            <span className="hazard-list-title" style={{ display: 'block' }}>
                              {h.location}
                            </span>
                            <span className="hazard-list-meta">
                              {h.category} · {formatRelativeTime(h.reportedAt)} ·{' '}
                              {h.confirmations} confirmed
                              {corridorDistanceById.has(h.id)
                                ? ` · ${corridorDistanceById.get(h.id)} m from route`
                                : ''}
                            </span>
                          </span>
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                          {h.status === 'Resolved' && (
                            <span className="badge badge-resolved">Resolved</span>
                          )}
                          <span className={`badge ${getSeverityBadgeClass(h.severity)}`}>
                            {h.severity}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>

        {/* Right column: Report Form */}
        <aside className="report-panel" aria-label="Report a road hazard">
          <h2>Report a Hazard</h2>
          <p className="report-panel-sub">Only submit when safely parked.</p>

          <form onSubmit={(e) => void handleSubmit(e)} noValidate>
            <div className="form-group">
              <label htmlFor="hazard-location" className="form-label">
                Location or intersection
              </label>
              <input
                id="hazard-location"
                type="text"
                className="form-input"
                value={location}
                aria-invalid={Boolean(locationError)}
                aria-describedby={locationError ? 'hazard-location-error' : undefined}
                onChange={(e) => {
                  setLocation(e.target.value);
                  if (locationError) setLocationError(null);
                }}
                placeholder="e.g., Main St & 5th Ave"
                required
              />
              {locationError && (
                <p id="hazard-location-error" className="field-error">
                  {locationError}
                </p>
              )}
            </div>

            <div className="form-group">
              <span className="form-label" id="hazard-cat-label">
                Category
              </span>
              <div
                className="choice-grid"
                role="radiogroup"
                aria-labelledby="hazard-cat-label"
              >
                {HAZARD_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    role="radio"
                    aria-checked={category === cat}
                    className={`choice-tile ${category === cat ? 'active' : ''}`}
                    onClick={() => setCategory(cat)}
                  >
                    <HazardIcon category={cat} size={15} />
                    <span>{cat}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <span className="form-label" id="hazard-sev-label">
                Severity
              </span>
              <div
                className="segmented-3"
                role="radiogroup"
                aria-labelledby="hazard-sev-label"
              >
                {(['Low', 'Moderate', 'High'] as HazardSeverity[]).map((sev) => {
                  const tone =
                    sev === 'High' ? 'sev-high' : sev === 'Moderate' ? 'sev-mod' : 'sev-low';
                  return (
                    <button
                      key={sev}
                      type="button"
                      role="radio"
                      aria-checked={severity === sev}
                      className={`seg-btn ${severity === sev ? `active ${tone}` : ''}`}
                      onClick={() => setSeverity(sev)}
                    >
                      {sev}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-group">
              <div className="form-label-row">
                <label htmlFor="hazard-note" className="form-label">
                  Short note (optional)
                </label>
                <span className="char-count">
                  {note.length}/{NOTE_MAX}
                </span>
              </div>
              <textarea
                id="hazard-note"
                className="form-textarea"
                maxLength={NOTE_MAX}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Lane, visibility, or what drivers should watch for..."
              />
            </div>

            <div className="form-group">
              <div className="form-label-row">
                <label htmlFor="hazard-photo" className="form-label">
                  Photo auto-detect (optional)
                </label>
                {photoPreviewUrl && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    onClick={handleClearPhoto}
                  >
                    Remove
                  </button>
                )}
              </div>
              <label
                htmlFor="hazard-photo"
                className="btn btn-secondary btn-sm"
                style={{ width: '100%', cursor: 'pointer', justifyContent: 'center' }}
              >
                <Camera size={15} aria-hidden="true" />
                {isAnalyzingPhoto ? 'Analyzing photo...' : 'Upload road photo'}
              </label>
              <input
                id="hazard-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={isAnalyzingPhoto}
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  void handlePhotoSelected(file);
                  e.target.value = '';
                }}
              />
              {photoPreviewUrl && (
                <div style={{ marginTop: '0.55rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      borderRadius: 10,
                      overflow: 'hidden',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <img
                      src={photoPreviewUrl}
                      alt="Uploaded road hazard preview"
                      style={{
                        display: 'block',
                        width: '100%',
                        maxHeight: 200,
                        objectFit: 'cover',
                      }}
                    />
                    {photoAnalysis?.detections?.map((det, idx) => (
                      <div
                        key={`${det.label}-${idx}`}
                        style={{
                          position: 'absolute',
                          left: `${det.box.x * 100}%`,
                          top: `${det.box.y * 100}%`,
                          width: `${det.box.w * 100}%`,
                          height: `${det.box.h * 100}%`,
                          border: '2px solid #2dd4bf',
                          borderRadius: 4,
                          boxSizing: 'border-box',
                          pointerEvents: 'none',
                        }}
                      >
                        <span
                          style={{
                            position: 'absolute',
                            top: -18,
                            left: 0,
                            background: '#0e3b43',
                            color: '#ffffff',
                            fontSize: '0.68rem',
                            fontWeight: 600,
                            padding: '1px 5px',
                            borderRadius: 4,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {det.label} {Math.round(det.confidence * 100)}%
                        </span>
                      </div>
                    ))}
                  </div>
                  {photoAnalysis && (
                    <div
                      className="surface-muted"
                      style={{ padding: '0.55rem 0.7rem', fontSize: '0.8rem', lineHeight: 1.45 }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.2rem' }}>
                        <Sparkles size={13} aria-hidden="true" />
                        <strong>
                          {photoAnalysis.category} · {photoAnalysis.severity}
                        </strong>
                        <span className="badge badge-low">
                          {photoAnalysis.provider === 'yolo'
                            ? 'YOLO'
                            : photoAnalysis.provider === 'gemini-vision'
                            ? 'Gemini Vision'
                            : 'Local heuristic'}{' '}
                          ({Math.round(photoAnalysis.confidence * 100)}%)
                        </span>
                      </div>
                      <span style={{ color: 'var(--text-secondary)' }}>{photoAnalysis.summary}</span>
                    </div>
                  )}
                </div>
              )}
              <span style={{ display: 'block', fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                Analyzed in memory only (JPEG/PNG/WebP, max 4 MB). Not stored permanently.
              </span>
            </div>

            <div className="pin-status-row">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <MapPin size={14} aria-hidden="true" />
                {draftCoords
                  ? `${draftCoords.lat.toFixed(4)}, ${draftCoords.lng.toFixed(4)}`
                  : 'Default map center'}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-xs"
                  onClick={handleUseMyLocation}
                  disabled={isLocating}
                >
                  <LocateFixed size={13} aria-hidden="true" />
                  {isLocating ? 'Locating...' : 'Use location'}
                </button>
                {draftCoords && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    onClick={() => setDraftCoords(null)}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </form>

          <p
            style={{
              marginTop: '1rem',
              marginBottom: 0,
              fontSize: '0.78rem',
              color: 'var(--text-muted)',
              lineHeight: 1.5,
            }}
          >
            Civic reports sourced from official Socrata 311 Open Data portals (
            <a
              href={SEATTLE_311_PORTAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--brand)', textDecoration: 'underline' }}
            >
              Seattle
            </a>
            , SF, Chicago, NYC). Routing via OSRM &amp; OpenStreetMap.
          </p>
        </aside>
      </div>
    </div>
  );
}

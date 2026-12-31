import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  ExternalLink,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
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
import { SyncHazardsResult } from '../lib/api';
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
  onDeleteHazard: (id: string) => Promise<void>;
  onSyncLive: () => Promise<SyncHazardsResult>;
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
  const [isSyncing, setIsSyncing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { All: hazards.length };
    for (const h of hazards) {
      map[h.category] = (map[h.category] ?? 0) + 1;
    }
    return map;
  }, [hazards]);

  const filtered = useMemo(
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
    const match = hazards.find((h) => h.id === id);
    if (match) {
      setFocusCoords({ ...match.coords });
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
    try {
      const result = await onSyncLive();
      onNotify(
        'success',
        `Synced ${result.synced} Seattle 311 reports (${result.inserted} new, ${result.updated} refreshed).`
      );
    } catch {
      onNotify('error', 'Could not reach Seattle Open Data right now. Try again shortly.');
    } finally {
      setIsSyncing(false);
    }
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

      <div className="map-workspace">
        {/* Left column: Map + Selected Detail + List */}
        <div className="map-column">
          <LeafletMap
            hazards={filtered}
            selectedId={selectedHazard?.id ?? null}
            draftCoords={draftCoords}
            focusCoords={focusCoords}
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
                    {selectedHazard.source === 'seattle-311' && (
                      <a
                        href={SEATTLE_311_PORTAL_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="badge badge-low"
                        style={{ textDecoration: 'none' }}
                      >
                        Seattle 311{selectedHazard.referenceId ? ` #${selectedHazard.referenceId}` : ''}
                      </a>
                    )}
                  </div>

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
                      selectedHazard.source !== 'seattle-311' &&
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
            Civic reports sourced from{' '}
            <a
              href={SEATTLE_311_PORTAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--brand)', textDecoration: 'underline' }}
            >
              City of Seattle Open Data (Find It, Fix It 311)
            </a>
            . Severity is estimated from category, status, and report age.
          </p>
        </aside>
      </div>
    </div>
  );
}

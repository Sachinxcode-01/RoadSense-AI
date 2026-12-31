import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  LocateFixed,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { LeafletMap } from '../components/LeafletMap';
import {
  DEFAULT_MAP_CENTER,
  HazardCategory,
  HazardReport,
  HazardSeverity,
  LatLng,
} from '../data/demoHazards';
import {
  HAZARD_CATEGORIES,
  HAZARD_SEVERITIES,
  SortOption,
  filterAndSortHazards,
  formatRelativeTime,
  getSeverityBadgeClass,
  roundCoord,
} from '../lib/hazards';

interface HazardMapPageProps {
  hazards: HazardReport[];
  confirmedIds: string[];
  isLoading: boolean;
  apiMode: boolean;
  apiError: string | null;
  onAddHazard: (input: {
    location: string;
    category: HazardCategory;
    severity: HazardSeverity;
    note: string;
    coords: LatLng;
  }) => Promise<HazardReport>;
  onConfirmHazard: (id: string) => Promise<void>;
  onDeleteHazard: (id: string) => Promise<void>;
}

const CATEGORIES: ('All' | HazardCategory)[] = ['All', ...HAZARD_CATEGORIES];
const SEVERITIES: ('All' | HazardSeverity)[] = ['All', ...HAZARD_SEVERITIES];

export function HazardMapPage({
  hazards,
  confirmedIds,
  isLoading,
  apiMode,
  apiError,
  onAddHazard,
  onConfirmHazard,
  onDeleteHazard,
}: HazardMapPageProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | HazardCategory>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | HazardSeverity>('All');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [selectedId, setSelectedId] = useState<string>(hazards[0]?.id ?? '');
  const [draftCoords, setDraftCoords] = useState<LatLng | null>(null);
  const [focusCoords, setFocusCoords] = useState<LatLng | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  // Form state
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<HazardCategory>('Pothole');
  const [severity, setSeverity] = useState<HazardSeverity>('Moderate');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [formStatus, setFormStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const filtered = filterAndSortHazards(
    hazards,
    categoryFilter,
    severityFilter,
    sortBy
  );

  const selectedHazard =
    filtered.find((h) => h.id === selectedId) ?? filtered[0] ?? null;

  const isSelectedConfirmed = selectedHazard
    ? confirmedIds.includes(selectedHazard.id)
    : false;

  const hasActiveFilters = categoryFilter !== 'All' || severityFilter !== 'All';

  const handleSelectHazard = (id: string) => {
    setSelectedId(id);
    const match = hazards.find((h) => h.id === id);
    if (match) {
      setFocusCoords({ ...match.coords });
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setFormStatus({
        type: 'error',
        text: 'Geolocation is not supported in this browser. Click the map to place a pin.',
      });
      return;
    }

    setIsLocating(true);
    setFormStatus(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextCoords: LatLng = {
          lat: roundCoord(pos.coords.latitude),
          lng: roundCoord(pos.coords.longitude),
        };
        setDraftCoords(nextCoords);
        setFocusCoords(nextCoords);
        setIsLocating(false);
      },
      () => {
        setIsLocating(false);
        setFormStatus({
          type: 'error',
          text: 'Could not access your location. Allow location permission or click the map instead.',
        });
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleResetFilters = () => {
    setCategoryFilter('All');
    setSeverityFilter('All');
  };

  const handleConfirmClick = async (id: string) => {
    try {
      await onConfirmHazard(id);
    } catch {
      setFormStatus({
        type: 'error',
        text: 'Could not update confirmation right now. Please try again.',
      });
    }
  };

  const handleDeleteClick = async (id: string) => {
    try {
      await onDeleteHazard(id);
      if (selectedId === id) {
        setSelectedId('');
      }
      setFormStatus({
        type: 'success',
        text: 'Hazard report deleted.',
      });
    } catch {
      setFormStatus({
        type: 'error',
        text: 'Could not delete the hazard report right now.',
      });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!location.trim()) {
      const message = 'Please enter a road name, intersection, or landmark.';
      setLocationError(message);
      setFormStatus({ type: 'error', text: message });
      return;
    }

    setLocationError(null);
    setIsSubmitting(true);
    setFormStatus(null);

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
      setSelectedId(created.id);
      setFocusCoords({ ...created.coords });
      setDraftCoords(null);
      setLocation('');
      setNote('');
      setFormStatus({
        type: 'success',
        text: apiMode
          ? 'Hazard report saved to the shared backend.'
          : 'Hazard report saved locally in this browser. (Demo Mode: connect a backend via VITE_API_URL to share reports.)',
      });
    } catch {
      setFormStatus({
        type: 'error',
        text: 'Failed to submit hazard report. Please try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ padding: '2rem 1.25rem' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          marginBottom: '1rem',
        }}
      >
        <div>
          <h1 style={{ margin: '0 0 0.25rem' }}>Hazard Map &amp; Report</h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            {isLoading
              ? 'Loading reports...'
              : `Showing ${filtered.length} of ${hazards.length} report${hazards.length === 1 ? '' : 's'} (${apiMode ? 'Connected API' : 'Demo Data Mode'})`}
          </p>
        </div>

        <div className="filter-row" role="group" aria-label="Filter hazards by category">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              aria-pressed={categoryFilter === cat}
              className={`btn ${categoryFilter === cat ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: '38px', padding: '0.4rem 0.9rem', fontSize: '0.875rem' }}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {apiError && (
        <div className="alert-box alert-error" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
          <span>{apiError}</span>
        </div>
      )}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          marginBottom: '1.25rem',
        }}
      >
        <div className="filter-row" role="group" aria-label="Filter hazards by severity">
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
            Severity:
          </span>
          {SEVERITIES.map((sev) => (
            <button
              key={sev}
              type="button"
              aria-pressed={severityFilter === sev}
              className={`btn ${severityFilter === sev ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: '34px', padding: '0.3rem 0.75rem', fontSize: '0.82rem' }}
              onClick={() => setSeverityFilter(sev)}
            >
              {sev}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <label
            htmlFor="hazard-sort"
            style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}
          >
            Sort:
          </label>
          <select
            id="hazard-sort"
            className="form-select"
            style={{ width: 'auto', minHeight: '36px', padding: '0.3rem 0.7rem', fontSize: '0.85rem' }}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
          >
            <option value="newest">Newest</option>
            <option value="confirmations">Most confirmed</option>
            <option value="severity">Highest severity</option>
          </select>
        </div>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Left: Leaflet Map + Selected Detail + List */}
        <div>
          <div
            className="card"
            style={{
              padding: 0,
              overflow: 'hidden',
              marginBottom: '1.25rem',
            }}
          >
            <LeafletMap
              hazards={filtered}
              selectedId={selectedHazard?.id ?? null}
              draftCoords={draftCoords}
              focusCoords={focusCoords}
              onSelectHazard={handleSelectHazard}
              onPlaceDraftPin={setDraftCoords}
            />
          </div>

          {filtered.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
              <p style={{ margin: '0 0 1rem', color: 'var(--text-secondary)' }}>
                No hazards match the selected filters
                {hasActiveFilters
                  ? ` (${categoryFilter}${severityFilter !== 'All' ? ` / ${severityFilter}` : ''})`
                  : ''}
                .
              </p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleResetFilters}
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              {selectedHazard && (
                <div className="card" style={{ marginBottom: '1.25rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '0.75rem',
                      marginBottom: '0.5rem',
                    }}
                  >
                    <h2 style={{ fontSize: '1.15rem', margin: 0 }}>{selectedHazard.location}</h2>
                    <span className={`badge ${getSeverityBadgeClass(selectedHazard.severity)}`}>
                      {selectedHazard.severity}
                    </span>
                  </div>
                  <p style={{ margin: '0 0 0.75rem', color: 'var(--text-secondary)' }}>
                    <strong>{selectedHazard.category}</strong> • Reported{' '}
                    {formatRelativeTime(selectedHazard.reportedAt)}{' '}
                    {selectedHazard.isDemo && <span className="badge badge-demo">Demo</span>}
                  </p>
                  <p style={{ margin: '0 0 1rem' }}>{selectedHazard.note}</p>
                  <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      aria-pressed={isSelectedConfirmed}
                      className={`btn ${isSelectedConfirmed ? 'btn-confirmed' : 'btn-secondary'}`}
                      onClick={() => void handleConfirmClick(selectedHazard.id)}
                    >
                      <ThumbsUp size={16} aria-hidden="true" />
                      {isSelectedConfirmed ? 'Confirmed' : 'Still Present'} (
                      {selectedHazard.confirmations})
                    </button>

                    {!selectedHazard.isDemo && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ color: 'var(--crimson-severe)' }}
                        onClick={() => void handleDeleteClick(selectedHazard.id)}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              )}

              <ul className="hazard-list" aria-label="Filtered hazard reports">
                {filtered.map((h) => {
                  const isSelected = selectedHazard?.id === h.id;
                  return (
                    <li key={h.id}>
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        className={`hazard-list-item ${isSelected ? 'active' : ''}`}
                        onClick={() => handleSelectHazard(h.id)}
                      >
                        <div style={{ textAlign: 'left', minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{h.location}</div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                            {h.category} • {formatRelativeTime(h.reportedAt)} • {h.confirmations}{' '}
                            confirmed
                          </div>
                        </div>
                        <span className={`badge ${getSeverityBadgeClass(h.severity)}`}>
                          {h.severity}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>

        {/* Right: Report Form */}
        <div className="card">
          <h2 style={{ fontSize: '1.25rem', margin: '0 0 0.5rem' }}>Report a Road Hazard</h2>
          <p style={{ margin: '0 0 1.25rem', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Only submit reports when safely parked.
          </p>

          {formStatus && (
            <div
              className={`alert-box ${
                formStatus.type === 'success' ? 'alert-success' : 'alert-error'
              }`}
              role={formStatus.type === 'error' ? 'alert' : 'status'}
            >
              {formStatus.type === 'success' ? (
                <CheckCircle2 size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
              ) : (
                <AlertCircle size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
              )}
              <span>{formStatus.text}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} noValidate>
            <div className="form-group">
              <label htmlFor="hazard-location" className="form-label">
                Location / Intersection *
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
              <label htmlFor="hazard-category" className="form-label">
                Hazard Category
              </label>
              <select
                id="hazard-category"
                className="form-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as HazardCategory)}
              >
                {HAZARD_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="hazard-severity" className="form-label">
                Severity
              </label>
              <select
                id="hazard-severity"
                className="form-select"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as HazardSeverity)}
              >
                <option value="Low">Low</option>
                <option value="Moderate">Moderate</option>
                <option value="High">High</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="hazard-note" className="form-label">
                Short Note (Optional)
              </label>
              <textarea
                id="hazard-note"
                className="form-textarea"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Describe lane, visibility, or what drivers should watch for..."
              />
            </div>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '0.5rem',
                marginBottom: '1rem',
              }}
            >
              <button
                type="button"
                className="btn btn-secondary"
                style={{ minHeight: '36px', padding: '0.35rem 0.75rem', fontSize: '0.85rem' }}
                onClick={handleUseMyLocation}
                disabled={isLocating}
              >
                <LocateFixed size={15} aria-hidden="true" />
                {isLocating ? 'Locating...' : 'Use my location'}
              </button>

              {draftCoords && (
                <button
                  type="button"
                  onClick={() => setDraftCoords(null)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: '0.25rem',
                    color: 'var(--brand-primary)',
                    textDecoration: 'underline',
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                  }}
                >
                  Clear pin
                </button>
              )}
            </div>

            <p style={{ margin: '0 0 1rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              {draftCoords
                ? `Pin set at ${draftCoords.lat.toFixed(4)}, ${draftCoords.lng.toFixed(4)}.`
                : 'Tip: Click the map or use your location when parked (defaults to map center).'}
            </p>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Submitting...' : 'Submit Hazard Report'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

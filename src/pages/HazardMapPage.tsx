import { FormEvent, MouseEvent, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, MapPin, ThumbsUp } from 'lucide-react';
import {
  HazardCategory,
  HazardReport,
  HazardSeverity,
} from '../data/demoHazards';

interface HazardMapPageProps {
  hazards: HazardReport[];
  confirmedIds: string[];
  onAddHazard: (hazard: HazardReport) => void;
  onConfirmHazard: (id: string) => void;
}

type SortOption = 'newest' | 'confirmations' | 'severity';

const CATEGORIES: ('All' | HazardCategory)[] = [
  'All',
  'Pothole',
  'Flooding',
  'Obstruction',
  'Poor Lighting',
];

const SEVERITIES: ('All' | HazardSeverity)[] = [
  'All',
  'High',
  'Moderate',
  'Low',
];

const SEVERITY_RANK: Record<HazardSeverity, number> = {
  High: 3,
  Moderate: 2,
  Low: 1,
};

function clampCoord(value: number): number {
  return Math.round(Math.min(95, Math.max(5, value)) * 10) / 10;
}

function getSeverityBadgeClass(severity: HazardSeverity): string {
  if (severity === 'High') return 'badge-high';
  if (severity === 'Moderate') return 'badge-moderate';
  return 'badge-low';
}

export function HazardMapPage({
  hazards,
  confirmedIds,
  onAddHazard,
  onConfirmHazard,
}: HazardMapPageProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | HazardCategory>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | HazardSeverity>('All');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [selectedId, setSelectedId] = useState<string>(hazards[0]?.id ?? '');
  const [draftCoords, setDraftCoords] = useState<{ x: number; y: number } | null>(null);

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

  const submitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (submitTimerRef.current !== null) {
        window.clearTimeout(submitTimerRef.current);
      }
    };
  }, []);

  const filtered = hazards
    .filter(
      (h) =>
        (categoryFilter === 'All' || h.category === categoryFilter) &&
        (severityFilter === 'All' || h.severity === severityFilter)
    )
    .sort((a, b) => {
      if (sortBy === 'confirmations') return b.confirmations - a.confirmations;
      if (sortBy === 'severity') return SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
      return 0;
    });

  const selectedHazard =
    filtered.find((h) => h.id === selectedId) ?? filtered[0] ?? null;

  const isSelectedConfirmed = selectedHazard
    ? confirmedIds.includes(selectedHazard.id)
    : false;

  const hasActiveFilters = categoryFilter !== 'All' || severityFilter !== 'All';

  const handleMapClick = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const x = clampCoord(((e.clientX - rect.left) / rect.width) * 100);
    const y = clampCoord(((e.clientY - rect.top) / rect.height) * 100);
    setDraftCoords({ x, y });
  };

  const handleResetFilters = () => {
    setCategoryFilter('All');
    setSeverityFilter('All');
  };

  const handleSubmit = (e: FormEvent) => {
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

    const coords = draftCoords ?? { x: 50, y: 50 };

    submitTimerRef.current = window.setTimeout(() => {
      submitTimerRef.current = null;
      const newHazard: HazardReport = {
        id: `session-${Date.now()}`,
        location: location.trim(),
        category,
        severity,
        note: note.trim() || 'No additional notes provided.',
        reportedAt: 'Just now',
        confirmations: 1,
        isDemo: false,
        coords,
      };

      onAddHazard(newHazard);
      setCategoryFilter('All');
      setSeverityFilter('All');
      setSelectedId(newHazard.id);
      setDraftCoords(null);
      setLocation('');
      setNote('');
      setIsSubmitting(false);
      setFormStatus({
        type: 'success',
        text: 'Hazard report saved locally in this browser. (Demo Mode: Live database is not connected.)',
      });
    }, 350);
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
            Showing {filtered.length} of {hazards.length} report
            {hazards.length === 1 ? '' : 's'} (Demo Data Mode)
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
        {/* Left: Interactive Demo Map + Selected Detail + List */}
        <div>
          <div
            className="card"
            style={{
              padding: 0,
              overflow: 'hidden',
              marginBottom: '1.25rem',
            }}
          >
            <div
              onClick={handleMapClick}
              style={{
                position: 'relative',
                height: '340px',
                cursor: 'crosshair',
                background:
                  'linear-gradient(135deg, #e2e8f0 25%, #f1f5f9 25%, #f1f5f9 50%, #e2e8f0 50%, #e2e8f0 75%, #f1f5f9 75%)',
                backgroundSize: '40px 40px',
              }}
              aria-label="Interactive demo road hazard map. Click empty space to place a pin for a new report."
            >
              {/* Simple road lines */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
                aria-hidden="true"
              >
                <path d="M0 35 Q 50 45 100 30" stroke="#94a3b8" strokeWidth="2.5" fill="none" />
                <path d="M30 0 Q 40 50 25 100" stroke="#94a3b8" strokeWidth="2" fill="none" />
                <path d="M65 0 Q 60 55 75 100" stroke="#94a3b8" strokeWidth="2" fill="none" />
              </svg>

              {filtered.map((h) => {
                const isSelected = selectedHazard?.id === h.id;
                const pinColor =
                  h.severity === 'High'
                    ? '#B91C1C'
                    : h.severity === 'Moderate'
                    ? '#D97706'
                    : '#0F4C81';

                return (
                  <button
                    key={h.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedId(h.id);
                    }}
                    aria-label={`${h.category} at ${h.location} (${h.severity} severity)`}
                    style={{
                      position: 'absolute',
                      left: `${h.coords.x}%`,
                      top: `${h.coords.y}%`,
                      transform: 'translate(-50%, -50%)',
                      background: pinColor,
                      color: '#fff',
                      border: isSelected ? '3px solid #0F172A' : '2px solid #ffffff',
                      borderRadius: '999px',
                      width: '34px',
                      height: '34px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
                      zIndex: isSelected ? 2 : 1,
                    }}
                  >
                    <MapPin size={18} aria-hidden="true" />
                  </button>
                );
              })}

              {draftCoords && (
                <div
                  aria-label="Draft pin location for new report"
                  style={{
                    position: 'absolute',
                    left: `${draftCoords.x}%`,
                    top: `${draftCoords.y}%`,
                    transform: 'translate(-50%, -50%)',
                    background: '#0f172a',
                    color: '#fff',
                    border: '2px dashed #ffffff',
                    borderRadius: '999px',
                    width: '30px',
                    height: '30px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    pointerEvents: 'none',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
                    zIndex: 3,
                  }}
                >
                  <MapPin size={16} aria-hidden="true" />
                </div>
              )}

              <div className="map-hint">
                {draftCoords
                  ? `New pin set (${draftCoords.x}%, ${draftCoords.y}%) — click map to move`
                  : 'Click map to place new pin • Demo Map — [PLACEHOLDER: Connect Leaflet / Mapbox]'}
              </div>
            </div>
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
                    <strong>{selectedHazard.category}</strong> • Reported {selectedHazard.reportedAt}{' '}
                    {selectedHazard.isDemo && <span className="badge badge-demo">Demo</span>}
                  </p>
                  <p style={{ margin: '0 0 1rem' }}>{selectedHazard.note}</p>
                  <button
                    type="button"
                    aria-pressed={isSelectedConfirmed}
                    className={`btn ${isSelectedConfirmed ? 'btn-confirmed' : 'btn-secondary'}`}
                    onClick={() => onConfirmHazard(selectedHazard.id)}
                  >
                    <ThumbsUp size={16} aria-hidden="true" />
                    {isSelectedConfirmed ? 'Confirmed' : 'Still Present'} (
                    {selectedHazard.confirmations})
                  </button>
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
                        onClick={() => setSelectedId(h.id)}
                      >
                        <div style={{ textAlign: 'left', minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{h.location}</div>
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                            {h.category} • {h.reportedAt} • {h.confirmations} confirmed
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

          <form onSubmit={handleSubmit} noValidate>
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
                <option value="Pothole">Pothole</option>
                <option value="Flooding">Flooding</option>
                <option value="Obstruction">Obstruction</option>
                <option value="Poor Lighting">Poor Lighting</option>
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

            <p style={{ margin: '0 0 1rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              {draftCoords
                ? `Map pin placed at (${draftCoords.x}%, ${draftCoords.y}%). `
                : 'Tip: Click anywhere on the map to place your pin (defaults to map center). '}
              {draftCoords && (
                <button
                  type="button"
                  onClick={() => setDraftCoords(null)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: 'var(--brand-primary)',
                    textDecoration: 'underline',
                    cursor: 'pointer',
                    font: 'inherit',
                  }}
                >
                  Clear pin
                </button>
              )}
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

import { FormEvent, useState } from 'react';
import { AlertCircle, CheckCircle2, MapPin, ThumbsUp } from 'lucide-react';
import {
  HazardCategory,
  HazardReport,
  HazardSeverity,
} from '../data/demoHazards';

interface HazardMapPageProps {
  hazards: HazardReport[];
  onAddHazard: (hazard: HazardReport) => void;
  onConfirmHazard: (id: string) => void;
}

const CATEGORIES: ('All' | HazardCategory)[] = [
  'All',
  'Pothole',
  'Flooding',
  'Obstruction',
  'Poor Lighting',
];

export function HazardMapPage({
  hazards,
  onAddHazard,
  onConfirmHazard,
}: HazardMapPageProps) {
  const [filter, setFilter] = useState<'All' | HazardCategory>('All');
  const [selectedId, setSelectedId] = useState<string>(hazards[0]?.id ?? '');

  // Form state
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<HazardCategory>('Pothole');
  const [severity, setSeverity] = useState<HazardSeverity>('Moderate');
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formStatus, setFormStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const filtered =
    filter === 'All' ? hazards : hazards.filter((h) => h.category === filter);

  const selectedHazard =
    hazards.find((h) => h.id === selectedId) ?? filtered[0] ?? null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!location.trim()) {
      setFormStatus({
        type: 'error',
        text: 'Please enter a road name, intersection, or landmark.',
      });
      return;
    }

    setIsSubmitting(true);
    setFormStatus(null);

    setTimeout(() => {
      const newHazard: HazardReport = {
        id: `session-${Date.now()}`,
        location: location.trim(),
        category,
        severity,
        note: note.trim() || 'No additional notes provided.',
        reportedAt: 'Just now',
        confirmations: 1,
        isDemo: false,
        coords: {
          x: Math.floor(20 + Math.random() * 60),
          y: Math.floor(20 + Math.random() * 60),
        },
      };

      onAddHazard(newHazard);
      setSelectedId(newHazard.id);
      setLocation('');
      setNote('');
      setIsSubmitting(false);
      setFormStatus({
        type: 'success',
        text: 'Hazard report added to this session. (Demo Mode: Live database is not connected.)',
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
          marginBottom: '1.25rem',
        }}
      >
        <div>
          <h1 style={{ margin: '0 0 0.25rem' }}>Hazard Map &amp; Report</h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Showing {filtered.length} active report{filtered.length === 1 ? '' : 's'} (Demo
            Data Mode)
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }} role="group" aria-label="Filter hazards by category">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`btn ${filter === cat ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: '38px', padding: '0.4rem 0.9rem', fontSize: '0.875rem' }}
              onClick={() => setFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Left: Interactive Demo Map + Selected Detail */}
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
              style={{
                position: 'relative',
                height: '340px',
                background:
                  'linear-gradient(135deg, #e2e8f0 25%, #f1f5f9 25%, #f1f5f9 50%, #e2e8f0 50%, #e2e8f0 75%, #f1f5f9 75%)',
                backgroundSize: '40px 40px',
              }}
              aria-label="Interactive demo road hazard map"
            >
              {/* Simple road lines */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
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
                    onClick={() => setSelectedId(h.id)}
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
                    }}
                  >
                    <MapPin size={18} aria-hidden="true" />
                  </button>
                );
              })}

              <div
                style={{
                  position: 'absolute',
                  bottom: '0.75rem',
                  left: '0.75rem',
                  background: 'rgba(255,255,255,0.92)',
                  padding: '0.35rem 0.65rem',
                  borderRadius: '6px',
                  fontSize: '0.78rem',
                  color: 'var(--text-secondary)',
                }}
              >
                Demo Map — [PLACEHOLDER: Connect Leaflet / Mapbox]
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
              <p style={{ margin: '0 0 1rem', color: 'var(--text-secondary)' }}>
                No hazards found for <strong>{filter}</strong> in this demo session.
              </p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setFilter('All')}
              >
                Show All Hazards
              </button>
            </div>
          ) : (
            selectedHazard && (
              <div className="card">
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
                  <span
                    className={`badge ${
                      selectedHazard.severity === 'High'
                        ? 'badge-high'
                        : selectedHazard.severity === 'Moderate'
                        ? 'badge-moderate'
                        : 'badge-low'
                    }`}
                  >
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
                  className="btn btn-secondary"
                  onClick={() => onConfirmHazard(selectedHazard.id)}
                >
                  <ThumbsUp size={16} aria-hidden="true" />
                  Still Present ({selectedHazard.confirmations})
                </button>
              </div>
            )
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
              role="status"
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
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Main St & 5th Ave"
                required
              />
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

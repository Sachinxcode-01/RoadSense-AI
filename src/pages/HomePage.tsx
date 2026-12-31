import {
  ArrowRight,
  Compass,
  Download,
  MapPin,
  ShieldCheck,
  ThumbsUp,
} from 'lucide-react';
import { HazardIcon } from '../components/HazardIcon';
import { PageId } from '../components/Navbar';
import { HazardReport } from '../data/demoHazards';
import {
  formatRelativeTime,
  getSeverityBadgeClass,
  summarizeHazards,
} from '../lib/hazards';

interface HomePageProps {
  hazards: HazardReport[];
  apiMode: boolean;
  isLoading: boolean;
  onNavigate: (page: PageId) => void;
  onInspectHazard: (id: string) => void;
}

export function HomePage({
  hazards,
  apiMode,
  isLoading,
  onNavigate,
  onInspectHazard,
}: HomePageProps) {
  const summary = summarizeHazards(hazards);
  const previewRows = hazards.slice(0, 4);

  return (
    <div>
      <section className="container home-hero">
        <div>
          <h1 className="home-title">Check the road ahead before you leave.</h1>
          <p className="home-lead">
            Browse community-reported potholes, flooding, obstructions, and poor lighting
            on an interactive OpenStreetMap—and add conditions when you are safely parked.
          </p>

          <div className="home-cta-row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate('map')}
            >
              <MapPin size={17} aria-hidden="true" />
              Open Hazard Map
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate('how-it-works')}
            >
              How It Works
            </button>
          </div>

          <div className="home-status-line">
            <span
              className={`mode-dot ${apiMode ? '' : 'demo'}`}
              aria-hidden="true"
            />
            <span>
              {apiMode
                ? 'Synced with the live FastAPI backend'
                : 'Demo mode active — reports stay in this browser'}
            </span>
          </div>
        </div>

        <div className="home-preview-card" aria-label="Latest reported hazards preview">
          <div className="home-preview-header">
            <h2 className="home-preview-title">Latest reports</h2>
            <span className={`badge ${apiMode ? 'badge-safe' : 'badge-demo'}`}>
              {apiMode ? 'Connected API' : 'Demo Data'}
            </span>
          </div>

          {isLoading ? (
            <div style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div className="skeleton-line" style={{ width: '78%' }} />
              <div className="skeleton-line" style={{ width: '62%' }} />
              <div className="skeleton-line" style={{ width: '85%' }} />
              <div className="skeleton-line" style={{ width: '54%' }} />
            </div>
          ) : previewRows.length === 0 ? (
            <p style={{ padding: '1.5rem 1.25rem', margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              No hazards reported yet. Open the map to pin the first report.
            </p>
          ) : (
            <ul className="home-preview-list">
              {previewRows.map((h) => {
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
                      className="home-preview-row"
                      onClick={() => onInspectHazard(h.id)}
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
                      <span className={`badge ${getSeverityBadgeClass(h.severity)}`}>
                        {h.severity}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="home-preview-footer">
            <span className="tabular-nums">
              {summary.total} active {summary.total === 1 ? 'report' : 'reports'}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => onNavigate('map')}
            >
              View map
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      <section className="home-band">
        <div className="container">
          <div className="home-summary-strip" aria-label="Current report totals">
            <div className="summary-cell">
              <p className="summary-label">Active reports</p>
              <p className="summary-value">{summary.total}</p>
              <p className="summary-sub">{apiMode ? 'From backend database' : 'Stored locally'}</p>
            </div>
            <div className="summary-cell">
              <p className="summary-label">High severity</p>
              <p className="summary-value" style={{ color: summary.highCount > 0 ? 'var(--sev-high-ink)' : undefined }}>
                {summary.highCount}
              </p>
              <p className="summary-sub">Immediate lane caution</p>
            </div>
            <div className="summary-cell">
              <p className="summary-label">Driver confirmations</p>
              <p className="summary-value">{summary.totalConfirmations}</p>
              <p className="summary-sub">Duplicate votes blocked</p>
            </div>
            <div className="summary-cell">
              <p className="summary-label">Most common type</p>
              <p className="summary-value" style={{ fontSize: '1.25rem' }}>
                {summary.topCategory ?? 'None'}
              </p>
              <p className="summary-sub">Across visible reports</p>
            </div>
          </div>

          <div className="editorial-rows">
            <div className="editorial-item">
              <span className="editorial-icon" aria-hidden="true">
                <Compass size={19} />
              </span>
              <div>
                <h3>Pin-accurate hazard reporting</h3>
                <p>
                  Click anywhere on the OpenStreetMap canvas or use parked-mode geolocation
                  to place a precise pin, then select a category and severity in one tap.
                </p>
              </div>
            </div>

            <div className="editorial-item">
              <span className="editorial-icon" aria-hidden="true">
                <ThumbsUp size={19} />
              </span>
              <div>
                <h3>Community confirmation</h3>
                <p>
                  Confirm whether a reported hazard is still present so the most verified
                  issues float to the top when you sort by confirmations.
                </p>
              </div>
            </div>

            <div className="editorial-item">
              <span className="editorial-icon" aria-hidden="true">
                <Download size={19} />
              </span>
              <div>
                <h3>Search, filter, and export</h3>
                <p>
                  Filter by category or severity, search streets and notes in real time,
                  and export visible reports to CSV for trip or civic review.
                </p>
              </div>
            </div>

            <div className="editorial-item">
              <span className="editorial-icon" aria-hidden="true">
                <ShieldCheck size={19} />
              </span>
              <div>
                <h3>Built for pre-trip use only</h3>
                <p>
                  High-contrast daylight and night-drive dark themes keep reports legible
                  before you drive. Never interact with maps or forms on the road.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

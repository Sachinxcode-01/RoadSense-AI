import {
  AlertTriangle,
  ArrowRight,
  Compass,
  Download,
  MapPin,
  ShieldCheck,
  ThumbsUp,
} from 'lucide-react';
import { HazardIcon } from '../components/HazardIcon';
import { PageId } from '../components/Navbar';
import {
  HazardCategory,
  HazardReport,
  HazardSeverity,
} from '../data/demoHazards';
import {
  HAZARD_CATEGORIES,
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

const CATEGORY_DESCRIPTIONS: Record<HazardCategory, string> = {
  Pothole: 'Deep craters, broken asphalt, or sunken edges in a travel lane.',
  Flooding: 'Standing water, clogged drains, or washed-out shoulders after rain.',
  Obstruction: 'Fallen branches, debris, or stalled obstacles blocking the way.',
  'Poor Lighting': 'Outages or dark curves where visibility drops after dusk.',
};

const SEVERITY_GUIDE: { level: HazardSeverity; description: string }[] = [
  {
    level: 'High',
    description:
      'Active lane hazard or severe road damage that requires slowing down or choosing another route.',
  },
  {
    level: 'Moderate',
    description:
      'Partial blockage, pooling water, or surface issue that affects one lane or the shoulder.',
  },
  {
    level: 'Low',
    description:
      'Awareness item such as dim lighting or minor wear to keep in mind before driving.',
  },
];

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

      <section className="home-band" aria-label="Tracked hazard categories and severity levels">
        <div className="container">
          <div className="landing-split">
            <div>
              <h2 className="section-heading">What you can track</h2>
              <p className="section-lead">
                Every report uses one of four road condition categories so commuters can
                scan reports quickly before heading out.
              </p>
              <ul className="context-list">
                {HAZARD_CATEGORIES.map((category) => {
                  const count = hazards.filter((h) => h.category === category).length;
                  return (
                    <li key={category} className="context-row">
                      <div className="context-row-head">
                        <span className="context-row-title-wrap">
                          <span className="cat-glyph low" aria-hidden="true">
                            <HazardIcon category={category} size={15} />
                          </span>
                          <span className="context-row-title">{category}</span>
                        </span>
                        <span className="context-count">
                          {count} {count === 1 ? 'report' : 'reports'}
                        </span>
                      </div>
                      <p className="context-row-copy">
                        {CATEGORY_DESCRIPTIONS[category]}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div>
              <h2 className="section-heading">Severity guide</h2>
              <p className="section-lead">
                Reports carry a three-level severity rating reflected in map pin colors
                and list badges.
              </p>
              <ul className="context-list">
                {SEVERITY_GUIDE.map((item) => (
                  <li key={item.level} className="context-row">
                    <div className="context-row-head">
                      <span className={`badge ${getSeverityBadgeClass(item.level)}`}>
                        {item.level}
                      </span>
                    </div>
                    <p className="context-row-copy">{item.description}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="home-band" aria-label="Current implementation and roadmap">
        <div className="container">
          <div className="landing-split">
            <div>
              <h2 className="section-heading">Built and working today</h2>
              <p className="section-lead">
                RoadSense-AI runs standalone in your browser by default or pairs with an
                optional FastAPI backend for shared storage.
              </p>
              <ul className="fact-list">
                <li>
                  Interactive Leaflet and OpenStreetMap map with severity pins,
                  click-to-place reporting, and parked-mode geolocation.
                </li>
                <li>
                  Search, category and severity filters, sorting by newest,
                  confirmations, or severity, and CSV export.
                </li>
                <li>
                  Duplicate-safe confirmation toggles, daylight and dark themes, and a
                  15-section Legal &amp; Privacy Center with local storage controls.
                </li>
                <li>
                  Optional FastAPI backend with SQLite persistence for hazard CRUD and
                  contact feedback.
                </li>
              </ul>
            </div>

            <div className="roadmap-panel">
              <h2 className="section-heading">Planned next</h2>
              <p className="section-lead">
                These capabilities are planned for future releases and are not yet active
                in this build.
              </p>
              <ul className="fact-list">
                <li>PostgreSQL and PostGIS runtime adapter for spatial queries.</li>
                <li>Account auth, rate limiting, and moderation for public deployments.</li>
                <li>Email delivery for contact feedback submissions.</li>
                <li>Photo-based hazard detection using YOLO and OpenCV.</li>
              </ul>
              <div style={{ marginTop: '1.25rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onNavigate('about')}
                >
                  About the project
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="home-band" aria-label="Safety reminder and quick access">
        <div className="container">
          <div className="cta-band">
            <div className="cta-band-copy">
              <h2>
                <AlertTriangle
                  size={18}
                  style={{ color: 'var(--sev-high-ink)', flexShrink: 0 }}
                  aria-hidden="true"
                />
                Plan before you drive
              </h2>
              <p>
                {apiMode
                  ? 'Reports sync with the configured backend API. '
                  : 'This preview uses labeled sample data stored locally in your browser. '}
                Check the map and submit updates only when your vehicle is safely
                parked. Community reports do not replace official road signs or traffic
                guidance.
              </p>
            </div>
            <div className="home-cta-row" style={{ marginBottom: 0 }}>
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
                onClick={() => onNavigate('safety')}
              >
                Safety &amp; Limits
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

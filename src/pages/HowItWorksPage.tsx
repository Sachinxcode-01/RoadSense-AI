import { MapPin, Search, ThumbsUp } from 'lucide-react';
import { PageId } from '../components/Navbar';

interface HowItWorksPageProps {
  onNavigate: (page: PageId) => void;
}

export function HowItWorksPage({ onNavigate }: HowItWorksPageProps) {
  return (
    <div className="container page-section">
      <h1 className="page-title">How RoadSense-AI works</h1>
      <p className="page-lead">
        A straightforward pre-trip workflow designed so you can check road conditions and
        contribute reports before getting behind the wheel.
      </p>

      <div className="workflow-list">
        <div className="workflow-step">
          <span className="editorial-icon" aria-hidden="true">
            <Search size={19} />
          </span>
          <h2>Browse &amp; filter</h2>
          <p>
            Open the Hazard Map to view recent reports filtered by category, severity, or
            street name—sorted by recency, confirmations, or severity.
          </p>
        </div>

        <div className="workflow-step">
          <span className="editorial-icon" aria-hidden="true">
            <MapPin size={19} />
          </span>
          <h2>Pin &amp; report</h2>
          <p>
            When safely parked, click the map or use your location to drop a pin, pick a
            category and severity, and add a short note for other drivers.
          </p>
        </div>

        <div className="workflow-step">
          <span className="editorial-icon" aria-hidden="true">
            <ThumbsUp size={19} />
          </span>
          <h2>Confirm &amp; export</h2>
          <p>
            Mark hazards still present (one vote per report), copy coordinates for your
            navigation app, or export visible reports to CSV.
          </p>
        </div>
      </div>

      <div className="surface-muted">
        <h2 style={{ fontSize: '1.2rem', margin: '0 0 0.45rem' }}>
          Planned next (not yet active)
        </h2>
        <p style={{ color: 'var(--text-secondary)', margin: '0 0 1.25rem', maxWidth: '64ch' }}>
          Photo-based hazard detection (YOLO/OpenCV), a PostgreSQL/PostGIS runtime adapter,
          user accounts with moderation, and email delivery for feedback are on the roadmap.
          This build uses SQLite when the FastAPI backend is connected and{' '}
          <code>localStorage</code> in standalone Demo Mode.
        </p>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => onNavigate('map')}
        >
          Open Hazard Map
        </button>
      </div>
    </div>
  );
}

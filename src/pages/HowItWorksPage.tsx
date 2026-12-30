import { PageId } from '../components/Navbar';

interface HowItWorksPageProps {
  onNavigate: (page: PageId) => void;
}

export function HowItWorksPage({ onNavigate }: HowItWorksPageProps) {
  return (
    <div className="container" style={{ padding: '2.5rem 1.25rem' }}>
      <h1 style={{ margin: '0 0 0.5rem' }}>How RoadSense-AI Works</h1>
      <p style={{ color: 'var(--text-secondary)', maxWidth: '640px', marginBottom: '2rem' }}>
        RoadSense-AI is designed around a straightforward pre-trip workflow so drivers can
        check road conditions before getting behind the wheel.
      </p>

      <div className="grid-3" style={{ marginBottom: '2.5rem' }}>
        <div className="card">
          <span className="badge badge-demo">Step 1</span>
          <h2 style={{ fontSize: '1.2rem', margin: '0.75rem 0 0.5rem' }}>Browse</h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Open the Hazard Map to view recent reports in your area, filtered by hazard
            type such as potholes, flooding, obstructions, or poor lighting.
          </p>
        </div>

        <div className="card">
          <span className="badge badge-demo">Step 2</span>
          <h2 style={{ fontSize: '1.2rem', margin: '0.75rem 0 0.5rem' }}>Report</h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            When safely parked, submit a new hazard with its location, category, severity,
            and an optional short note.
          </p>
        </div>

        <div className="card">
          <span className="badge badge-demo">Step 3</span>
          <h2 style={{ fontSize: '1.2rem', margin: '0.75rem 0 0.5rem' }}>Confirm</h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Other users can confirm if a hazard is still present so the most relevant
            reports stay visible.
          </p>
        </div>
      </div>

      <div className="card" style={{ backgroundColor: 'var(--bg-muted)' }}>
        <h2 style={{ fontSize: '1.25rem', margin: '0 0 0.5rem' }}>
          Planned Enhancements (Not Yet Active)
        </h2>
        <p style={{ color: 'var(--text-secondary)', margin: '0 0 1rem' }}>
          [PLACEHOLDER: AI photo hazard classification, live traffic/weather overlays, and
          multi-route hazard comparisons are planned for future versions and are not yet
          connected.]
        </p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => onNavigate('map')}
        >
          Try the Demo Hazard Map
        </button>
      </div>
    </div>
  );
}

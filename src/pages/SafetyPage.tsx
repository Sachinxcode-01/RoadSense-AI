import { AlertTriangle, ShieldAlert } from 'lucide-react';

export function SafetyPage() {
  return (
    <div className="container container-narrow page-section">
      <h1 className="page-title">Safety &amp; limits</h1>
      <p className="page-lead">
        Read these boundaries before using RoadSense-AI to plan a trip.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div className="surface">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.55rem' }}>
            <span className="cat-glyph high" aria-hidden="true">
              <AlertTriangle size={18} />
            </span>
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Do not use while driving</h2>
          </div>
          <p style={{ margin: 0, color: 'var(--text-secondary)', maxWidth: '64ch' }}>
            RoadSense-AI is a pre-trip planning tool. Check routes and submit reports only
            before you start driving or when your vehicle is safely parked. Never interact
            with maps or forms while operating a vehicle.
          </p>
        </div>

        <div className="surface">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.55rem' }}>
            <span className="editorial-icon" aria-hidden="true">
              <ShieldAlert size={18} />
            </span>
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Community-reported data limits</h2>
          </div>
          <ul
            style={{
              margin: 0,
              paddingLeft: '1.25rem',
              color: 'var(--text-secondary)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.45rem',
            }}
          >
            <li>Reports reflect user submissions and may not cover every hazard on the road.</li>
            <li>Conditions change quickly; a clear map never guarantees a hazard-free route.</li>
            <li>Always follow official road signs, traffic laws, and local authority guidance.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

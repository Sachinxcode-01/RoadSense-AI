import { AlertTriangle, ShieldAlert } from 'lucide-react';

export function SafetyPage() {
  return (
    <div className="container" style={{ padding: '2.5rem 1.25rem', maxWidth: '820px' }}>
      <h1 style={{ margin: '0 0 0.75rem' }}>Safety Guidance &amp; Limitations</h1>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>
        Please read these important safety boundaries before using RoadSense-AI.
      </p>

      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
          <AlertTriangle size={22} color="#B91C1C" aria-hidden="true" />
          <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Do Not Use While Driving</h2>
        </div>
        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
          RoadSense-AI is a pre-trip planning aid. Always check routes and submit hazard
          reports before you start driving or when your vehicle is safely parked. Never
          interact with forms or maps while operating a vehicle.
        </p>
      </div>

      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
          <ShieldAlert size={22} color="#0F4C81" aria-hidden="true" />
          <h2 style={{ fontSize: '1.25rem', margin: 0 }}>Community-Reported Data Limits</h2>
        </div>
        <ul style={{ margin: 0, paddingLeft: '1.25rem', color: 'var(--text-secondary)' }}>
          <li>
            Reports reflect user submissions and may not cover every hazard on the road.
          </li>
          <li>
            Road conditions change rapidly; a clear map does not guarantee a hazard-free
            route.
          </li>
          <li>
            Always follow official road signs, traffic laws, and local authority guidance.
          </li>
        </ul>
      </div>
    </div>
  );
}

import { AlertTriangle, CheckCircle2, MapPin, ShieldCheck } from 'lucide-react';
import { PageId } from '../components/Navbar';

interface HomePageProps {
  onNavigate: (page: PageId) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  return (
    <div>
      <section className="container hero-grid">
        <div>
          <span className="badge badge-demo" style={{ marginBottom: '0.75rem' }}>
            v1 Prototype — Demo Data Mode
          </span>
          <h1 style={{ fontSize: '2.5rem', lineHeight: 1.15, margin: '0 0 1rem' }}>
            Know what’s ahead before you drive.
          </h1>
          <p
            style={{
              fontSize: '1.1rem',
              color: 'var(--text-secondary)',
              margin: '0 0 1.75rem',
              maxWidth: '540px',
            }}
          >
            RoadSense-AI helps drivers and commuters check reported road hazards and share
            real-world road conditions in seconds.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate('map')}
            >
              <MapPin size={18} aria-hidden="true" />
              View Hazard Map
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate('how-it-works')}
            >
              How It Works
            </button>
          </div>
        </div>

        <div
          className="card"
          style={{ padding: '1rem', background: '#f1f5f9' }}
          role="img"
          aria-label="Illustration of a clear two-lane road with hazard pins for pre-trip planning"
        >
          <svg
            viewBox="0 0 480 300"
            width="100%"
            height="auto"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect width="480" height="300" rx="8" fill="#e2e8f0" />
            <path d="M60 280 L185 40 L295 40 L420 280 Z" fill="#334155" />
            <line
              x1="240"
              y1="55"
              x2="240"
              y2="270"
              stroke="#f8fafc"
              strokeWidth="4"
              strokeDasharray="16 14"
            />
            <circle cx="190" cy="175" r="14" fill="#d97706" />
            <circle cx="190" cy="175" r="5" fill="#ffffff" />
            <circle cx="290" cy="120" r="14" fill="#0f4c81" />
            <circle cx="290" cy="120" r="5" fill="#ffffff" />
          </svg>
        </div>
      </section>

      <section className="container" style={{ paddingBottom: '2rem' }}>
        <div className="grid-3">
          <div className="card">
            <MapPin size={24} color="#0F4C81" aria-hidden="true" />
            <h2 style={{ fontSize: '1.2rem', margin: '0.75rem 0 0.5rem' }}>
              Check Your Area
            </h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Browse recent hazard reports—potholes, flooding, obstructions, and poor
              lighting—before starting your trip.
            </p>
          </div>

          <div className="card">
            <AlertTriangle size={24} color="#d37408ff" aria-hidden="true" />
            <h2 style={{ fontSize: '1.2rem', margin: '0.75rem 0 0.5rem' }}>
              Report in Seconds
            </h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Pin a location, pick a category, and add a short note so other drivers know
              what to expect.
            </p>
          </div>

          <div className="card">
            <ShieldCheck size={24} color="#15803D" aria-hidden="true" />
            <h2 style={{ fontSize: '1.2rem', margin: '0.75rem 0 0.5rem' }}>
              Built for Clarity
            </h2>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Simple, distraction-free trip planning. RoadSense-AI is a pre-trip aid and
              does not replace safe driving.
            </p>
          </div>
        </div>
      </section>

      <section className="container" style={{ marginTop: '1rem' }}>
        <div className="alert-box alert-info">
          <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
          <div>
            <strong>Prototype Notice:</strong> This build uses clearly labeled demo data
            on an interactive OpenStreetMap map. By default, submitted reports are stored
            locally in your browser; connect the optional FastAPI backend via{' '}
            <code>VITE_API_URL</code> for shared storage.
          </div>
        </div>
      </section>
    </div>
  );
}

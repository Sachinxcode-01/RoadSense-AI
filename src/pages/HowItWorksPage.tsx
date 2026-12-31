import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Download,
  MapPin,
  Search,
  ShieldAlert,
  ThumbsUp,
} from 'lucide-react';
import { PageId } from '../components/Navbar';
import { Reveal } from '../components/Reveal';

interface HowItWorksPageProps {
  onNavigate: (page: PageId) => void;
}

const WORKFLOW = [
  {
    num: 1,
    icon: Search,
    title: 'Inspect & filter',
    detail:
      'Filter by Pothole, Flooding, Obstruction, or Poor Lighting, narrow by severity, search road names or notes, and sort by newest, confirmations, or severity.',
    output: 'Synchronized list + map pins + live summary totals',
  },
  {
    num: 2,
    icon: MapPin,
    title: 'Drop a pin when parked',
    detail:
      'Click empty map space or use optional on-demand geolocation to position a draft pin. Add location text, pick category and severity, and include a helpful note.',
    output: 'Validated report saved to localStorage or POST /api/hazards',
  },
  {
    num: 3,
    icon: ThumbsUp,
    title: 'Confirm or mark resolved',
    detail:
      'Verify active hazards with duplicate-safe confirmation toggles. When a hazard has been cleared, mark it Resolved (PATCH /api/hazards/{id}) or reopen if it returns.',
    output: 'Accurate live verification counts and lifecycle status',
  },
  {
    num: 4,
    icon: Download,
    title: 'Copy coords or export CSV',
    detail:
      'Copy exact latitude/longitude for trip planning apps or export visible reports to CSV with formula-injection protection—client-side or via GET /api/hazards/export.',
    output: 'Portable RFC-compliant CSV dataset',
  },
];

const SAFETY_RULES = [
  'Check hazards and submit reports only before driving or when safely parked.',
  'An empty map does not guarantee a hazard-free road—conditions change quickly.',
  'Always follow official road signs, traffic laws, and local authority notices.',
  'Avoid submitting personal or sensitive details inside public hazard notes.',
];

export function HowItWorksPage({ onNavigate }: HowItWorksPageProps) {
  const [selected, setSelected] = useState(1);
  const current = WORKFLOW.find((s) => s.num === selected) ?? WORKFLOW[0];
  const CurrentIcon = current.icon;

  return (
    <div className="container page-section">
      <div className="rs-section-header">
        <h1 className="page-title">How RoadSense-AI works</h1>
        <p className="page-lead">
          A clear, distraction-free procedure connecting pre-trip checking, parked
          reporting, community verification, and FastAPI persistence.
        </p>
      </div>

      <Reveal>
        <div className="rs-stepper-layout" style={{ marginBottom: '2.75rem' }}>
          <div className="rs-step-tabs" role="tablist" aria-label="Workflow steps">
            {WORKFLOW.map((step) => {
              const StepIcon = step.icon;
              return (
                <button
                  key={step.num}
                  type="button"
                  role="tab"
                  aria-selected={selected === step.num}
                  className={`rs-step-tab ${selected === step.num ? 'active' : ''}`}
                  onClick={() => setSelected(step.num)}
                >
                  <span className="rs-step-num">{step.num}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="rs-step-tab-title">{step.title}</span>
                    <span className="rs-step-tab-sub">{step.output}</span>
                  </span>
                  <StepIcon size={16} style={{ opacity: 0.65, flexShrink: 0 }} aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <div className="rs-step-detail" key={current.num} role="tabpanel">
            <span className="rs-bento-icon" style={{ marginBottom: '0.9rem' }} aria-hidden="true">
              <CurrentIcon size={20} />
            </span>
            <h2 style={{ fontSize: '1.35rem', margin: '0 0 0.6rem' }}>
              {current.num}. {current.title}
            </h2>
            <p style={{ margin: '0 0 1.25rem', color: 'var(--text-secondary)', lineHeight: 1.62 }}>
              {current.detail}
            </p>
            <div className="rs-meta-tile" style={{ marginBottom: '1.25rem' }}>
              <span className="rs-meta-tile-label">Outcome</span>
              <span className="rs-meta-tile-value">{current.output}</span>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm rs-btn-sheen"
              onClick={() => onNavigate('map')}
            >
              Open Hazard Map
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </Reveal>

      <div className="landing-split">
        <Reveal delay={40}>
          <div className="rs-bento-card" style={{ height: '100%' }}>
            <span className="rs-bento-icon info" aria-hidden="true">
              <Database size={20} />
            </span>
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>
              Storage &amp; roadmap transparency
            </h2>
            <p>
              Standalone mode ships with a real City of Seattle Open Data (311) snapshot
              stored locally in <code>localStorage</code>. Connecting the FastAPI v0.6
              backend via <code>VITE_API_URL</code> enables SQLite or PostgreSQL/PostGIS
              storage, spatial radius queries, multi-city <code>/api/hazards/sync</code>,
              photo analysis, server-side filters, and CSV exports.
            </p>
            <p>
              Multi-user accounts, Redis-backed distributed rate limiting, and custom-trained
              YOLO model weights remain planned next; optional local YOLO weights,
              PostgreSQL/PostGIS via <code>DATABASE_URL</code>, and Resend/SMTP delivery
              are supported via environment variables.
            </p>
          </div>
        </Reveal>

        <Reveal delay={90}>
          <div className="rs-bento-card" style={{ height: '100%' }}>
            <span className="rs-bento-icon warn" aria-hidden="true">
              <ShieldAlert size={20} />
            </span>
            <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Safety boundaries</h2>
            <ul className="rs-feature-bullets">
              {SAFETY_RULES.map((rule) => (
                <li key={rule} className="rs-feature-bullet">
                  <CheckCircle2
                    size={16}
                    style={{ flexShrink: 0, color: 'var(--safe)', marginTop: 2 }}
                    aria-hidden="true"
                  />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </div>
  );
}

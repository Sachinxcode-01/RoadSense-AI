import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Database,
  Download,
  Eye,
  Layers,
  Lock,
  MapPin,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  ThumbsUp,
  Zap,
} from 'lucide-react';
import { HazardIcon } from '../components/HazardIcon';
import { PageId } from '../components/Navbar';
import { Reveal } from '../components/Reveal';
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
  apiVersion?: string | null;
  isLoading: boolean;
  onNavigate: (page: PageId) => void;
  onInspectHazard: (id: string) => void;
}

const PROCESS_STEPS = [
  {
    step: 1,
    title: 'Plan & check your area',
    subtitle: 'Pre-trip overview',
    summary:
      'Open RoadSense-AI before starting your drive to review active hazards, high-severity clusters, and recent community confirmations along your route.',
    action: 'Click Open Hazard Map or jump directly to any report from the live preview.',
    system: 'Loads cached localStorage reports instantly or syncs live data via GET /api/hazards.',
    safety: 'Always inspect routes before shifting into drive.',
  },
  {
    step: 2,
    title: 'Filter, search & inspect',
    subtitle: 'Find what matters',
    summary:
      'Narrow down reports by category (Pothole, Flooding, Obstruction, Poor Lighting), severity level, or keyword search across road names and notes.',
    action: 'Use filter chips, severity controls, search input, and sort toggles together.',
    system: 'Synchronizes map pins, summary counters, and the interactive report list in real time.',
    safety: 'Sort by Highest severity to spot dangerous lane blockages first.',
  },
  {
    step: 3,
    title: 'Pin & submit a hazard',
    subtitle: 'Parked reporting',
    summary:
      'Drop an exact pin on the OpenStreetMap canvas—or use parked-mode geolocation—pick a category and severity, add a short note, and submit.',
    action: 'Click the map or press Use my location, complete the form, and save.',
    system: 'Validates coordinates and fields before persisting to localStorage or POST /api/hazards.',
    safety: 'Never interact with the map or reporting form while driving.',
  },
  {
    step: 4,
    title: 'Confirm & track status',
    subtitle: 'Community verification',
    summary:
      'Other commuters verify active reports with duplicate-safe confirmations and can mark cleared hazards as Resolved so active issues stay accurate.',
    action: 'Toggle Still present to add/remove your confirmation or mark a report Resolved.',
    system: 'Updates confirmation counts via POST /api/hazards/{id}/confirm and status via PATCH /api/hazards/{id}.',
    safety: 'Confirmations prevent duplicate votes from the same browser session.',
  },
  {
    step: 5,
    title: 'Copy coords or export CSV',
    subtitle: 'Portability & review',
    summary:
      'Copy exact latitude/longitude for your navigation app or export filtered reports as a formula-safe CSV file for trip planning or civic review.',
    action: 'Click Copy coords on any report or press Export CSV from the map toolbar.',
    system: 'Generates RFC-compliant CSV client-side or via GET /api/hazards/export.',
    safety: 'Verify road conditions in person and obey official signs.',
  },
];

type FeatureTabId = 'map' | 'reporting' | 'verification' | 'backend' | 'privacy';

const FEATURE_TABS: {
  id: FeatureTabId;
  label: string;
  title: string;
  summary: string;
  points: { lead: string; detail: string }[];
  tags: string[];
}[] = [
  {
    id: 'map',
    label: 'Map & Discovery',
    title: 'Spatial awareness without visual noise',
    summary:
      'A crisp Leaflet + OpenStreetMap workspace built so drivers scan hazards in seconds—both in bright daylight and night-drive dark mode.',
    points: [
      {
        lead: 'Shape + color pins',
        detail: 'Each marker pairs a distinct Lucide icon with semantic severity color so reports remain legible without relying on color alone.',
      },
      {
        lead: 'Synced list & canvas',
        detail: 'Clicking any row smoothly pans and highlights its marker on the map, and clicking a marker highlights its matching report card.',
      },
      {
        lead: 'Live summary bar',
        detail: 'Reconciles active totals, high-severity counts, confirmations, and top category automatically whenever filters change.',
      },
    ],
    tags: ['Leaflet 1.9', 'OpenStreetMap', 'Synced focus', 'Dark-mode map filter'],
  },
  {
    id: 'reporting',
    label: 'Reporting & GPS',
    title: 'Pin-accurate hazard intake in seconds',
    summary:
      'Designed for parked, one-handed or desktop submission with immediate validation and clear error guidance.',
    points: [
      {
        lead: 'Click-to-place precision',
        detail: 'Click anywhere on the map to position a draft pin, with coordinates rounded cleanly to four decimal places.',
      },
      {
        lead: 'Parked geolocation',
        detail: 'Optional browser geolocation moves the draft pin to your parked coordinates on demand—never tracked in the background.',
      },
      {
        lead: 'Accessible validation',
        detail: 'Inline field errors announce clearly via aria-invalid and aria-describedby, with live toast confirmations on submit.',
      },
    ],
    tags: ['On-demand GPS', 'Inline validation', 'Animated toasts', '1000-char notes'],
  },
  {
    id: 'verification',
    label: 'Verification & Status',
    title: 'Keep reports current and trustworthy',
    summary:
      'Community confirmation and lifecycle statuses separate active lane hazards from cleared issues.',
    points: [
      {
        lead: 'Duplicate-safe votes',
        detail: 'Track confirmed report IDs locally so clicking toggles cleanly between confirmed and unconfirmed without inflating counts.',
      },
      {
        lead: 'Active & Resolved states',
        detail: 'Update any report status to Resolved when cleared—or reopen it—backed by PATCH /api/hazards/{id} and local persistence.',
      },
      {
        lead: 'CSV export safety',
        detail: 'Neutralizes spreadsheet formula prefixes (=, +, -, @) on user text before exporting to CSV.',
      },
    ],
    tags: ['Vote toggle', 'Active/Resolved', 'Formula-safe CSV', 'Copy coords'],
  },
  {
    id: 'backend',
    label: 'Backend & API',
    title: 'FastAPI v0.5 + live Seattle 311 sync',
    summary:
      'Run standalone with a real Seattle Open Data (311) snapshot or connect the FastAPI backend via VITE_API_URL for shared SQLite persistence, live sync, rate limiting, and photo analysis.',
    points: [
      {
        lead: 'Real civic open data',
        detail: 'POST /api/hazards/sync pulls real potholes, clogged drains, obstructions, and streetlight outages from City of Seattle Find It, Fix It (5ngg-rpne).',
      },
      {
        lead: 'Photo hazard analysis',
        detail: 'POST /api/hazards/analyze-photo analyzes uploaded JPEG/PNG/WebP photos in memory using Gemini Vision (or local Pillow heuristic fallback).',
      },
      {
        lead: 'Hardened for deployment',
        detail: 'Includes per-IP rate limiting, optional admin token guard, Resend/SMTP contact delivery, Dockerfile, render.yaml, and vercel.json.',
      },
    ],
    tags: ['FastAPI 0.5', 'Seattle 311 API', 'Rate limited', 'Photo AI'],
  },
  {
    id: 'privacy',
    label: 'Accessibility & Privacy',
    title: 'Built with transparency and control',
    summary:
      'Includes keyboard-first navigation, reduced-motion support, and a full 15-section Legal & Privacy Center.',
    points: [
      {
        lead: 'Granular storage consent',
        detail: 'Toggle remembering your theme or saving local hazard reports independently, plus one-click local data reset.',
      },
      {
        lead: 'Motion accessibility',
        detail: 'Every animation respects prefers-reduced-motion: reduce, preserving state clarity while removing spatial movement.',
      },
      {
        lead: 'Keyboard navigation',
        detail: 'Skip link, visible focus rings, aria-pressed states, Escape menu dismissal, and clean tab order throughout.',
      },
    ],
    tags: ['15-section Legal Center', 'WCAG AA contrast', 'Reduced motion', 'Local controls'],
  },
];

const API_ENDPOINTS: { method: 'GET' | 'POST' | 'PATCH' | 'DELETE'; path: string; desc: string }[] = [
  { method: 'GET', path: '/api/health', desc: 'API health, version, and active storage mode.' },
  { method: 'GET', path: '/api/stats', desc: 'Aggregate counts by severity, status, category, and confirmations.' },
  { method: 'GET', path: '/api/cities', desc: 'List supported 311 cities (Seattle, SF, Chicago, NYC).' },
  { method: 'GET', path: '/api/hazards', desc: 'Filter by category, severity, status, search, sort, or radiusKm.' },
  { method: 'POST', path: '/api/hazards/sync', desc: 'Sync live road hazards from Seattle, SF, Chicago, or NYC 311.' },
  { method: 'POST', path: '/api/hazards/analyze-photo', desc: 'Analyze an uploaded road photo for category and severity.' },
  { method: 'GET', path: '/api/hazards/export', desc: 'Download filtered reports as a formula-safe CSV file.' },
  { method: 'GET', path: '/api/hazards/{id}', desc: 'Fetch a single hazard report by ID.' },
  { method: 'POST', path: '/api/hazards', desc: 'Validate and create a new road hazard report.' },
  { method: 'PATCH', path: '/api/hazards/{id}', desc: 'Edit fields or toggle Active / Resolved status.' },
  { method: 'POST', path: '/api/hazards/{id}/confirm', desc: 'Confirm or unconfirm an active hazard report.' },
  { method: 'DELETE', path: '/api/hazards/{id}', desc: 'Remove a hazard report from storage.' },
  { method: 'POST', path: '/api/contact', desc: 'Store contact feedback messages securely.' },
];

const CATEGORY_DESCRIPTIONS: Record<HazardCategory, string> = {
  Pothole: 'Deep craters, broken asphalt, or sunken edges in a travel lane.',
  Flooding: 'Standing water, clogged drains, or washed-out shoulders after rain.',
  Obstruction: 'Fallen branches, debris, or stalled obstacles blocking the way.',
  'Poor Lighting': 'Outages or dark curves where visibility drops after dusk.',
};

const ADVANTAGES = [
  {
    icon: Zap,
    title: 'Fast pre-trip clarity',
    text: 'Check road issues along your commute in seconds without account walls, popups, or bloated dashboards.',
  },
  {
    icon: ShieldCheck,
    title: 'Distraction-free safety posture',
    text: 'Explicitly built for parked pre-trip checks—never turn-by-turn phone interaction while operating a vehicle.',
  },
  {
    icon: ThumbsUp,
    title: 'Duplicate-safe verification',
    text: 'One confirmation per report per session keeps rankings trustworthy and surfaces still-present hazards first.',
  },
  {
    icon: Database,
    title: 'Offline-first & API-ready',
    text: 'Works instantly with browser storage, and upgrades seamlessly to the FastAPI + SQLite backend whenever connected.',
  },
  {
    icon: Eye,
    title: 'Legible day and night',
    text: 'High-contrast Daylight Cartography and Night-Drive Dark Mode keep pins, badges, and map tiles sharp at any hour.',
  },
  {
    icon: Lock,
    title: 'Honest privacy controls',
    text: 'On-demand location only, zero background tracking, local reset controls, and full data portability via CSV.',
  },
];

export function HomePage({
  hazards,
  apiMode,
  apiVersion,
  isLoading,
  onNavigate,
  onInspectHazard,
}: HomePageProps) {
  const [activeStep, setActiveStep] = useState(1);
  const [activeTab, setActiveTab] = useState<FeatureTabId>('map');

  const summary = summarizeHazards(hazards);
  const previewRows = hazards.slice(0, 4);
  const totalForBars = Math.max(1, summary.total);
  const resolvedCount = hazards.filter((h) => h.status === 'Resolved').length;

  const currentStep =
    PROCESS_STEPS.find((item) => item.step === activeStep) ?? PROCESS_STEPS[0];
  const currentTab =
    FEATURE_TABS.find((tab) => tab.id === activeTab) ?? FEATURE_TABS[0];

  return (
    <div>
      {/* 1. Modern Atmospheric Hero */}
      <section className="rs-hero-wrap">
        <div className="rs-hero-bg" aria-hidden="true" />
        <div className="container rs-hero">
          <div>
            <div className="rs-live-pill rs-hero-lead-in">
              <span
                className={`rs-pulse-dot ${apiMode ? '' : 'is-demo'}`}
                aria-hidden="true"
              />
              <span>
                {apiMode
                  ? `FastAPI v${apiVersion ?? '0.6.0'} + Multi-city 311`
                  : 'Real Seattle 311 snapshot'}
              </span>
            </div>

            <h1 className="rs-hero-title rs-hero-lead-in">
              Know the road before you roll out.
            </h1>
            <p className="rs-hero-copy rs-hero-sub-in">
              RoadSense-AI gives drivers and communities a clean, animated pre-trip
              command map to browse potholes, flooding, obstructions, and lighting
              hazards—and verify conditions in seconds when safely parked.
            </p>

            <div className="home-cta-row rs-hero-cta-in">
              <button
                type="button"
                className="btn btn-primary rs-btn-sheen"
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
                Explore Process
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>

            <div className="rs-hero-metrics rs-hero-sub-in" aria-label="Live report metrics">
              <div>
                <span className="rs-hero-metric-val">{summary.total}</span>
                <span className="rs-hero-metric-label">Tracked reports</span>
              </div>
              <div>
                <span className="rs-hero-metric-val">{summary.totalConfirmations}</span>
                <span className="rs-hero-metric-label">Confirmations</span>
              </div>
              <div>
                <span className="rs-hero-metric-val">{resolvedCount}</span>
                <span className="rs-hero-metric-label">Marked resolved</span>
              </div>
            </div>
          </div>

          <div
            className="rs-command-card rs-hero-card-in"
            aria-label="Live hazard snapshot preview"
          >
            <div className="rs-command-top">
              <div>
                <h2 className="home-preview-title">Live road snapshot</h2>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {apiMode ? 'Synced with SQLite + Seattle 311' : 'Click any row to open on map'}
                </span>
              </div>
              <span className={`badge ${apiMode ? 'badge-safe' : 'badge-low'}`}>
                {apiMode ? 'Live API' : 'Seattle 311'}
              </span>
            </div>

            <div className="rs-command-bars">
              <div className="rs-mini-bar-block">
                <div className="rs-mini-bar-meta">
                  <span>High</span>
                  <strong>{summary.highCount}</strong>
                </div>
                <div className="rs-mini-bar-track">
                  <div
                    className="rs-mini-bar-fill high"
                    style={{ width: `${Math.round((summary.highCount / totalForBars) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="rs-mini-bar-block">
                <div className="rs-mini-bar-meta">
                  <span>Moderate</span>
                  <strong>{summary.moderateCount}</strong>
                </div>
                <div className="rs-mini-bar-track">
                  <div
                    className="rs-mini-bar-fill mod"
                    style={{ width: `${Math.round((summary.moderateCount / totalForBars) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="rs-mini-bar-block">
                <div className="rs-mini-bar-meta">
                  <span>Low</span>
                  <strong>{summary.lowCount}</strong>
                </div>
                <div className="rs-mini-bar-track">
                  <div
                    className="rs-mini-bar-fill low"
                    style={{ width: `${Math.round((summary.lowCount / totalForBars) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {isLoading ? (
              <div style={{ padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div className="skeleton-line" style={{ width: '78%' }} />
                <div className="skeleton-line" style={{ width: '62%' }} />
                <div className="skeleton-line" style={{ width: '85%' }} />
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
                        <span
                          className={`badge ${
                            h.status === 'Resolved'
                              ? 'badge-resolved'
                              : getSeverityBadgeClass(h.severity)
                          }`}
                        >
                          {h.status === 'Resolved' ? 'Resolved' : h.severity}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="home-preview-footer">
              <span className="tabular-nums">
                Top type: <strong>{summary.topCategory ?? 'None'}</strong>
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => onNavigate('map')}
              >
                Open full map
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Modern Bento Grid */}
      <section className="rs-section" aria-label="Platform capabilities overview">
        <div className="container">
          <Reveal>
            <div className="rs-section-header">
              <h2 className="rs-section-title">Everything needed for pre-trip road awareness</h2>
              <p className="rs-section-sub">
                From pin-accurate reporting and duplicate-safe confirmations to live backend
                sync and CSV portability—packaged in one calm, modern interface.
              </p>
            </div>
          </Reveal>

          <div className="rs-bento-grid">
            <Reveal delay={40} className="rs-bento-span-2">
              <article className="rs-bento-card" style={{ height: '100%' }}>
                <span className="rs-bento-icon" aria-hidden="true">
                  <Compass size={20} />
                </span>
                <h3>Interactive OpenStreetMap &amp; smart pin workflow</h3>
                <p>
                  Every hazard appears with a shape-and-color marker so you can distinguish
                  potholes, flooding, obstructions, and lighting outages at a glance. Click
                  anywhere to drop a draft pin, use parked-mode geolocation, or jump straight
                  to any report from the synchronized list.
                </p>
                <div className="rs-bento-list">
                  <span className="rs-tag">Click-to-place pins</span>
                  <span className="rs-tag">On-demand GPS</span>
                  <span className="rs-tag">Synced list &amp; map</span>
                  <span className="rs-tag">Copy coordinates</span>
                </div>
              </article>
            </Reveal>

            <Reveal delay={90}>
              <article className="rs-bento-card" style={{ height: '100%' }}>
                <span className="rs-bento-icon safe" aria-hidden="true">
                  <ThumbsUp size={20} />
                </span>
                <h3>Verified community loop</h3>
                <p>
                  Drivers confirm whether hazards are still present with one vote per
                  session and can mark cleared issues as Resolved.
                </p>
                <div className="rs-bento-list">
                  <span className="rs-tag">Duplicate-safe</span>
                  <span className="rs-tag">Active / Resolved</span>
                </div>
              </article>
            </Reveal>

            <Reveal delay={60}>
              <article className="rs-bento-card" style={{ height: '100%' }}>
                <span className="rs-bento-icon warn" aria-hidden="true">
                  <SlidersHorizontal size={20} />
                </span>
                <h3>Multi-signal filtering</h3>
                <p>
                  Combine category chips, severity filters, instant search across street
                  names and notes, and three smart sort orders.
                </p>
                <div className="rs-bento-list">
                  <span className="rs-tag">Instant search</span>
                  <span className="rs-tag">3 sort modes</span>
                </div>
              </article>
            </Reveal>

            <Reveal delay={110}>
              <article className="rs-bento-card" style={{ height: '100%' }}>
                <span className="rs-bento-icon info" aria-hidden="true">
                  <Download size={20} />
                </span>
                <h3>Formula-safe CSV export</h3>
                <p>
                  Export visible reports directly from the client or via the FastAPI export
                  endpoint with automatic formula-prefix sanitization.
                </p>
                <div className="rs-bento-list">
                  <span className="rs-tag">Client &amp; API export</span>
                  <span className="rs-tag">Civic ready</span>
                </div>
              </article>
            </Reveal>

            <Reveal delay={150}>
              <article className="rs-bento-card" style={{ height: '100%' }}>
                <span className="rs-bento-icon" aria-hidden="true">
                  <Sparkles size={20} />
                </span>
                <h3>Daylight &amp; night-drive UI</h3>
                <p>
                  Switch smoothly between crisp Daylight Cartography and low-glare Dark
                  Mode, complete with animated glass toasts and reduced-motion support.
                </p>
                <div className="rs-bento-list">
                  <span className="rs-tag">Dark mode map</span>
                  <span className="rs-tag">WCAG AA</span>
                </div>
              </article>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 3. Interactive Step-by-Step Process / Procedure */}
      <section className="rs-section" aria-label="How it works process and procedure">
        <div className="container">
          <Reveal>
            <div className="rs-section-header">
              <h2 className="rs-section-title">How it works: the 5-step procedure</h2>
              <p className="rs-section-sub">
                Select any step below to see the exact user action, system behavior, and
                safety rule from pre-trip check through resolution.
              </p>
            </div>
          </Reveal>

          <Reveal delay={60}>
            <div className="rs-stepper-layout">
              <div className="rs-step-tabs" role="tablist" aria-label="RoadSense-AI procedure steps">
                {PROCESS_STEPS.map((item) => (
                  <button
                    key={item.step}
                    type="button"
                    role="tab"
                    aria-selected={activeStep === item.step}
                    className={`rs-step-tab ${activeStep === item.step ? 'active' : ''}`}
                    onClick={() => setActiveStep(item.step)}
                  >
                    <span className="rs-step-num">{item.step}</span>
                    <span>
                      <span className="rs-step-tab-title">{item.title}</span>
                      <span className="rs-step-tab-sub">{item.subtitle}</span>
                    </span>
                  </button>
                ))}
              </div>

              <div className="rs-step-detail" key={currentStep.step} role="tabpanel">
                <span className="badge badge-demo" style={{ marginBottom: '0.8rem' }}>
                  Step {currentStep.step} of {PROCESS_STEPS.length}
                </span>
                <h3 style={{ fontSize: '1.4rem', margin: '0 0 0.65rem' }}>
                  {currentStep.title}
                </h3>
                <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.62 }}>
                  {currentStep.summary}
                </p>

                <div className="rs-step-detail-meta">
                  <div className="rs-meta-tile">
                    <span className="rs-meta-tile-label">User action</span>
                    <span className="rs-meta-tile-value">{currentStep.action}</span>
                  </div>
                  <div className="rs-meta-tile">
                    <span className="rs-meta-tile-label">System / API</span>
                    <span className="rs-meta-tile-value">{currentStep.system}</span>
                  </div>
                  <div className="rs-meta-tile" style={{ gridColumn: '1 / -1' }}>
                    <span className="rs-meta-tile-label">Safety reminder</span>
                    <span className="rs-meta-tile-value">{currentStep.safety}</span>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 4. Detailed Feature Explorer */}
      <section className="rs-section" aria-label="Detailed feature explorer">
        <div className="container">
          <Reveal>
            <div className="rs-section-header">
              <h2 className="rs-section-title">Explore every feature in detail</h2>
              <p className="rs-section-sub">
                Switch tabs to inspect how the map, reporting intake, verification workflow,
                FastAPI backend, and privacy architecture fit together.
              </p>
            </div>
          </Reveal>

          <Reveal delay={60}>
            <div className="rs-tab-strip" role="tablist" aria-label="Feature categories">
              {FEATURE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className={`rs-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="rs-feature-panel" key={currentTab.id} role="tabpanel">
              <div>
                <h3 style={{ fontSize: '1.35rem', margin: '0 0 0.65rem' }}>
                  {currentTab.title}
                </h3>
                <p style={{ margin: '0 0 1.25rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  {currentTab.summary}
                </p>
                <div className="rs-bento-list" style={{ marginBottom: '1.25rem' }}>
                  {currentTab.tags.map((tag) => (
                    <span key={tag} className="rs-tag">
                      {tag}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm rs-btn-sheen"
                  onClick={() =>
                    onNavigate(currentTab.id === 'privacy' ? 'privacy' : 'map')
                  }
                >
                  {currentTab.id === 'privacy' ? 'Open Legal Center' : 'Try it on the map'}
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>

              <ul className="rs-feature-bullets">
                {currentTab.points.map((pt) => (
                  <li key={pt.lead} className="rs-feature-bullet">
                    <CheckCircle2
                      size={17}
                      style={{ flexShrink: 0, color: 'var(--safe)', marginTop: 2 }}
                      aria-hidden="true"
                    />
                    <span>
                      <strong>{pt.lead}:</strong> {pt.detail}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </section>

      {/* 5. Key Advantages */}
      <section className="rs-section" aria-label="Advantages of RoadSense-AI">
        <div className="container">
          <Reveal>
            <div className="rs-section-header">
              <h2 className="rs-section-title">Why drivers and communities use it</h2>
              <p className="rs-section-sub">
                Built around speed, clarity, and practical reliability instead of noisy
                social feeds or locked-in maps.
              </p>
            </div>
          </Reveal>

          <div className="rs-bento-grid">
            {ADVANTAGES.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} delay={Math.min(idx * 45, 220)}>
                  <article className="rs-bento-card" style={{ height: '100%' }}>
                    <span className="rs-bento-icon" aria-hidden="true">
                      <Icon size={19} />
                    </span>
                    <h3>{item.title}</h3>
                    <p>{item.text}</p>
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Tracked Categories & Backend API Architecture */}
      <section className="rs-section" aria-label="Hazard categories and backend API endpoints">
        <div className="container">
          <Reveal>
            <div className="landing-split" style={{ marginBottom: '2.75rem' }}>
              <div>
                <h2 className="rs-section-title" style={{ fontSize: '1.65rem' }}>
                  Tracked hazard categories
                </h2>
                <p className="rs-section-sub" style={{ marginBottom: '1.25rem' }}>
                  Live counts reflect the current map dataset across all four categories.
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
                        <p className="context-row-copy">{CATEGORY_DESCRIPTIONS[category]}</p>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="roadmap-panel">
                <span className="rs-bento-icon info" style={{ marginBottom: '0.85rem' }} aria-hidden="true">
                  <Server size={20} />
                </span>
                <h2 className="rs-section-title" style={{ fontSize: '1.5rem' }}>
                  Dual-mode architecture
                </h2>
                <p className="rs-section-sub" style={{ marginBottom: '1rem' }}>
                  Run immediately in the browser with a real Seattle 311 snapshot and{' '}
                  <code>localStorage</code>, or point <code>VITE_API_URL</code> at the
                  FastAPI v0.6 + SQLite/PostGIS service for shared storage, multi-city
                  311 sync, spatial radius queries, photo hazard analysis, and CSV exports.
                </p>
                <ul className="fact-list" style={{ marginBottom: '1.25rem' }}>
                  <li>Idempotent SQLite migrations add status, source, and reference IDs.</li>
                  <li>Reference PostgreSQL + PostGIS <code>schema.sql</code> and Docker/Render/Vercel configs.</li>
                  <li>Per-IP rate limiting, optional admin token guard, and Resend/SMTP contact delivery.</li>
                  <li>Planned next: PostGIS runtime adapter, user accounts, and custom-trained weights.</li>
                </ul>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onNavigate('about')}
                >
                  <Layers size={15} aria-hidden="true" />
                  About &amp; feedback
                </button>
              </div>
            </div>
          </Reveal>

          <Reveal delay={70}>
            <h3 style={{ fontSize: '1.15rem', margin: '0 0 0.85rem' }}>
              FastAPI v0.6 REST endpoints
            </h3>
            <div className="rs-endpoint-grid">
              {API_ENDPOINTS.map((ep) => (
                <div key={`${ep.method}-${ep.path}`} className="rs-endpoint-card">
                  <span
                    className={`rs-method rs-method-${ep.method.toLowerCase()}`}
                  >
                    {ep.method}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <span className="rs-endpoint-path">{ep.path}</span>
                    <p className="rs-endpoint-desc">{ep.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* 7. High-Contrast CTA Banner */}
      <section className="container" style={{ paddingBlock: '3rem 1.5rem' }}>
        <Reveal>
          <div className="rs-cta-card">
            <div>
              <h2>Ready to check your route?</h2>
              <p>
                Open the interactive hazard map to inspect active conditions, confirm what
                is still present, or submit a new report when safely parked. Do not use
                while driving.
              </p>
            </div>
            <div className="home-cta-row" style={{ marginBottom: 0 }}>
              <button
                type="button"
                className="btn rs-cta-light-btn rs-btn-sheen"
                onClick={() => onNavigate('map')}
              >
                <MapPin size={16} aria-hidden="true" />
                Open Hazard Map
              </button>
              <button
                type="button"
                className="btn rs-cta-ghost-btn"
                onClick={() => onNavigate('safety')}
              >
                Safety &amp; Limits
              </button>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}

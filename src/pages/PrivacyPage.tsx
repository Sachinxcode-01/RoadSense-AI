import { ReactNode, useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Cookie,
  Copyright,
  CreditCard,
  Download,
  FileText,
  Globe,
  Handshake,
  Lock,
  Mail,
  Scale,
  ScrollText,
  Search,
  Shield,
  Siren,
  Trash2,
  X,
} from 'lucide-react';
import { HazardReport } from '../data/demoHazards';
import { CONFIRMED_STORAGE_KEY, HAZARDS_STORAGE_KEY } from '../lib/hazards';

export interface StorageConsent {
  rememberTheme: boolean;
  saveLocalHazards: boolean;
}

export const CONSENT_STORAGE_KEY = 'roadsense.consent.v1';

interface PrivacyPageProps {
  hazards: HazardReport[];
  apiMode: boolean;
  consent: StorageConsent;
  onUpdateConsent: (next: StorageConsent) => void;
  onClearLocalData: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

interface LegalSection {
  number: string;
  id: string;
  title: string;
  status: string;
  statusClass: string;
  icon: ReactNode;
  keywords: string;
  content: ReactNode;
}

const OPEN_SOURCE_PACKAGES = [
  { name: 'react', version: '18.3.1', license: 'MIT', role: 'Frontend UI runtime' },
  { name: 'react-dom', version: '18.3.1', license: 'MIT', role: 'DOM rendering' },
  { name: 'leaflet', version: '1.9.4', license: 'BSD-2-Clause', role: 'Interactive slippy map' },
  { name: 'lucide-react', version: '0.468.0', license: 'ISC', role: 'UI icon library' },
  { name: 'vite', version: '6.4.6', license: 'MIT', role: 'Dev server & bundler' },
  { name: 'typescript', version: '5.6.3', license: 'Apache-2.0', role: 'Static type checking' },
  { name: 'vitest', version: '4.1.12', license: 'MIT', role: 'Unit test runner' },
  { name: '@vitejs/plugin-react', version: '4.7.0', license: 'MIT', role: 'React Vite integration' },
  { name: 'fastapi (optional backend)', version: '0.115.0', license: 'MIT', role: 'REST API framework' },
  { name: 'uvicorn (optional backend)', version: '0.30.0', license: 'BSD-3-Clause', role: 'ASGI server' },
  { name: 'pydantic (optional backend)', version: '2.9.0', license: 'MIT', role: 'Request validation' },
];

export function PrivacyPage({
  hazards,
  apiMode,
  consent,
  onUpdateConsent,
  onClearLocalData,
  onNotify,
}: PrivacyPageProps) {
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState('privacy-policy');
  const [confirmClear, setConfirmClear] = useState(false);

  const handleExportLocalJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      mode: apiMode ? 'connected-api' : 'demo-local',
      storageKeys: [HAZARDS_STORAGE_KEY, CONFIRMED_STORAGE_KEY, CONSENT_STORAGE_KEY],
      hazards,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'roadsense-local-data.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onNotify('success', 'Exported local hazard snapshot as JSON.');
  };

  const handleConfirmClear = () => {
    onClearLocalData();
    setConfirmClear(false);
    onNotify('success', 'Local browser data cleared and reset to defaults.');
  };

  const sections: LegalSection[] = useMemo(
    () => [
      {
        number: '01',
        id: 'privacy-policy',
        title: 'Privacy Policy',
        status: 'Active',
        statusClass: 'badge-safe',
        icon: <FileText size={16} aria-hidden="true" />,
        keywords: 'privacy policy personal data location coordinates localstorage backend sqlite',
        content: (
          <>
            <p>
              RoadSense-AI is designed to minimize personal data collection. It has no user
              accounts, passwords, or background tracking in this v1 build.
            </p>
            <ul>
              <li>
                <strong>Standalone Demo Mode:</strong> Hazard reports, confirmation toggles,
                and preferences stay solely inside your browser&apos;s{' '}
                <code>localStorage</code>.
              </li>
              <li>
                <strong>Connected Backend Mode:</strong> When <code>VITE_API_URL</code> is
                configured, submitted hazard fields (location label, category, severity,
                note, coordinates, timestamp) and contact form fields (name, email, message)
                are sent to that backend&apos;s SQLite database.
              </li>
              <li>
                <strong>Location Access:</strong> Clicking &ldquo;Use location&rdquo; calls
                the browser Geolocation API once to place a draft pin. Coordinates are not
                polled in the background.
              </li>
            </ul>
          </>
        ),
      },
      {
        number: '02',
        id: 'terms-conditions',
        title: 'Terms & Conditions',
        status: 'Active',
        statusClass: 'badge-safe',
        icon: <ScrollText size={16} aria-hidden="true" />,
        keywords: 'terms conditions safety driving disclaimer accuracy warranty',
        content: (
          <>
            <p>
              RoadSense-AI is a pre-trip road hazard awareness prototype provided &ldquo;as
              is&rdquo; without warranty of completeness, accuracy, or fitness for
              navigation.
            </p>
            <ul>
              <li>Never interact with maps, filters, or forms while operating a vehicle.</li>
              <li>
                Always obey official traffic laws, posted signage, and emergency guidance.
              </li>
              <li>
                Do not submit personal, defamatory, false, or sensitive information in public
                hazard descriptions.
              </li>
            </ul>
          </>
        ),
      },
      {
        number: '03',
        id: 'gdpr-compliance',
        title: 'GDPR Compliance',
        status: 'Operator-managed',
        statusClass: 'badge-moderate',
        icon: <Globe size={16} aria-hidden="true" />,
        keywords: 'gdpr eu eea rights access rectification erasure portability controller',
        content: (
          <>
            <p>
              In Demo Mode, RoadSense-AI does not transmit hazard reports or personal data to
              a RoadSense-AI server. For deployments connected to a FastAPI backend, the
              hosting operator acts as the Data Controller under GDPR (EU) 2016/679.
            </p>
            <p>
              Operators serving EEA/UK users must publish their controller identity, DPO or
              privacy contact email, and respond to Article 15–22 rights requests (access,
              rectification, erasure, restriction, portability, and objection).
            </p>
          </>
        ),
      },
      {
        number: '04',
        id: 'cookie-consent',
        title: 'Cookie Consent',
        status: 'Interactive',
        statusClass: 'badge-demo',
        icon: <Cookie size={16} aria-hidden="true" />,
        keywords: 'cookie consent localstorage tracking analytics preferences',
        content: (
          <>
            <p>
              This build sets <strong>zero HTTP tracking or advertising cookies</strong>. It
              uses browser <code>localStorage</code> only for functional preferences and
              local demo state. Manage your preferences below:
            </p>
            <div className="legal-interactive">
              <div className="consent-row">
                <div>
                  <p className="consent-title">Essential runtime state</p>
                  <p className="consent-desc">
                    Required for navigation, form validation, and saving your consent choice.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked="true"
                  aria-label="Essential runtime state (always active)"
                  className="toggle-switch"
                  disabled
                >
                  <span className="toggle-thumb" />
                </button>
              </div>

              <div className="consent-row">
                <div>
                  <p className="consent-title">Theme preference</p>
                  <p className="consent-desc">
                    Saves your daylight or night-drive dark mode choice in{' '}
                    <code>roadsense.theme</code>.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={consent.rememberTheme}
                  aria-label="Toggle saving theme preference"
                  className="toggle-switch"
                  onClick={() => {
                    onUpdateConsent({ ...consent, rememberTheme: !consent.rememberTheme });
                    onNotify(
                      'success',
                      `Theme persistence ${!consent.rememberTheme ? 'enabled' : 'disabled'}.`
                    );
                  }}
                >
                  <span className="toggle-thumb" />
                </button>
              </div>

              <div className="consent-row">
                <div>
                  <p className="consent-title">Local hazard persistence (Demo Mode)</p>
                  <p className="consent-desc">
                    Saves submitted demo reports and confirmation toggles in{' '}
                    <code>{HAZARDS_STORAGE_KEY}</code>.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={consent.saveLocalHazards}
                  aria-label="Toggle saving local demo hazard reports"
                  className="toggle-switch"
                  onClick={() => {
                    onUpdateConsent({
                      ...consent,
                      saveLocalHazards: !consent.saveLocalHazards,
                    });
                    onNotify(
                      'success',
                      `Local hazard persistence ${
                        !consent.saveLocalHazards ? 'enabled' : 'disabled'
                      }.`
                    );
                  }}
                >
                  <span className="toggle-thumb" />
                </button>
              </div>
            </div>
          </>
        ),
      },
      {
        number: '05',
        id: 'legal-basis',
        title: 'Legal Basis for Data Processing',
        status: 'Operator-managed',
        statusClass: 'badge-moderate',
        icon: <Scale size={16} aria-hidden="true" />,
        keywords: 'legal basis lawful gdpr article 6 legitimate interest consent',
        content: (
          <div className="legal-table-wrap">
            <table className="legal-table">
              <thead>
                <tr>
                  <th>Activity</th>
                  <th>Data</th>
                  <th>Typical GDPR Article 6 Basis</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Hazard reports</td>
                  <td>Location text, category, note, lat/lng</td>
                  <td>Legitimate interest (road safety awareness)</td>
                </tr>
                <tr>
                  <td>Geolocation pin placement</td>
                  <td>One-time browser lat/lng</td>
                  <td>Explicit consent (browser permission prompt)</td>
                </tr>
                <tr>
                  <td>Contact / feedback form</td>
                  <td>Name, email, message</td>
                  <td>Consent or legitimate interest (responding to inquiry)</td>
                </tr>
              </tbody>
            </table>
          </div>
        ),
      },
      {
        number: '06',
        id: 'marketing-consent',
        title: 'Marketing Consent',
        status: 'Not used',
        statusClass: 'badge-low',
        icon: <Mail size={16} aria-hidden="true" />,
        keywords: 'marketing email newsletter opt-in promotional ads',
        content: (
          <p>
            RoadSense-AI does <strong>not</strong> run newsletters, promotional email
            campaigns, behavioral advertising, or retargeting pixels. Email addresses entered
            in the feedback form are stored only for responding to that inquiry and are
            never used for marketing without separate explicit opt-in.
          </p>
        ),
      },
      {
        number: '07',
        id: 'data-deletion',
        title: 'Data Deletion',
        status: 'Interactive',
        statusClass: 'badge-demo',
        icon: <Trash2 size={16} aria-hidden="true" />,
        keywords: 'delete erasure reset clear localstorage export json remove',
        content: (
          <>
            <p>
              You can remove individual user-submitted hazard reports directly on the Hazard
              Map (calls <code>DELETE /api/hazards/:id</code> in Connected Mode). For local
              browser data, export a snapshot or clear all RoadSense-AI keys below.
            </p>
            <div className="legal-interactive">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleExportLocalJson}
                >
                  <Download size={15} aria-hidden="true" />
                  Export local JSON
                </button>
                {confirmClear ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={handleConfirmClear}
                    >
                      Confirm clear data
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setConfirmClear(false)}
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn btn-danger-outline btn-sm"
                    onClick={() => setConfirmClear(true)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    Clear local browser data
                  </button>
                )}
              </div>
              <p className="consent-desc">
                Clears <code>{HAZARDS_STORAGE_KEY}</code>, <code>{CONFIRMED_STORAGE_KEY}</code>,
                and <code>roadsense.theme</code>. Contact messages stored in a connected
                backend database must be deleted by that deployment&apos;s operator.
              </p>
            </div>
          </>
        ),
      },
      {
        number: '08',
        id: 'data-retention',
        title: 'Data Retention',
        status: 'Active',
        statusClass: 'badge-safe',
        icon: <Archive size={16} aria-hidden="true" />,
        keywords: 'retention schedule storage duration purge expiry sqlite',
        content: (
          <ul>
            <li>
              <strong>Browser Demo Mode:</strong> Stored in <code>localStorage</code> until
              you clear site data or click &ldquo;Clear local browser data&rdquo; above.
            </li>
            <li>
              <strong>Optional FastAPI SQLite Backend:</strong> This v1 build does{' '}
              <strong>not</strong> include an automated TTL/purge job. Records in{' '}
              <code>hazards</code> and <code>contact_messages</code> remain until manually
              deleted by a user or operator.
            </li>
            <li>
              <strong>Recommended Production Policy:</strong> Operators should define auto-
              expiry schedules (for example, archiving stale hazard reports and deleting
              resolved contact messages).
            </li>
          </ul>
        ),
      },
      {
        number: '09',
        id: 'data-processing-agreements',
        title: 'Data Processing Agreements',
        status: 'Operator-managed',
        statusClass: 'badge-moderate',
        icon: <Handshake size={16} aria-hidden="true" />,
        keywords: 'dpa processor agreement vendor subprocessors contract scc',
        content: (
          <p>
            This open-source repository does not ship pre-signed Data Processing Agreements
            (DPAs) because it includes no managed cloud hosting or SaaS backend. Public
            operators must execute DPAs with any hosting provider, database host, email
            relay (e.g., SMTP/Resend), or logging vendor they attach to their deployment.
          </p>
        ),
      },
      {
        number: '10',
        id: 'third-party-disclosures',
        title: 'Third-Party Disclosures',
        status: 'Active',
        statusClass: 'badge-safe',
        icon: <Search size={16} aria-hidden="true" />,
        keywords: 'third party osm openstreetmap google fonts maps disclosure subprocessor',
        content: (
          <>
            <p>
              RoadSense-AI does not sell data. The browser contacts only the external origins
              listed below:
            </p>
            <div className="legal-table-wrap">
              <table className="legal-table">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Purpose</th>
                    <th>When contacted</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>OpenStreetMap tile servers</td>
                    <td>Render interactive map tiles</td>
                    <td>When opening the Hazard Map</td>
                  </tr>
                  <tr>
                    <td>Google Fonts CDN</td>
                    <td>Load Space Grotesk &amp; Inter fonts</td>
                    <td>On initial page load</td>
                  </tr>
                  <tr>
                    <td>Google Maps (external link)</td>
                    <td>Open selected hazard coordinates</td>
                    <td>Only when you click &ldquo;Google Maps&rdquo;</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        ),
      },
      {
        number: '11',
        id: 'data-security',
        title: 'Data Security',
        status: 'Active',
        statusClass: 'badge-safe',
        icon: <Lock size={16} aria-hidden="true" />,
        keywords: 'security validation sql cors auth https encryption limits',
        content: (
          <>
            <p>Current implemented safeguards in this repository:</p>
            <ul>
              <li>Strict Pydantic schema validation and coordinate bounds checks in FastAPI.</li>
              <li>Parameterized SQLite queries (prevents SQL injection).</li>
              <li>
                CSV formula-prefix neutralization on exported reports and strict runtime
                parsing of <code>localStorage</code> payloads.
              </li>
              <li>
                Explicit CORS origin allowlist (<code>CORS_ORIGINS</code>) defaulting to
                localhost Vite ports.
              </li>
            </ul>
            <p>
              <strong>Known v1 limits:</strong> Public deployment requires adding HTTPS
              termination, authentication/authorization, rate limiting, and encryption at
              rest — none of which are enabled by default in this prototype.
            </p>
          </>
        ),
      },
      {
        number: '12',
        id: 'data-breach-procedures',
        title: 'Data Breach Procedures',
        status: 'Operator-managed',
        statusClass: 'badge-moderate',
        icon: <Siren size={16} aria-hidden="true" />,
        keywords: 'breach incident response 72 hours notification supervisory authority',
        content: (
          <p>
            Standalone Demo Mode holds no central server database. For connected backend
            deployments, operators should maintain an incident runbook covering: (1)
            immediate containment and credential rotation, (2) impact assessment of affected
            SQLite/contact records, (3) notification to relevant supervisory authorities
            within 72 hours where required by GDPR Article 33, and (4) prompt notification to
            affected individuals when high risk exists.
          </p>
        ),
      },
      {
        number: '13',
        id: 'intellectual-property',
        title: 'Intellectual Property',
        status: 'Active',
        statusClass: 'badge-safe',
        icon: <Copyright size={16} aria-hidden="true" />,
        keywords: 'intellectual property copyright license trademark ownership attribution',
        content: (
          <>
            <p>
              The RoadSense-AI name, interface design, and source code belong to the
              repository authors and contributors. Note: this repository does not currently
              include a root <code>LICENSE</code> file — confirm reuse terms with the
              repository owner before commercial redistribution.
            </p>
            <p>
              Map tiles remain &copy; OpenStreetMap contributors under the Open Database
              License (ODbL). Users retain responsibility for hazard text they submit.
            </p>
          </>
        ),
      },
      {
        number: '14',
        id: 'open-source-licences',
        title: 'Open-Source Licences',
        status: 'Active',
        statusClass: 'badge-safe',
        icon: <Shield size={16} aria-hidden="true" />,
        keywords: 'open source licences licenses mit bsd apache isc react leaflet fastapi',
        content: (
          <>
            <p>
              Exact licenses verified from the installed dependencies in this workspace:
            </p>
            <div className="legal-table-wrap">
              <table className="legal-table">
                <thead>
                  <tr>
                    <th>Package</th>
                    <th>Version</th>
                    <th>Licence</th>
                    <th>Role</th>
                  </tr>
                </thead>
                <tbody>
                  {OPEN_SOURCE_PACKAGES.map((pkg) => (
                    <tr key={pkg.name}>
                      <td>
                        <code>{pkg.name}</code>
                      </td>
                      <td className="tabular-nums">{pkg.version}</td>
                      <td>{pkg.license}</td>
                      <td>{pkg.role}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ),
      },
      {
        number: '15',
        id: 'payment-subscription-terms',
        title: 'Payment & Subscription Terms',
        status: 'Not applicable',
        statusClass: 'badge-low',
        icon: <CreditCard size={16} aria-hidden="true" />,
        keywords: 'payment subscription billing pricing refund stripe trial free',
        content: (
          <p>
            RoadSense-AI v1 is completely free to run and test. It has{' '}
            <strong>no paid plans, subscriptions, payment processors, or billing data</strong>.
            If a future operator introduces paid features, full pricing, renewal, tax, and
            cancellation/refund terms must be published before collecting payment.
          </p>
        ),
      },
    ],
    [apiMode, confirmClear, consent, hazards]
  );

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sections;
    return sections.filter(
      (s) =>
        s.number.includes(q) ||
        s.title.toLowerCase().includes(q) ||
        s.keywords.toLowerCase().includes(q)
    );
  }, [sections, query]);

  const jumpTo = (id: string) => {
    setActiveId(id);
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="container page-section">
      <h1 className="page-title">Legal &amp; Compliance Center</h1>
      <p className="page-lead">
        Plain-language documentation covering privacy, data handling, security, open-source
        licences, and operational responsibilities for RoadSense-AI (updated December 31, 2026
        · currently {apiMode ? 'Connected API mode' : 'Demo Mode'}).
      </p>

      <div className="alert-box alert-info" style={{ marginBottom: '1.75rem' }}>
        <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
        <span>
          This center accurately documents the prototype codebase and is not formal legal
          advice. Before a public launch, operators should add their legal entity name,
          registered address, and privacy contact email.
        </span>
      </div>

      <div className="legal-layout">
        <aside className="legal-rail" aria-label="Legal sections index">
          <div className="search-wrap" style={{ maxWidth: 'none', flex: 'none' }}>
            <Search size={15} className="search-icon" aria-hidden="true" />
            <label htmlFor="legal-search" className="sr-only">
              Filter legal sections
            </label>
            <input
              id="legal-search"
              type="search"
              className="search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter 15 sections..."
            />
            {query && (
              <button
                type="button"
                className="search-clear"
                onClick={() => setQuery('')}
                aria-label="Clear filter"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          <ul className="legal-toc">
            {filteredSections.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className={`legal-toc-btn ${activeId === s.id ? 'active' : ''}`}
                  onClick={() => jumpTo(s.id)}
                >
                  <span className="legal-num">{s.number}</span>
                  <span>{s.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <div className="legal-sections">
          {filteredSections.length === 0 ? (
            <div className="surface" style={{ textAlign: 'center', padding: '2rem' }}>
              <p style={{ margin: '0 0 0.75rem', color: 'var(--text-secondary)' }}>
                No legal sections match &ldquo;{query.trim()}&rdquo;.
              </p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setQuery('')}
              >
                Show all 15 sections
              </button>
            </div>
          ) : (
            filteredSections.map((s) => (
              <section key={s.id} id={s.id} className="legal-card">
                <div className="legal-card-head">
                  <div className="legal-card-title-row">
                    <span className="editorial-icon" style={{ width: 34, height: 34 }}>
                      {s.icon}
                    </span>
                    <h2>
                      <span className="legal-num" style={{ marginRight: '0.45rem' }}>
                        {s.number}
                      </span>
                      {s.title}
                    </h2>
                  </div>
                  <span className={`badge ${s.statusClass}`}>{s.status}</span>
                </div>
                <div className="legal-body">{s.content}</div>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

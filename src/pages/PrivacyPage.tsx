export function PrivacyPage() {
  return (
    <div className="container" style={{ padding: '2.5rem 1.25rem', maxWidth: '820px' }}>
      <h1 style={{ margin: '0 0 0.75rem' }}>Privacy &amp; Terms</h1>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <section>
          <h2 style={{ fontSize: '1.1rem', margin: '0 0 0.35rem' }}>Local Demo Mode</h2>
          <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
            When no backend API is configured, hazard reports and confirmation toggles are
            stored only in your browser&apos;s <code>localStorage</code> and are never
            sent to RoadSense-AI servers. Clear your browser storage at any time to reset
            demo data.
          </p>
        </section>

        <section>
          <h2 style={{ fontSize: '1.1rem', margin: '0 0 0.35rem' }}>Map Tiles &amp; Location</h2>
          <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
            Interactive map tiles are loaded from OpenStreetMap. Clicking &ldquo;Use my
            location&rdquo; requests your browser&apos;s coordinates solely to position a
            draft hazard pin; coordinates are not collected in the background.
          </p>
        </section>

        <section>
          <h2 style={{ fontSize: '1.1rem', margin: '0 0 0.35rem' }}>Connected Backend &amp; Use</h2>
          <p style={{ color: 'var(--text-secondary)', margin: 0 }}>
            If a deployment connects the optional FastAPI backend, submitted hazard reports
            and contact messages are stored by that deployment&apos;s operator. Do not
            submit personal or sensitive information in public hazard notes.
          </p>
        </section>
      </div>
    </div>
  );
}

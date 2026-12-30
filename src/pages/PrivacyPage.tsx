export function PrivacyPage() {
  return (
    <div className="container" style={{ padding: '2.5rem 1.25rem', maxWidth: '820px' }}>
      <h1 style={{ margin: '0 0 0.75rem' }}>Privacy &amp; Terms</h1>
      <div className="card">
        <p style={{ color: 'var(--text-secondary)', marginTop: 0 }}>
          [PLACEHOLDER: Add your privacy policy, data retention rules, and terms of use
          reviewed by the project owner.]
        </p>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 0 }}>
          In this v1 prototype, no personal data is transmitted to external servers. Any
          hazard reports you submit are stored only in your current browser session.
        </p>
      </div>
    </div>
  );
}

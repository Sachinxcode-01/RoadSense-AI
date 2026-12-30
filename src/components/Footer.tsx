import { PageId } from './Navbar';

interface FooterProps {
  onNavigate: (page: PageId) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="footer">
      <div
        className="container"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: '1.5rem',
          alignItems: 'center',
        }}
      >
        <div>
          <strong style={{ color: 'var(--text-primary)' }}>RoadSense-AI</strong>
          <p style={{ margin: '0.25rem 0 0' }}>
            Pre-trip road hazard awareness prototype. Do not use while driving.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="nav-link"
            onClick={() => onNavigate('safety')}
          >
            Safety &amp; Limitations
          </button>
          <button
            type="button"
            className="nav-link"
            onClick={() => onNavigate('about')}
          >
            Contact
          </button>
          <button
            type="button"
            className="nav-link"
            onClick={() => onNavigate('privacy')}
          >
            Privacy &amp; Terms
          </button>
        </div>
      </div>
    </footer>
  );
}

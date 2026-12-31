import { PageId } from './Navbar';

interface FooterProps {
  onNavigate: (page: PageId) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div>
          <strong style={{ color: 'var(--text-primary)', fontFamily: 'var(--font-display)' }}>
            RoadSense-AI
          </strong>
          <p style={{ margin: '0.2rem 0 0', fontSize: '0.84rem' }}>
            Pre-trip road hazard awareness prototype. Never interact while driving.
          </p>
        </div>
        <div className="footer-links">
          <button type="button" className="nav-link" onClick={() => onNavigate('safety')}>
            Safety &amp; Limits
          </button>
          <button type="button" className="nav-link" onClick={() => onNavigate('about')}>
            About &amp; Contact
          </button>
          <button type="button" className="nav-link" onClick={() => onNavigate('privacy')}>
            Legal &amp; Privacy
          </button>
        </div>
      </div>
    </footer>
  );
}

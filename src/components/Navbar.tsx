import { useEffect, useRef, useState } from 'react';
import { Menu, Moon, ShieldAlert, Sun, X } from 'lucide-react';

export type PageId = 'home' | 'map' | 'how-it-works' | 'safety' | 'about' | 'privacy';

interface NavbarProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const NAV_ITEMS: { id: PageId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'map', label: 'Hazard Map' },
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'safety', label: 'Safety' },
  { id: 'about', label: 'About' },
];

export function Navbar({ currentPage, onNavigate, theme, onToggleTheme }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const handleNav = (page: PageId) => {
    onNavigate(page);
    setMenuOpen(false);
  };

  const themeLabel =
    theme === 'light' ? 'Switch to night-drive dark mode' : 'Switch to daylight mode';

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <a
          href="#home"
          className="brand"
          onClick={(e) => {
            e.preventDefault();
            handleNav('home');
          }}
        >
          <span className="brand-mark" aria-hidden="true">
            <ShieldAlert size={19} strokeWidth={2.2} />
          </span>
          <span>RoadSense-AI</span>
        </a>

        <div className="mobile-controls">
          <button
            type="button"
            className="icon-btn"
            aria-label={themeLabel}
            onClick={onToggleTheme}
          >
            {theme === 'light' ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
          </button>
          <button
            ref={menuBtnRef}
            type="button"
            className="icon-btn"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
          </button>
        </div>

        <nav className={`nav-links ${menuOpen ? 'open' : ''}`} aria-label="Main navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-link ${currentPage === item.id ? 'active' : ''}`}
              onClick={() => handleNav(item.id)}
              aria-current={currentPage === item.id ? 'page' : undefined}
            >
              {item.label}
            </button>
          ))}
          <div className="nav-actions">
            <button
              type="button"
              className="icon-btn desktop-theme-btn"
              aria-label={themeLabel}
              title={themeLabel}
              onClick={onToggleTheme}
            >
              {theme === 'light' ? <Moon size={17} aria-hidden="true" /> : <Sun size={17} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => handleNav('map')}
            >
              Report Hazard
            </button>
          </div>
        </nav>
      </div>
    </header>
  );
}

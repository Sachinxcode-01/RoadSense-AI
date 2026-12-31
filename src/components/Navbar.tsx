import { useEffect, useRef, useState } from 'react';
import { Menu, ShieldAlert, X } from 'lucide-react';

export type PageId = 'home' | 'map' | 'how-it-works' | 'safety' | 'about' | 'privacy';

interface NavbarProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
}

const NAV_ITEMS: { id: PageId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'map', label: 'Hazard Map' },
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'safety', label: 'Safety & Limits' },
  { id: 'about', label: 'About & Contact' },
];

export function Navbar({ currentPage, onNavigate }: NavbarProps) {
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
          <ShieldAlert size={24} color="#0F4C81" aria-hidden="true" />
          <span>RoadSense-AI</span>
        </a>

        <button
          ref={menuBtnRef}
          type="button"
          className="mobile-menu-btn"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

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
          <button
            type="button"
            className="btn btn-primary"
            style={{ marginLeft: '0.5rem' }}
            onClick={() => handleNav('map')}
          >
            Report a Hazard
          </button>
        </nav>
      </div>
    </header>
  );
}

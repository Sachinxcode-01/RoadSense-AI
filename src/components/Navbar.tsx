import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
  const [scrolled, setScrolled] = useState(false);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const updateIndicator = useCallback(() => {
    const activeBtn = btnRefs.current[currentPage];
    const track = trackRef.current;
    if (!activeBtn || !track || window.innerWidth <= 860) {
      setIndicator((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }
    setIndicator({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      ready: true,
    });
  }, [currentPage]);

  useLayoutEffect(() => {
    updateIndicator();
  }, [updateIndicator]);

  useEffect(() => {
    const onResize = () => updateIndicator();
    const onScroll = () => setScrolled(window.scrollY > 14);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
    };
  }, [updateIndicator]);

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
    <header className={`rs-navbar ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="container rs-navbar-inner">
        <a
          href="#home"
          className="rs-brand"
          onClick={(e) => {
            e.preventDefault();
            handleNav('home');
          }}
        >
          <span className="rs-brand-mark" aria-hidden="true">
            <ShieldAlert size={18} strokeWidth={2.3} />
          </span>
          <span className="rs-brand-word">RoadSense-AI</span>
        </a>

        <div className="mobile-controls">
          <button
            type="button"
            className="rs-icon-btn"
            aria-label={themeLabel}
            onClick={onToggleTheme}
          >
            <span className="rs-theme-icon" key={theme}>
              {theme === 'light' ? <Moon size={17} aria-hidden="true" /> : <Sun size={17} aria-hidden="true" />}
            </span>
          </button>
          <button
            ref={menuBtnRef}
            type="button"
            className="rs-icon-btn"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
          </button>
        </div>

        <nav className={`rs-nav-shell ${menuOpen ? 'open' : ''}`} aria-label="Main navigation">
          <div className="rs-nav-track" ref={trackRef}>
            <span
              className={`rs-nav-indicator ${indicator.ready ? 'is-ready' : ''}`}
              aria-hidden="true"
              style={{
                width: `${indicator.width}px`,
                transform: `translateX(${indicator.left}px)`,
              }}
            />
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                ref={(el) => {
                  btnRefs.current[item.id] = el;
                }}
                type="button"
                className={`rs-nav-link ${currentPage === item.id ? 'active' : ''}`}
                onClick={() => handleNav(item.id)}
                aria-current={currentPage === item.id ? 'page' : undefined}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="rs-nav-actions">
            <button
              type="button"
              className="rs-icon-btn desktop-theme-btn"
              aria-label={themeLabel}
              title={themeLabel}
              onClick={onToggleTheme}
            >
              <span className="rs-theme-icon" key={theme}>
                {theme === 'light' ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
              </span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm rs-btn-sheen"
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

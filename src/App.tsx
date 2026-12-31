import { useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar, PageId } from './components/Navbar';
import { DEMO_HAZARDS, HazardReport } from './data/demoHazards';
import { AboutContactPage } from './pages/AboutContactPage';
import { HazardMapPage } from './pages/HazardMapPage';
import { HomePage } from './pages/HomePage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { SafetyPage } from './pages/SafetyPage';

const HAZARDS_STORAGE_KEY = 'roadsense.hazards.v1';
const CONFIRMED_STORAGE_KEY = 'roadsense.confirmedIds.v1';

const VALID_PAGES: readonly PageId[] = [
  'home',
  'map',
  'how-it-works',
  'safety',
  'about',
  'privacy',
];

const VALID_CATEGORIES = new Set(['Pothole', 'Flooding', 'Obstruction', 'Poor Lighting']);
const VALID_SEVERITIES = new Set(['Low', 'Moderate', 'High']);

function parsePageHash(hash: string): PageId | null {
  const raw = hash.replace(/^#/, '');
  if (!raw) return 'home';
  return VALID_PAGES.includes(raw as PageId) ? (raw as PageId) : null;
}

function loadHazards(): HazardReport[] {
  try {
    const raw = window.localStorage.getItem(HAZARDS_STORAGE_KEY);
    if (!raw) return DEMO_HAZARDS;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEMO_HAZARDS;
    const valid = parsed.filter((item): item is HazardReport => {
      if (typeof item !== 'object' || item === null) return false;
      const h = item as HazardReport;
      return (
        typeof h.id === 'string' &&
        typeof h.location === 'string' &&
        VALID_CATEGORIES.has(h.category) &&
        VALID_SEVERITIES.has(h.severity) &&
        typeof h.note === 'string' &&
        typeof h.reportedAt === 'string' &&
        typeof h.confirmations === 'number' &&
        Number.isFinite(h.confirmations) &&
        h.confirmations >= 0 &&
        typeof h.isDemo === 'boolean' &&
        typeof h.coords?.x === 'number' &&
        typeof h.coords?.y === 'number'
      );
    });
    return valid.length > 0 ? valid : DEMO_HAZARDS;
  } catch {
    return DEMO_HAZARDS;
  }
}

function loadConfirmedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(CONFIRMED_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

export function App() {
  const [currentPage, setCurrentPage] = useState<PageId>(
    () => parsePageHash(window.location.hash) ?? 'home'
  );
  const [hazards, setHazards] = useState<HazardReport[]>(loadHazards);
  const [confirmedIds, setConfirmedIds] = useState<string[]>(loadConfirmedIds);

  useEffect(() => {
    const onHashChange = () => {
      const next = parsePageHash(window.location.hash);
      // Ignore in-page anchor hashes such as #main-content from the skip link.
      if (next !== null) {
        setCurrentPage(next);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(HAZARDS_STORAGE_KEY, JSON.stringify(hazards));
    } catch {
      // Ignore storage quota or privacy-mode errors.
    }
  }, [hazards]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CONFIRMED_STORAGE_KEY,
        JSON.stringify(confirmedIds)
      );
    } catch {
      // Ignore storage quota or privacy-mode errors.
    }
  }, [confirmedIds]);

  const handleNavigate = (page: PageId) => {
    setCurrentPage(page);
    const nextHash = `#${page}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
  };

  const handleAddHazard = (newHazard: HazardReport) => {
    setHazards((prev) => [newHazard, ...prev]);
    setConfirmedIds((prev) =>
      prev.includes(newHazard.id) ? prev : [...prev, newHazard.id]
    );
  };

  const handleConfirmHazard = (id: string) => {
    const alreadyConfirmed = confirmedIds.includes(id);
    setConfirmedIds((prev) =>
      alreadyConfirmed ? prev.filter((item) => item !== id) : [...prev, id]
    );
    setHazards((prev) =>
      prev.map((h) =>
        h.id === id
          ? {
              ...h,
              confirmations: Math.max(
                0,
                h.confirmations + (alreadyConfirmed ? -1 : 1)
              ),
            }
          : h
      )
    );
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="demo-banner">
        <strong>Demo Mode:</strong> Sample road hazard data is displayed. Do not use
        while driving.
      </div>

      <Navbar currentPage={currentPage} onNavigate={handleNavigate} />

      <main id="main-content" style={{ flex: 1 }}>
        {currentPage === 'home' && <HomePage onNavigate={handleNavigate} />}
        {currentPage === 'map' && (
          <HazardMapPage
            hazards={hazards}
            confirmedIds={confirmedIds}
            onAddHazard={handleAddHazard}
            onConfirmHazard={handleConfirmHazard}
          />
        )}
        {currentPage === 'how-it-works' && (
          <HowItWorksPage onNavigate={handleNavigate} />
        )}
        {currentPage === 'safety' && <SafetyPage />}
        {currentPage === 'about' && <AboutContactPage />}
        {currentPage === 'privacy' && <PrivacyPage />}
      </main>

      <Footer onNavigate={handleNavigate} />
    </div>
  );
}

export default App;

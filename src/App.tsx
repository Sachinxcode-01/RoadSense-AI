import { useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar, PageId } from './components/Navbar';
import {
  DEMO_HAZARDS,
  HazardCategory,
  HazardReport,
  HazardSeverity,
  LatLng,
} from './data/demoHazards';
import {
  createHazard,
  deleteHazard,
  fetchHazards,
  isApiConfigured,
  setHazardConfirmation,
} from './lib/api';
import {
  CONFIRMED_STORAGE_KEY,
  HAZARDS_STORAGE_KEY,
  parseStoredConfirmedIds,
  parseStoredHazards,
  toggleConfirmation,
} from './lib/hazards';
import { AboutContactPage } from './pages/AboutContactPage';
import { HazardMapPage } from './pages/HazardMapPage';
import { HomePage } from './pages/HomePage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { SafetyPage } from './pages/SafetyPage';

const VALID_PAGES: readonly PageId[] = [
  'home',
  'map',
  'how-it-works',
  'safety',
  'about',
  'privacy',
];

function parsePageHash(hash: string): PageId | null {
  const raw = hash.replace(/^#/, '');
  if (!raw) return 'home';
  return VALID_PAGES.includes(raw as PageId) ? (raw as PageId) : null;
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function App() {
  const [currentPage, setCurrentPage] = useState<PageId>(
    () => parsePageHash(window.location.hash) ?? 'home'
  );
  const [hazards, setHazards] = useState<HazardReport[]>(() =>
    isApiConfigured
      ? []
      : parseStoredHazards(readStorage(HAZARDS_STORAGE_KEY), DEMO_HAZARDS)
  );
  const [confirmedIds, setConfirmedIds] = useState<string[]>(() =>
    parseStoredConfirmedIds(readStorage(CONFIRMED_STORAGE_KEY))
  );
  const [isLoading, setIsLoading] = useState(isApiConfigured);
  const [apiError, setApiError] = useState<string | null>(null);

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
    if (!isApiConfigured) return;
    let active = true;
    setIsLoading(true);
    fetchHazards()
      .then((data) => {
        if (!active) return;
        setHazards(data);
        setApiError(null);
      })
      .catch(() => {
        if (!active) return;
        setHazards(DEMO_HAZARDS);
        setApiError(
          'Could not reach the configured backend API. Showing demo data instead.'
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isApiConfigured) {
      writeStorage(HAZARDS_STORAGE_KEY, JSON.stringify(hazards));
    }
  }, [hazards]);

  useEffect(() => {
    writeStorage(CONFIRMED_STORAGE_KEY, JSON.stringify(confirmedIds));
  }, [confirmedIds]);

  const handleNavigate = (page: PageId) => {
    setCurrentPage(page);
    const nextHash = `#${page}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
  };

  const handleAddHazard = async (input: {
    location: string;
    category: HazardCategory;
    severity: HazardSeverity;
    note: string;
    coords: LatLng;
  }): Promise<HazardReport> => {
    if (isApiConfigured && !apiError) {
      const created = await createHazard(input);
      setHazards((prev) => [created, ...prev]);
      setConfirmedIds((prev) =>
        prev.includes(created.id) ? prev : [...prev, created.id]
      );
      return created;
    }

    const newHazard: HazardReport = {
      id: `session-${Date.now()}`,
      location: input.location,
      category: input.category,
      severity: input.severity,
      note: input.note,
      reportedAt: new Date().toISOString(),
      confirmations: 1,
      isDemo: false,
      coords: input.coords,
    };
    setHazards((prev) => [newHazard, ...prev]);
    setConfirmedIds((prev) =>
      prev.includes(newHazard.id) ? prev : [...prev, newHazard.id]
    );
    return newHazard;
  };

  const handleConfirmHazard = async (id: string): Promise<void> => {
    if (isApiConfigured && !apiError) {
      const alreadyConfirmed = confirmedIds.includes(id);
      const updated = await setHazardConfirmation(
        id,
        alreadyConfirmed ? 'unconfirm' : 'confirm'
      );
      setHazards((prev) => prev.map((h) => (h.id === id ? updated : h)));
      setConfirmedIds((prev) =>
        alreadyConfirmed ? prev.filter((item) => item !== id) : [...prev, id]
      );
      return;
    }

    const next = toggleConfirmation(hazards, confirmedIds, id);
    setHazards(next.hazards);
    setConfirmedIds(next.confirmedIds);
  };

  const handleDeleteHazard = async (id: string): Promise<void> => {
    if (isApiConfigured && !apiError) {
      await deleteHazard(id);
    }
    setHazards((prev) => prev.filter((h) => h.id !== id));
    setConfirmedIds((prev) => prev.filter((item) => item !== id));
  };

  const liveBackendActive = isApiConfigured && !apiError;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="demo-banner">
        {liveBackendActive ? (
          <>
            <strong>Connected Mode:</strong> Hazard reports sync with the configured
            backend API. Do not use while driving.
          </>
        ) : (
          <>
            <strong>Demo Mode:</strong> Sample road hazard data is displayed locally.
            Do not use while driving.
          </>
        )}
      </div>

      <Navbar currentPage={currentPage} onNavigate={handleNavigate} />

      <main id="main-content" style={{ flex: 1 }}>
        {currentPage === 'home' && <HomePage onNavigate={handleNavigate} />}
        {currentPage === 'map' && (
          <HazardMapPage
            hazards={hazards}
            confirmedIds={confirmedIds}
            isLoading={isLoading}
            apiMode={liveBackendActive}
            apiError={apiError}
            onAddHazard={handleAddHazard}
            onConfirmHazard={handleConfirmHazard}
            onDeleteHazard={handleDeleteHazard}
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

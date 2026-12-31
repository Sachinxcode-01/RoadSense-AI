import { useCallback, useEffect, useRef, useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar, PageId } from './components/Navbar';
import { ToastItem, ToastViewport } from './components/Toast';
import {
  HazardCategory,
  HazardReport,
  HazardSeverity,
  HazardStatus,
  LatLng,
  REAL_SEATTLE_HAZARDS,
} from './data/demoHazards';
import {
  CityKey,
  SyncHazardsResult,
  UpdateHazardPayload,
  createHazard,
  deleteHazard,
  fetchHazards,
  fetchHealth,
  fetchLiveCity311,
  isApiConfigured,
  setHazardConfirmation,
  syncHazards,
  updateHazard,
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
import { PrivacyPage, CONSENT_STORAGE_KEY, StorageConsent } from './pages/PrivacyPage';
import { SafetyPage } from './pages/SafetyPage';

const THEME_STORAGE_KEY = 'roadsense.theme';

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

function getInitialTheme(): 'light' | 'dark' {
  const stored = readStorage(THEME_STORAGE_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function getInitialConsent(): StorageConsent {
  const raw = readStorage(CONSENT_STORAGE_KEY);
  if (!raw) return { rememberTheme: true, saveLocalHazards: true };
  try {
    const parsed = JSON.parse(raw) as Partial<StorageConsent>;
    return {
      rememberTheme: typeof parsed.rememberTheme === 'boolean' ? parsed.rememberTheme : true,
      saveLocalHazards:
        typeof parsed.saveLocalHazards === 'boolean' ? parsed.saveLocalHazards : true,
    };
  } catch {
    return { rememberTheme: true, saveLocalHazards: true };
  }
}

export function App() {
  const [currentPage, setCurrentPage] = useState<PageId>(
    () => parsePageHash(window.location.hash) ?? 'home'
  );
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [consent, setConsent] = useState<StorageConsent>(getInitialConsent);
  const [selectedFromHome, setSelectedFromHome] = useState<string | null>(null);
  const [hazards, setHazards] = useState<HazardReport[]>(() =>
    isApiConfigured
      ? []
      : parseStoredHazards(readStorage(HAZARDS_STORAGE_KEY), REAL_SEATTLE_HAZARDS)
  );
  const [confirmedIds, setConfirmedIds] = useState<string[]>(() =>
    parseStoredConfirmedIds(readStorage(CONFIRMED_STORAGE_KEY))
  );
  const [isLoading, setIsLoading] = useState(isApiConfigured);
  const [apiError, setApiError] = useState<string | null>(null);
  const [apiVersion, setApiVersion] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(1);

  const notify = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-2), { id, type, text }]);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    if (consent.rememberTheme) {
      writeStorage(THEME_STORAGE_KEY, theme);
    } else {
      try {
        window.localStorage.removeItem(THEME_STORAGE_KEY);
      } catch {
        // Ignore storage errors.
      }
    }
  }, [theme, consent.rememberTheme]);

  useEffect(() => {
    const onHashChange = () => {
      const next = parsePageHash(window.location.hash);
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
        fetchHealth()
          .then((h) => {
            if (active && h.version) setApiVersion(h.version);
          })
          .catch(() => {
            // Version badge is optional.
          });
      })
      .catch(() => {
        if (!active) return;
        setHazards(REAL_SEATTLE_HAZARDS);
        setApiError(
          'Could not reach the configured backend API. Showing real Seattle Open Data (311) snapshot instead.'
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
      if (consent.saveLocalHazards) {
        writeStorage(HAZARDS_STORAGE_KEY, JSON.stringify(hazards));
      } else {
        try {
          window.localStorage.removeItem(HAZARDS_STORAGE_KEY);
        } catch {
          // Ignore storage errors.
        }
      }
    }
  }, [hazards, consent.saveLocalHazards]);

  useEffect(() => {
    if (consent.saveLocalHazards) {
      writeStorage(CONFIRMED_STORAGE_KEY, JSON.stringify(confirmedIds));
    } else {
      try {
        window.localStorage.removeItem(CONFIRMED_STORAGE_KEY);
      } catch {
        // Ignore storage errors.
      }
    }
  }, [confirmedIds, consent.saveLocalHazards]);

  const handleUpdateConsent = (next: StorageConsent) => {
    setConsent(next);
    writeStorage(CONSENT_STORAGE_KEY, JSON.stringify(next));
  };

  const handleClearLocalData = () => {
    try {
      window.localStorage.removeItem(HAZARDS_STORAGE_KEY);
      window.localStorage.removeItem(CONFIRMED_STORAGE_KEY);
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } catch {
      // Ignore storage errors.
    }
    setConfirmedIds([]);
    if (!isApiConfigured) {
      setHazards(REAL_SEATTLE_HAZARDS);
    }
  };

  const handleNavigate = (page: PageId) => {
    setCurrentPage(page);
    const nextHash = `#${page}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleInspectHazard = (id: string) => {
    setSelectedFromHome(id);
    handleNavigate('map');
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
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
      status: 'Active',
      source: 'user',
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

  const handleUpdateHazard = async (
    id: string,
    payload: UpdateHazardPayload
  ): Promise<void> => {
    if (isApiConfigured && !apiError) {
      const updated = await updateHazard(id, payload);
      setHazards((prev) => prev.map((h) => (h.id === id ? updated : h)));
      return;
    }
    setHazards((prev) =>
      prev.map((h) => (h.id === id ? { ...h, ...payload } : h))
    );
  };

  const handleToggleHazardStatus = async (
    id: string,
    nextStatus: HazardStatus
  ): Promise<void> => handleUpdateHazard(id, { status: nextStatus });

  const handleSyncLive = async (city: CityKey = 'seattle'): Promise<SyncHazardsResult> => {
    if (isApiConfigured && !apiError) {
      const result = await syncHazards(40, city);
      const refreshed = await fetchHazards();
      setHazards(refreshed);
      return result;
    }

    const liveItems = await fetchLiveCity311(city, 40);
    let inserted = 0;
    let updated = 0;
    setHazards((prev) => {
      const byId = new Map(prev.map((item) => [item.id, item]));
      for (const item of liveItems) {
        const existing = byId.get(item.id);
        if (existing) {
          byId.set(item.id, {
            ...item,
            confirmations: Math.max(existing.confirmations, item.confirmations),
          });
          updated += 1;
        } else {
          byId.set(item.id, item);
          inserted += 1;
        }
      }
      return Array.from(byId.values()).sort(
        (a, b) => Date.parse(b.reportedAt) - Date.parse(a.reportedAt)
      );
    });
    return {
      city,
      synced: liveItems.length,
      inserted,
      updated,
      source: `${city}-311`,
      fetchedAt: new Date().toISOString(),
    };
  };

  const liveBackendActive = isApiConfigured && !apiError;

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="mode-bar">
        <div className="container mode-bar-inner">
          <span
            className={`mode-dot ${liveBackendActive ? '' : 'demo'}`}
            aria-hidden="true"
          />
          {liveBackendActive ? (
            <span>
              <strong>Connected Mode:</strong> FastAPI + SQLite synced with Seattle Open Data
              (311). Do not use while driving.
            </span>
          ) : (
            <span>
              <strong>Standalone Mode:</strong> Real Seattle Open Data (311) snapshot stored
              locally in this browser. Do not use while driving.
            </span>
          )}
        </div>
      </div>

      <Navbar
        currentPage={currentPage}
        onNavigate={handleNavigate}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      <main id="main-content" className="app-main">
        <div className="rs-page-stage" key={currentPage}>
          {currentPage === 'home' && (
            <HomePage
              hazards={hazards}
              apiMode={liveBackendActive}
              apiVersion={apiVersion}
              isLoading={isLoading}
              onNavigate={handleNavigate}
              onInspectHazard={handleInspectHazard}
            />
          )}
          {currentPage === 'map' && (
            <HazardMapPage
              hazards={hazards}
              confirmedIds={confirmedIds}
              isLoading={isLoading}
              apiMode={liveBackendActive}
              apiError={apiError}
              initialSelectedId={selectedFromHome}
              onNotify={notify}
              onAddHazard={handleAddHazard}
              onConfirmHazard={handleConfirmHazard}
              onToggleStatus={handleToggleHazardStatus}
              onUpdateHazard={handleUpdateHazard}
              onDeleteHazard={handleDeleteHazard}
              onSyncLive={handleSyncLive}
            />
          )}
          {currentPage === 'how-it-works' && (
            <HowItWorksPage onNavigate={handleNavigate} />
          )}
          {currentPage === 'safety' && <SafetyPage />}
          {currentPage === 'about' && (
            <AboutContactPage apiMode={liveBackendActive} onNotify={notify} />
          )}
          {currentPage === 'privacy' && (
            <PrivacyPage
              hazards={hazards}
              apiMode={liveBackendActive}
              consent={consent}
              onUpdateConsent={handleUpdateConsent}
              onClearLocalData={handleClearLocalData}
              onNotify={notify}
            />
          )}
        </div>
      </main>

      <Footer onNavigate={handleNavigate} />
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;

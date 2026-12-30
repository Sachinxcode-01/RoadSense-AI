import { useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar, PageId } from './components/Navbar';
import { DEMO_HAZARDS, HazardReport } from './data/demoHazards';
import { AboutContactPage } from './pages/AboutContactPage';
import { HazardMapPage } from './pages/HazardMapPage';
import { HomePage } from './pages/HomePage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { SafetyPage } from './pages/SafetyPage';

export function App() {
  const [currentPage, setCurrentPage] = useState<PageId>('home');
  const [hazards, setHazards] = useState<HazardReport[]>(DEMO_HAZARDS);

  const handleAddHazard = (newHazard: HazardReport) => {
    setHazards((prev) => [newHazard, ...prev]);
  };

  const handleConfirmHazard = (id: string) => {
    setHazards((prev) =>
      prev.map((h) =>
        h.id === id ? { ...h, confirmations: h.confirmations + 1 } : h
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

      <Navbar currentPage={currentPage} onNavigate={setCurrentPage} />

      <main id="main-content" style={{ flex: 1 }}>
        {currentPage === 'home' && <HomePage onNavigate={setCurrentPage} />}
        {currentPage === 'map' && (
          <HazardMapPage
            hazards={hazards}
            onAddHazard={handleAddHazard}
            onConfirmHazard={handleConfirmHazard}
          />
        )}
        {currentPage === 'how-it-works' && (
          <HowItWorksPage onNavigate={setCurrentPage} />
        )}
        {currentPage === 'safety' && <SafetyPage />}
        {currentPage === 'about' && <AboutContactPage />}
        {currentPage === 'privacy' && <PrivacyPage />}
      </main>

      <Footer onNavigate={setCurrentPage} />
    </div>
  );
}

export default App;

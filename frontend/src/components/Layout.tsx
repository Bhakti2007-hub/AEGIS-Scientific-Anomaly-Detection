import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { AegisLogo } from './AegisLogo';
import { ProvenanceBadge } from './ProvenanceBadge';
import { ToastContainer } from './ToastContainer';
import { useAegis } from '../context/AegisContext';

const NAV_ITEMS = [
  { to: '/workspace', label: 'Workspace' },
  { to: '/results', label: 'Results' },
  { to: '/explorer', label: 'Explorer' },
  { to: '/models', label: 'Model Lab' },
  { to: '/documentation', label: 'Documentation' },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { apiOnline, dataset, analysis } = useAegis();
  const location = useLocation();
  const isLanding = location.pathname === '/';

  const activeIsDemo = analysis?.is_demo ?? dataset?.is_demo ?? false;
  const hasContext = Boolean(analysis || dataset);

  return (
    <div className="min-h-screen flex flex-col bg-aegis-bg text-aegis-ivory">
      {/* Top navigation */}
      <header className="sticky top-0 z-40 border-b border-aegis-border/75 bg-aegis-bg/95 backdrop-blur-sm">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" onClick={() => setMobileOpen(false)} className="shrink-0 focus-visible:outline-none">
            <AegisLogo />
          </Link>

          {/* Desktop nav */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.11em] transition-colors border ${
                    isActive
                      ? 'text-aegis-ivory border-aegis-copper/80 bg-aegis-surface'
                      : 'text-aegis-muted border-transparent hover:text-aegis-ivory hover:bg-aegis-surface/50'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right status cluster */}
          <div className="hidden lg:flex items-center gap-3 shrink-0">
            {hasContext && !isLanding && <ProvenanceBadge isDemo={activeIsDemo} />}
            <div
              className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-aegis-muted border border-aegis-borderSoft px-2.5 py-1 bg-aegis-bg2"
              title="FastAPI backend connection status"
            >
              <span
                className={`w-1.5 h-1.5 inline-block ${
                  apiOnline === true
                    ? 'bg-aegis-citron'
                    : apiOnline === false
                      ? 'bg-aegis-copper'
                      : 'bg-aegis-muted animate-pulse'
                }`}
              />
              {apiOnline === true ? 'API Ready' : apiOnline === false ? 'API Offline' : 'Connecting'}
            </div>
          </div>

          {/* Mobile menu button */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center p-2 border border-aegis-border text-aegis-ivory hover:bg-aegis-surface transition-colors"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile navigation drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-aegis-border bg-aegis-bg2 px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `block px-3 py-2.5 font-mono text-xs uppercase tracking-[0.11em] border ${
                    isActive
                      ? 'text-aegis-ivory border-aegis-copper bg-aegis-surface'
                      : 'text-aegis-muted border-transparent hover:text-aegis-ivory hover:bg-aegis-surface/50'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="pt-2 mt-2 border-t border-aegis-borderSoft flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-aegis-muted flex items-center gap-1.5">
                <span className={`w-1.5 h-1.5 inline-block ${apiOnline ? 'bg-aegis-citron' : 'bg-aegis-copper'}`} />
                {apiOnline ? 'API Ready' : 'API Offline'}
              </span>
              {hasContext && <ProvenanceBadge isDemo={activeIsDemo} />}
            </div>
          </div>
        )}
      </header>

      {/* Main content */}
      <main className="flex-1 w-full">
        {apiOnline === false && !isLanding && (
          <div className="border-b border-aegis-copper/60 bg-aegis-copper/10 px-4 py-2.5 text-center">
            <p className="font-mono text-[11px] text-aegis-sand">
              Backend API is currently unreachable at <code className="text-aegis-ivory">http://127.0.0.1:8001</code>.
              Start FastAPI in PowerShell (<code className="text-aegis-ivory">python app.py</code> inside{' '}
              <code className="text-aegis-ivory">backend/</code>) and refresh.
            </p>
          </div>
        )}
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-aegis-border/70 bg-aegis-bg2 mt-auto">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
          <div>
            <AegisLogo compact={false} />
            <p className="text-xs text-aegis-muted mt-3 max-w-xs leading-relaxed">
              Scientific data anomaly intelligence built with FastAPI, scikit-learn, SciPy, React, and Recharts.
              Designed for transparent, reproducible exploratory analysis.
            </p>
          </div>
          <div className="flex flex-col gap-2 font-mono text-[11px] uppercase tracking-[0.1em]">
            <span className="text-aegis-sand mb-1">Navigation</span>
            <Link to="/workspace" className="text-aegis-muted hover:text-aegis-ivory transition-colors w-fit">
              Workspace
            </Link>
            <Link to="/results" className="text-aegis-muted hover:text-aegis-ivory transition-colors w-fit">
              Analysis Results
            </Link>
            <Link to="/explorer" className="text-aegis-muted hover:text-aegis-ivory transition-colors w-fit">
              Anomaly Explorer
            </Link>
            <Link to="/models" className="text-aegis-muted hover:text-aegis-ivory transition-colors w-fit">
              Model Lab
            </Link>
          </div>
          <div className="flex flex-col gap-2 font-mono text-[11px] uppercase tracking-[0.1em]">
            <span className="text-aegis-sand mb-1">Project & Reference</span>
            <Link to="/documentation" className="text-aegis-muted hover:text-aegis-ivory transition-colors w-fit">
              Methodology & Docs
            </Link>
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              className="text-aegis-muted hover:text-aegis-ivory transition-colors w-fit"
            >
              GitHub Repository ↗
            </a>
            <span className="text-aegis-muted/70 text-[10px] mt-2 normal-case tracking-normal">
              Demo telemetry is explicitly synthetic. Unsupervised models report statistical deviations, not causal explanations.
            </span>
          </div>
        </div>
      </footer>

      <ToastContainer />
    </div>
  );
};

import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react';
import { NavSection } from './types';
import { checkSupabaseHealth } from './lib/db';
import { Cloud, CloudOff, AlertTriangle, Sparkles, X, MessageSquare, Github, Linkedin, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';

// Layout components
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";

// Section components (Hero eager for fast initial paint; secondary sections lazy-loaded)
import Hero from './components/sections/Hero';
const About = lazy(() => import('./components/sections/About'));
const Projects = lazy(() => import('./components/sections/Projects'));
const Experience = lazy(() => import('./components/sections/Experience'));
const Resume = lazy(() => import('./components/sections/Resume'));
const Certificates = lazy(() => import('./components/sections/Certificates'));
const Contact = lazy(() => import('./components/sections/Contact'));

// AI components
const PortfolioChat = lazy(() => import('./components/ai/PortfolioChat'));

// Modal components
const OwnerLoginModal = lazy(() => import('./components/modals/OwnerLoginModal'));
const OwnerAnalyticsModal = lazy(() => import('./components/modals/OwnerAnalyticsModal'));

// Hooks
import { useVisitorTracker } from './hooks/useVisitorTracker';

const VALID_SECTIONS: NavSection[] = ['home', 'about', 'projects', 'experience', 'resume', 'certificates', 'contact'];

function getSectionFromHash(): NavSection {
  if (typeof window === 'undefined') return 'home';
  const raw = window.location.hash.replace(/^#/, '') as NavSection;
  return VALID_SECTIONS.includes(raw) ? raw : 'home';
}

export default function App() {
  useVisitorTracker();
  const [activeSection, setActiveSection] = useState<NavSection>(getSectionFromHash);
  const mainRef = useRef<HTMLElement | null>(null);
  const isProgrammaticScrollRef = useRef<boolean>(false);
  const programmaticTimerRef = useRef<number | null>(null);
  const scrollRetryTimerRef = useRef<number | null>(null);
  const ratiosRef = useRef<Map<NavSection, number>>(new Map());

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('alex_portfolio_dark_mode');
    if (saved) {
      return saved === 'true';
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const [isOwner, setIsOwner] = useState<boolean>(() => {
    return localStorage.getItem('is_owner') === 'true';
  });
  
  // States for Modals and AI Assistant Visibility
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [isLinkedinModalOpen, setIsLinkedinModalOpen] = useState(false);
  const [isGithubModalOpen, setIsGithubModalOpen] = useState(false);
  const [infoToast, setInfoToast] = useState<string | null>(null);

  // Supabase sync health state
  const [dbHealth, setDbHealth] = useState<{
    connected: boolean;
    tables: { projects: boolean; certificates: boolean; portfolio_settings: boolean };
    storage: boolean;
    error?: string;
  } | null>(null);
  const [showDbBanner, setShowDbBanner] = useState(true);

  useEffect(() => {
    if (infoToast) {
      const timer = setTimeout(() => {
        setInfoToast(null);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [infoToast]);

  // Run Supabase health check on mount
  useEffect(() => {
    checkSupabaseHealth().then(health => {
      setDbHealth(health);
      if (!health.connected || !health.tables.projects || !health.tables.portfolio_settings) {
        console.warn('[Portfolio] Supabase health check failed:', health);
      } else {
        console.log('%c✅ Supabase connected — all tables OK', 'color: green; font-weight: bold');
      }
    });
  }, []);

  useEffect(() => {
    const isOwnerSession = localStorage.getItem('is_owner') === 'true';
    const alreadyVisited = sessionStorage.getItem('has_viewed_portfolio') === 'true';

    if (!isOwnerSession && !alreadyVisited) {
      sessionStorage.setItem('has_viewed_portfolio', 'true');
      const currentViews = parseInt(localStorage.getItem('portfolio_backup_total_views') || '0', 10);
      localStorage.setItem('portfolio_backup_total_views', String(currentViews + 1));
    }
  }, []);

  useEffect(() => {
    let lastSection = activeSection;
    let entryTime = Date.now();

    const recordDwellTime = () => {
      const duration = Math.round((Date.now() - entryTime) / 1000);
      if (duration > 0) {
        const saved = localStorage.getItem('portfolio_dwell_times');
        const dwellTimes = saved ? JSON.parse(saved) : {};
        dwellTimes[lastSection] = (dwellTimes[lastSection] || 0) + duration;
        localStorage.setItem('portfolio_dwell_times', JSON.stringify(dwellTimes));
      }
    };

    entryTime = Date.now();
    lastSection = activeSection;

    return () => {
      recordDwellTime();
    };
  }, [activeSection]);

  useEffect(() => {
    const root = window.document.documentElement;
    if (isDarkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('alex_portfolio_dark_mode', String(isDarkMode));
  }, [isDarkMode]);

  const scrollToSectionElement = useCallback((sectionId: NavSection, instant: boolean = false) => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = instant || prefersReduced ? 'auto' : 'smooth';

    if (programmaticTimerRef.current !== null) {
      window.clearTimeout(programmaticTimerRef.current);
    }
    isProgrammaticScrollRef.current = true;
    programmaticTimerRef.current = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
      programmaticTimerRef.current = null;
    }, behavior === 'smooth' ? 950 : 600);

    if (scrollRetryTimerRef.current !== null) {
      window.clearTimeout(scrollRetryTimerRef.current);
      scrollRetryTimerRef.current = null;
    }

    const sectionIndex = VALID_SECTIONS.indexOf(sectionId);
    const requiredIds = VALID_SECTIONS.slice(0, Math.max(1, sectionIndex + 1));

    let attempts = 0;
    const tryScroll = () => {
      if (typeof document === 'undefined' || typeof window === 'undefined') return;
      const allReady = requiredIds.every((id) => Boolean(document.querySelector(`section#${id}`)));
      const target = document.querySelector(`section#${sectionId}`) || document.getElementById(sectionId);
      if (target) {
        if (allReady || !instant || attempts >= 25) {
          target.scrollIntoView({ behavior, block: 'start' });
          if (allReady || attempts >= 25) {
            scrollRetryTimerRef.current = null;
            return;
          }
        }
      }
      if (attempts < 40) {
        attempts += 1;
        scrollRetryTimerRef.current = window.setTimeout(tryScroll, 50);
      } else {
        scrollRetryTimerRef.current = null;
      }
    };
    tryScroll();
  }, []);

  const handleSectionClick = useCallback((sectionId: NavSection) => {
    setActiveSection(sectionId);
    const targetHash = `#${sectionId}`;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
    scrollToSectionElement(sectionId, false);
  }, [scrollToSectionElement]);

  // Support initial deep-link hashes (#projects, #contact, etc.) and browser Back/Forward
  useEffect(() => {
    const initial = getSectionFromHash();
    if (initial !== 'home' || window.location.hash === '#home') {
      scrollToSectionElement(initial, true);
    }

    const handleHashChange = () => {
      const next = getSectionFromHash();
      setActiveSection(next);
      scrollToSectionElement(next, false);
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      if (programmaticTimerRef.current !== null) {
        window.clearTimeout(programmaticTimerRef.current);
      }
      if (scrollRetryTimerRef.current !== null) {
        window.clearTimeout(scrollRetryTimerRef.current);
      }
    };
  }, [scrollToSectionElement]);

  // Automatic active navigation tracking via IntersectionObserver
  useEffect(() => {
    const rootEl = mainRef.current;
    if (!rootEl || typeof IntersectionObserver === 'undefined') return;

    const updateActiveFromVisibility = () => {
      if (isProgrammaticScrollRef.current) return;

      let nextSection: NavSection | null = null;

      if (window.scrollY < 40) {
        nextSection = 'home';
      } else if (
        document.documentElement.scrollHeight > window.innerHeight + 40 &&
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24
      ) {
        nextSection = 'contact';
      } else {
        const vh = window.innerHeight;
        let bestVisiblePx = 0;
        for (const sec of VALID_SECTIONS) {
          const el = document.getElementById(sec);
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          const visiblePx = Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 80));
          if (visiblePx > bestVisiblePx) {
            bestVisiblePx = visiblePx;
            nextSection = sec;
          }
        }
      }

      if (!nextSection) return;

      setActiveSection((prev) => (prev === nextSection ? prev : nextSection));

      const desiredHash = `#${nextSection}`;
      if (
        window.location.hash !== desiredHash &&
        !(nextSection === 'home' && !window.location.hash)
      ) {
        window.history.replaceState(null, '', desiredHash);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.id as NavSection;
          if (VALID_SECTIONS.includes(id)) {
            ratiosRef.current.set(id, entry.isIntersecting ? entry.intersectionRatio : 0);
          }
        }
        updateActiveFromVisibility();
      },
      {
        rootMargin: '-88px 0px -35% 0px',
        threshold: [0, 0.1, 0.25, 0.5, 0.75],
      }
    );

    const observeSections = () => {
      observer.disconnect();
      for (const sec of VALID_SECTIONS) {
        const el = document.getElementById(sec);
        if (el) observer.observe(el);
      }
    };

    observeSections();

    const mutationObserver = new MutationObserver(() => {
      observeSections();
    });
    mutationObserver.observe(rootEl, { childList: true, subtree: true });

    const unlockProgrammatic = () => {
      if (isProgrammaticScrollRef.current) {
        isProgrammaticScrollRef.current = false;
      }
    };

    window.addEventListener('scroll', updateActiveFromVisibility, { passive: true });
    window.addEventListener('wheel', unlockProgrammatic, { passive: true });
    window.addEventListener('touchstart', unlockProgrammatic, { passive: true });

    return () => {
      observer.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('scroll', updateActiveFromVisibility);
      window.removeEventListener('wheel', unlockProgrammatic);
      window.removeEventListener('touchstart', unlockProgrammatic);
    };
  }, []);

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => !prev);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isGithubModalOpen) setIsGithubModalOpen(false);
      else if (isLinkedinModalOpen) setIsLinkedinModalOpen(false);
      else if (isChatOpen) setIsChatOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isChatOpen, isGithubModalOpen, isLinkedinModalOpen]);

  // Determine DB issues
  const tablesOk = dbHealth?.tables.projects && dbHealth?.tables.certificates && dbHealth?.tables.portfolio_settings;
  const dbOk = dbHealth?.connected && tablesOk;

  return (
    <MotionConfig reducedMotion="user">
    <div className="relative min-h-screen bg-background text-on-surface flex flex-col font-sans antialiased overflow-x-hidden selection:bg-primary/20 selection:text-primary">
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-[10%] left-[-5%] w-96 h-96 rounded-full bg-primary/3 blur-[120px] dark:bg-primary/5" />
        <div className="absolute bottom-[10%] right-[-5%] w-[450px] h-[450px] rounded-full bg-secondary/3 blur-[150px] dark:bg-secondary/4" />
      </div>

      {/* Supabase DB Warning Banner — only shown to owner when DB/tables issue */}
      {isOwner && dbHealth && !dbOk && showDbBanner && (
        <div className="fixed top-0 left-0 right-0 z-[200] bg-amber-500 text-black px-4 py-2 flex items-center justify-between text-xs font-bold shadow-lg">
          <div className="flex items-center gap-2">
            <AlertTriangle size={14} className="shrink-0" />
            <span>
              ⚠️ Supabase Cloud Sync Warning: {dbHealth.error || 'Tables missing.'}
              {dbHealth.error?.includes('relation') || dbHealth.error?.includes('does not exist') ? (
                <> Run <code className="bg-black/15 px-1 rounded font-mono">supabase_setup.sql</code> in your Supabase Dashboard → SQL Editor.</>
              ) : null}
            </span>
          </div>
          <button onClick={() => setShowDbBanner(false)} className="ml-3 p-0.5 rounded hover:bg-black/10 cursor-pointer shrink-0">✕</button>
        </div>
      )}

      {/* Cloud sync status badge — always visible to owner */}
      {isOwner && dbHealth && (
        <div className={`fixed bottom-20 left-4 z-[130] flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold shadow-lg border ${
          dbOk
            ? 'bg-green-500/10 border-green-500/30 text-green-600 dark:text-green-400'
            : 'bg-red-500/10 border-red-500/30 text-red-500'
        }`}>
          {dbOk ? <Cloud size={12} /> : <CloudOff size={12} />}
          {dbOk ? 'Cloud Synced' : 'Local Only'}
        </div>
      )}

      <AnimatePresence>
        {infoToast && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -50, scale: 0.9, x: '-50%' }}
            animate={{ opacity: 1, y: 0, scale: 1, x: '-50%' }}
            exit={{ opacity: 0, y: -20, scale: 0.95, x: '-50%' }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[110] bg-black/90 dark:bg-black/95 text-white px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2.5 text-xs font-semibold border border-white/10"
          >
            <Sparkles size={14} className="text-primary animate-pulse" />
            <span>{infoToast}</span>
            <button
              onClick={() => setInfoToast(null)}
              aria-label="Dismiss notification"
              className="p-1 rounded-full hover:bg-white/10 text-white/75 hover:text-white transition-colors cursor-pointer"
            >
              <X size={12} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <Navbar
        activeSection={activeSection}
        onSectionClick={handleSectionClick}
        isDarkMode={isDarkMode}
        onToggleDarkMode={toggleDarkMode}
        isOwner={isOwner}
        onOpenLogin={() => setIsLoginModalOpen(true)}
        onLogout={() => {
          setIsOwner(false);
          setIsAnalyticsOpen(false);
          localStorage.removeItem('is_owner');
          setInfoToast('Logged out of Owner Mode.');
        }}
        onOpenAnalytics={() => setIsAnalyticsOpen(true)}
        onOpenChat={() => setIsChatOpen(true)}
      />

      <main ref={mainRef} className="flex-grow z-10 pt-20">
        <Hero onNavigate={handleSectionClick} isOwner={isOwner} />
        <Suspense fallback={<div id="about" className="min-h-[320px] scroll-mt-20" aria-busy="true" />}>
          <About isOwner={isOwner} />
        </Suspense>
        <Suspense fallback={<div id="projects" className="min-h-[320px] scroll-mt-20" aria-busy="true" />}>
          <Projects isOwner={isOwner} />
        </Suspense>
        <Suspense fallback={<div id="experience" className="min-h-[320px] scroll-mt-20" aria-busy="true" />}>
          <Experience isOwner={isOwner} />
        </Suspense>
        <Suspense fallback={<div id="resume" className="min-h-[320px] scroll-mt-20" aria-busy="true" />}>
          <Resume isOwner={isOwner} />
        </Suspense>
        <Suspense fallback={<div id="certificates" className="min-h-[320px] scroll-mt-20" aria-busy="true" />}>
          <Certificates isOwner={isOwner} />
        </Suspense>
        <Suspense fallback={<div id="contact" className="min-h-[320px] scroll-mt-20" aria-busy="true" />}>
          <Contact isOwner={isOwner} />
        </Suspense>
      </main>

      {/* Floating AI Toggle Button */}
      <AnimatePresence>
        {!isChatOpen && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            onClick={() => setIsChatOpen(true)}
            className="fixed bottom-6 right-6 z-[140] flex items-center gap-2 bg-primary text-on-primary hover:opacity-95 shadow-xl px-4 py-3 rounded-full transition-transform transform hover:scale-105 active:scale-95 cursor-pointer border border-outline/10"
          >
            <MessageSquare size={18} />
            <span className="text-xs font-bold tracking-wide">Ask My AI</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Floating AI Assistant Panel Overlays */}
      <AnimatePresence>
        {isChatOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsChatOpen(false)}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[150] cursor-pointer"
            />
            <motion.div 
              role="dialog"
              aria-modal="true"
              aria-label="Portfolio AI Assistant"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed right-0 top-0 bottom-0 w-full sm:w-[460px] bg-background border-l border-outline/20 shadow-2xl z-[160] flex flex-col p-4 pt-6"
            >
              <div className="flex items-center justify-between mb-4 px-2">
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className="text-primary animate-pulse" />
                  <span className="font-headline font-bold text-sm">Portfolio Assistant</span>
                </div>
                <button 
                  onClick={() => setIsChatOpen(false)}
                  aria-label="Close AI Assistant"
                  className="p-1.5 rounded-xl hover:bg-surface-container-high transition-colors text-on-surface-variant cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="flex-grow h-full overflow-hidden">
                <Suspense
                  fallback={
                    <div className="h-full flex items-center justify-center text-xs text-on-surface-variant">
                      Starting AI Assistant…
                    </div>
                  }
                >
                  <PortfolioChat />
                </Suspense>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* GitHub ID Modal */}
      <AnimatePresence>
        {isGithubModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsGithubModalOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[170] cursor-pointer"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="GitHub Profile"
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[180] w-[90%] max-w-sm bg-surface-container-low border border-outline-variant/20 p-6 rounded-2xl shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-outline-variant/10 pb-3">
                <div className="flex items-center gap-2">
                  <Github size={20} className="text-primary" />
                  <h3 className="font-headline font-bold text-base text-on-surface">
                    GitHub Profile
                  </h3>
                </div>
                <button
                  onClick={() => setIsGithubModalOpen(false)}
                  aria-label="Close GitHub Profile modal"
                  className="p-1 rounded-lg hover:bg-surface-container-high text-on-surface-variant cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="bg-surface-container-lowest p-3 rounded-xl border border-outline-variant/15 text-center space-y-1">
                <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">
                  Username / Handle
                </span>
                <p className="font-mono text-sm font-bold text-primary select-all">
                  Narendra-104
                </p>
              </div>

              <div className="flex gap-2 pt-2">
                <a
                  href="https://github.com/Narendra-104"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 bg-primary text-white font-headline text-xs font-bold py-2.5 rounded-xl flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity"
                >
                  Visit Profile <ExternalLink size={12} />
                </a>

                <button
                  onClick={() => {
                    navigator.clipboard.writeText("Narendra-104");
                    alert("GitHub handle copied to clipboard!");
                  }}
                  className="px-3 py-2.5 text-xs font-headline font-bold bg-surface-container-high text-on-surface rounded-xl hover:bg-surface-container-highest transition-colors cursor-pointer"
                >
                  Copy Handle
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* LinkedIn ID Modal */}
      <AnimatePresence>
        {isLinkedinModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsLinkedinModalOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[170] cursor-pointer"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="LinkedIn Profile"
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[180] w-[90%] max-w-sm bg-surface-container-low border border-outline-variant/20 p-6 rounded-2xl shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-outline-variant/10 pb-3">
                <div className="flex items-center gap-2">
                  <Linkedin size={20} className="text-primary" />
                  <h3 className="font-headline font-bold text-base text-on-surface">LinkedIn Profile</h3>
                </div>
                <button
                  onClick={() => setIsLinkedinModalOpen(false)}
                  aria-label="Close LinkedIn Profile modal"
                  className="p-1 rounded-lg hover:bg-surface-container-high text-on-surface-variant cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="bg-surface-container-lowest p-3 rounded-xl border border-outline-variant/15 text-center space-y-1">
                <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Public Profile ID</span>
                <p className="font-mono text-sm font-bold text-primary select-all">narendra-gond-83a050329</p>
              </div>

              <div className="flex gap-2 pt-2">
                <a
                  href="https://linkedin.com/in/narendra-gond-83a050329"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 bg-primary text-white font-headline text-xs font-bold py-2.5 rounded-xl flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity"
                >
                  Visit Profile <ExternalLink size={12} />
                </a>

                <button
                  onClick={() => {
                    navigator.clipboard.writeText("narendra-gond-83a050329");
                    alert("LinkedIn ID copied to clipboard!");
                  }}
                  className="px-3 py-2.5 text-xs font-headline font-bold bg-surface-container-high text-on-surface rounded-xl hover:bg-surface-container-highest transition-colors cursor-pointer"
                >
                  Copy Handle
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <Footer
        onNavigate={handleSectionClick}
        isOwner={isOwner}
        onOpenLogin={() => setIsLoginModalOpen(true)}
        onShowGithubId={() => setIsGithubModalOpen(true)}
        onShowLinkedinId={() => setIsLinkedinModalOpen(true)}
      />

      {isLoginModalOpen && (
        <Suspense fallback={null}>
          <OwnerLoginModal 
            isOpen={isLoginModalOpen} 
            onClose={() => setIsLoginModalOpen(false)} 
            onLoginSuccess={() => { setIsOwner(true); setInfoToast('Welcome back, Owner!'); }} 
          />
        </Suspense>
      )}
      
      {isAnalyticsOpen && (
        <Suspense fallback={null}>
          <OwnerAnalyticsModal 
            isOpen={isAnalyticsOpen} 
            onClose={() => setIsAnalyticsOpen(false)} 
          />
        </Suspense>
      )}
    </div>
    </MotionConfig>
  );
}

import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  Download,
  Printer,
  Eye,
  X,
  Edit3,
  RefreshCw,
  FileText,
  Sparkles,
  AlertCircle,
  Clock,
} from 'lucide-react';
import {
  type ResumeData,
  type ResumeFormat,
  RESUME_PDF_FILENAMES,
  getCachedResumeData,
  fetchFreshResumeData,
} from '../../resume/resumeData';
import { AtsResumePreview } from '../../resume/AtsResumePreview';
import { ProfessionalResumePreview } from '../../resume/ProfessionalResumePreview';

const EditResumeModal = lazy(() => import('../modals/EditResumeModal'));

interface ResumeProps {
  isOwner?: boolean;
}

const SYNC_EVENTS = [
  'portfolio_profile_updated',
  'portfolio_experiences_updated',
  'portfolio_about_updated',
  'portfolio_skills_updated',
  'portfolio_projects_updated',
  'portfolio_certificates_updated',
  'portfolio_achievements_updated',
] as const;

const TRACKED_STORAGE_KEYS = [
  'portfolio_custom_profile',
  'portfolio_custom_about',
  'portfolio_custom_skills',
  'portfolio_custom_experience',
  'portfolio_custom_projects',
  'portfolio_custom_certificates',
  'portfolio_custom_achievements',
  'portfolio_location_name',
  'portfolio_linkedin_url',
  'portfolio_linkedin_handle',
  'portfolio_github_url',
  'portfolio_github_handle',
] as const;

function readStorageFingerprint(): string {
  if (typeof window === 'undefined' || !window.localStorage) return '';
  return TRACKED_STORAGE_KEYS.map((key) => `${key}:${localStorage.getItem(key) ?? ''}`).join('|');
}

function formatLastUpdated(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return Boolean(window.matchMedia('(prefers-reduced-motion: reduce)')?.matches);
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!mql) return;

    const update = (e?: MediaQueryListEvent) => {
      setReduced(Boolean(e ? e.matches : mql.matches));
    };

    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', update);
      return () => mql.removeEventListener('change', update);
    }
    if (typeof mql.addListener === 'function') {
      mql.addListener(update);
      return () => mql.removeListener(update);
    }
  }, []);

  return reduced;
}

export default function Resume({ isOwner = false }: ResumeProps) {
  const [resumeData, setResumeData] = useState<ResumeData>(() => getCachedResumeData());
  const [activeFormat, setActiveFormat] = useState<ResumeFormat>('professional');
  const [isFullPreview, setIsFullPreview] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState<ResumeFormat | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPrinting, setIsPrinting] = useState(false);

  const shouldReduceMotion = usePrefersReducedMotion();
  const storageFingerprintRef = useRef<string>(readStorageFingerprint());
  const modalPanelRef = useRef<HTMLDivElement | null>(null);
  const modalTriggerRef = useRef<HTMLElement | null>(null);

  const refreshFromSources = useCallback(async (showFeedback = false) => {
    setIsLoadingData(true);
    setErrorMessage(null);
    if (showFeedback) {
      setStatusMessage('Synchronizing latest portfolio data...');
    }

    try {
      const fresh = await fetchFreshResumeData();
      setResumeData(fresh);
      storageFingerprintRef.current = readStorageFingerprint();
      if (showFeedback) {
        setStatusMessage('Resume synchronized with latest saved portfolio data.');
      }
      return fresh;
    } catch (err) {
      const fallback = getCachedResumeData();
      setResumeData(fallback);
      setErrorMessage(
        err instanceof Error
          ? `Could not reach live database (${err.message}). Showing latest local portfolio data.`
          : 'Could not reach live database. Showing latest local portfolio data.',
      );
      return fallback;
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  // Initial fresh sync from Supabase + localStorage on mount
  useEffect(() => {
    void refreshFromSources(false);
  }, [refreshFromSources]);

  // Listen to custom portfolio events, storage updates, and lightweight local snapshot changes
  useEffect(() => {
    const syncFromLocalCache = () => {
      const nextFingerprint = readStorageFingerprint();
      if (nextFingerprint !== storageFingerprintRef.current) {
        storageFingerprintRef.current = nextFingerprint;
        setResumeData(getCachedResumeData());
      }
    };

    const handleCustomSyncEvent = () => {
      storageFingerprintRef.current = readStorageFingerprint();
      setResumeData(getCachedResumeData());
    };

    const handleWindowFocus = () => {
      syncFromLocalCache();
    };

    SYNC_EVENTS.forEach((eventName) => {
      window.addEventListener(eventName, handleCustomSyncEvent);
    });
    window.addEventListener('storage', handleCustomSyncEvent);
    window.addEventListener('focus', handleWindowFocus);

    const interval = window.setInterval(syncFromLocalCache, 1500);

    return () => {
      SYNC_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, handleCustomSyncEvent);
      });
      window.removeEventListener('storage', handleCustomSyncEvent);
      window.removeEventListener('focus', handleWindowFocus);
      window.clearInterval(interval);
    };
  }, []);

  const closePreviewModal = useCallback(() => {
    setIsFullPreview(false);
    const triggerToRestore = modalTriggerRef.current;
    window.requestAnimationFrame(() => {
      if (triggerToRestore && document.contains(triggerToRestore)) {
        triggerToRestore.focus();
      }
    });
  }, []);

  // Move focus into preview modal, trap Tab/Shift+Tab, and handle Escape
  useEffect(() => {
    if (!isFullPreview) return;

    const getFocusableElements = (): HTMLElement[] => {
      const root = modalPanelRef.current;
      if (!root) return [];
      const selector =
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
      return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
        (el) => !el.hasAttribute('aria-hidden') && !el.hasAttribute('hidden'),
      );
    };

    const rafId = window.requestAnimationFrame(() => {
      const focusables = getFocusableElements();
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        modalPanelRef.current?.focus();
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePreviewModal();
        return;
      }

      if (e.key !== 'Tab') return;
      const focusables = getFocusableElements();
      if (focusables.length === 0) {
        e.preventDefault();
        modalPanelRef.current?.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      const insideModal = Boolean(active && modalPanelRef.current?.contains(active));

      if (!insideModal) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }

      if (e.shiftKey && (active === first || active === modalPanelRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullPreview, closePreviewModal]);

  // Synchronize beforeprint / afterprint for normal-flow multi-page printing (Ctrl+P and Print button)
  useEffect(() => {
    const handleBeforePrint = () => {
      flushSync(() => {
        setIsPrinting(true);
      });
    };
    const handleAfterPrint = () => {
      setIsPrinting(false);
    };

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, []);

  const handleOpenPreview = (format: ResumeFormat) => {
    modalTriggerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setErrorMessage(null);
    setActiveFormat(format);
    setIsFullPreview(true);
  };

  const handleDownloadPdf = async (format: ResumeFormat) => {
    if (downloadingFormat) return;
    setDownloadingFormat(format);
    setErrorMessage(null);
    setStatusMessage(
      `Preparing ${format === 'ats' ? 'ATS' : 'Professional'} PDF (${RESUME_PDF_FILENAMES[format]})...`,
    );

    try {
      const latestData = await fetchFreshResumeData().catch(() => getCachedResumeData());
      setResumeData(latestData);
      storageFingerprintRef.current = readStorageFingerprint();

      const { generateResumePdf } = await import('../../resume/resumePdfGenerator');
      const result = await generateResumePdf(latestData, format, { save: true });
      setStatusMessage(
        `Downloaded ${result.filename} (${result.pageCount} A4 ${result.pageCount === 1 ? 'page' : 'pages'}).`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `Failed to generate ${format.toUpperCase()} PDF: ${err.message}`
          : `Failed to generate ${format.toUpperCase()} PDF. Please try again.`,
      );
      setStatusMessage(null);
    } finally {
      setDownloadingFormat(null);
    }
  };

  const handlePrint = () => {
    setErrorMessage(null);
    flushSync(() => {
      setIsPrinting(true);
    });
    window.print();
  };

  return (
    <section id="resume" className="py-24 bg-background scroll-mt-20 text-left">
      {/* Scoped print styling for compact single-page A4 flow (with clean multi-page overflow fallback) */}
      <style>{`
        @page {
          size: A4 portrait;
          margin: 7mm;
        }
        @media print {
          body > *:not(#resume-print-root) {
            display: none !important;
          }
          #resume-print-root {
            display: block !important;
            position: static !important;
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #resume-print-root .resume-pro-grid {
            display: grid !important;
            grid-template-columns: 34% 66% !important;
          }
          #resume-print-root .resume-pro-header > div {
            padding-left: 34% !important;
          }
          #resume-print-root .resume-pro-header > div > div {
            padding-left: 20px !important;
            text-align: left !important;
          }
          #resume-print-root article {
            border: none !important;
            box-shadow: none !important;
            max-width: none !important;
            width: 100% !important;
            overflow: visible !important;
            font-size: 10px !important;
            line-height: 1.28 !important;
            padding: 0 !important;
          }
          #resume-print-root header {
            padding: 14px 18px !important;
          }
          #resume-print-root section {
            margin-bottom: 6px !important;
          }
          #resume-print-root h4 {
            margin-bottom: 4px !important;
            padding-bottom: 2px !important;
          }
        }
      `}</style>

      <div className="max-w-7xl mx-auto px-4 md:px-16 mb-16">
        <div className="flex flex-col lg:flex-row gap-12 lg:gap-14 items-start">
          {/* Left Panel: Dual-Format Controls & Live Sync Status */}
          <div className="lg:w-1/3 w-full space-y-5">
            <div>
              <span className="text-primary font-headline text-xs font-bold uppercase tracking-widest block">
                Curriculum Vitae
              </span>
              <h2 className="font-headline text-3xl font-bold text-on-surface leading-tight mt-1">
                Professional Trajectory
              </h2>
              <p className="font-sans text-xs text-on-surface-variant font-medium leading-relaxed mt-3">
                Dynamically synchronized with the latest verified portfolio projects, skills, certifications, experience, and education. Choose either the single-column ATS format or the Navy Executive Professional format.
              </p>
            </div>

            {/* Last Updated & Refresh Bar */}
            <div className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/30 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-on-surface-variant min-w-0">
                <Clock size={14} className="text-primary shrink-0" aria-hidden="true" />
                <div className="truncate">
                  <span className="font-semibold text-on-surface">Last Updated: </span>
                  <span data-testid="resume-last-updated">
                    {formatLastUpdated(resumeData.lastUpdated)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void refreshFromSources(true)}
                disabled={isLoadingData}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-outline-variant/50 bg-background text-on-surface font-headline text-[11px] font-bold hover:border-primary hover:text-primary transition-colors motion-reduce:transition-none cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-primary"
              >
                <RefreshCw
                  size={13}
                  className={
                    !shouldReduceMotion && isLoadingData
                      ? 'animate-spin motion-reduce:animate-none'
                      : ''
                  }
                  aria-hidden="true"
                />
                {isLoadingData ? 'Refreshing...' : 'Refresh Resume Data'}
              </button>
            </div>

            {/* Loading / Feedback / Error States */}
            {statusMessage && !errorMessage && (
              <div
                role="status"
                aria-live="polite"
                className="p-3 rounded-lg bg-primary/10 border border-primary/25 text-xs text-on-surface font-medium"
              >
                {statusMessage}
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
              >
                <AlertCircle size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Format 1: ATS Resume Controls */}
            <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/30 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-headline text-xs font-bold text-on-surface uppercase tracking-wider">
                  <FileText size={15} className="text-primary" aria-hidden="true" />
                  <span>ATS Resume</span>
                </div>
                <span className="text-[11px] font-medium text-on-surface-variant">
                  A4 Single-Column
                </span>
              </div>
              <p className="text-[11px] text-on-surface-variant leading-relaxed">
                Applicant Tracking System ready B&amp;W layout with selectable vector text and clickable URLs.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleOpenPreview('ats')}
                  className="min-h-[42px] flex items-center justify-center gap-1.5 border border-outline-variant text-on-surface px-3 py-2.5 rounded-lg font-headline text-xs font-bold hover:border-primary hover:text-primary transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <Eye size={14} aria-hidden="true" />
                  Preview ATS Resume
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf('ats')}
                  disabled={downloadingFormat !== null}
                  className="min-h-[42px] flex items-center justify-center gap-1.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 px-3 py-2.5 rounded-lg font-headline text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <Download
                    size={14}
                    className={
                      !shouldReduceMotion && downloadingFormat === 'ats'
                        ? 'animate-bounce motion-reduce:animate-none'
                        : ''
                    }
                    aria-hidden="true"
                  />
                  {downloadingFormat === 'ats' ? 'Generating PDF...' : 'Download ATS Resume'}
                </button>
              </div>
            </div>

            {/* Format 2: Professional Resume Controls */}
            <div className="p-4 rounded-xl bg-surface-container-low border border-primary/30 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-headline text-xs font-bold text-on-surface uppercase tracking-wider">
                  <Sparkles size={15} className="text-primary" aria-hidden="true" />
                  <span>Professional Resume</span>
                </div>
                <span className="text-[11px] font-medium text-primary">
                  Navy Executive A4
                </span>
              </div>
              <p className="text-[11px] text-on-surface-variant leading-relaxed">
                Two-column Navy Executive layout with portfolio portrait and timeline sections on a crisp A4 page.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleOpenPreview('professional')}
                  className="min-h-[42px] flex items-center justify-center gap-1.5 border border-outline-variant text-on-surface px-3 py-2.5 rounded-lg font-headline text-xs font-bold hover:border-primary hover:text-primary transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <Eye size={14} aria-hidden="true" />
                  Preview Professional Resume
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf('professional')}
                  disabled={downloadingFormat !== null}
                  className="min-h-[42px] flex items-center justify-center gap-1.5 bg-[#0F294A] text-white px-3 py-2.5 rounded-lg font-headline text-xs font-bold hover:bg-[#1E3A8A] transition-colors shadow-md shadow-[#0F294A]/15 cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <Download
                    size={14}
                    className={
                      !shouldReduceMotion && downloadingFormat === 'professional'
                        ? 'animate-bounce motion-reduce:animate-none'
                        : ''
                    }
                    aria-hidden="true"
                  />
                  {downloadingFormat === 'professional'
                    ? 'Generating PDF...'
                    : 'Download Professional Resume'}
                </button>
              </div>
            </div>

            {/* Print & Owner Edit Row */}
            <div className={`grid gap-3 ${isOwner ? 'grid-cols-2' : 'grid-cols-1'}`}>
              <button
                type="button"
                onClick={handlePrint}
                className="min-h-[42px] flex items-center justify-center gap-2 border border-outline-variant text-on-surface px-4 py-2.5 rounded-lg font-headline text-xs font-bold hover:bg-surface-container-low transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
              >
                <Printer size={15} aria-hidden="true" />
                Print Resume
              </button>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(true)}
                  className="min-h-[42px] flex items-center justify-center gap-2 bg-secondary text-white px-4 py-2.5 rounded-lg font-headline text-xs font-bold hover:scale-[1.02] motion-reduce:hover:scale-100 motion-reduce:transition-none transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <Edit3 size={14} aria-hidden="true" />
                  Edit Resume
                </button>
              )}
            </div>
          </div>

          {/* Right Panel: Live Synchronized Dual-Template Sheet Preview */}
          <div className="lg:w-2/3 w-full">
            <div className="bg-surface-container-low rounded-2xl p-4 sm:p-6 md:p-8 border border-outline-variant/30 shadow-sm">
              {/* Inline Format Switcher + Fullscreen Action */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-outline-variant/25">
                <div
                  role="tablist"
                  aria-label="Resume template format"
                  className="inline-flex rounded-lg bg-background p-1 border border-outline-variant/30"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeFormat === 'professional'}
                    onClick={() => setActiveFormat('professional')}
                    className={`min-h-[42px] px-3.5 py-2 rounded-md font-headline text-xs font-bold transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-primary ${
                      activeFormat === 'professional'
                        ? 'bg-[#0F294A] text-white shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    Professional Resume
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeFormat === 'ats'}
                    onClick={() => setActiveFormat('ats')}
                    className={`min-h-[42px] px-3.5 py-2 rounded-md font-headline text-xs font-bold transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-primary ${
                      activeFormat === 'ats'
                        ? 'bg-neutral-900 text-white shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    ATS Resume
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    id="cv-full-preview-btn"
                    type="button"
                    onClick={() => handleOpenPreview(activeFormat)}
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-background border border-outline-variant/40 text-on-surface font-headline text-xs font-bold hover:border-primary hover:text-primary transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <Eye size={14} aria-hidden="true" />
                    Full Screen Preview
                  </button>
                  {isOwner && (
                    <button
                      id="cv-edit-overlay-btn"
                      type="button"
                      onClick={() => setIsEditModalOpen(true)}
                      className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-white font-headline text-xs font-bold hover:opacity-95 transition-opacity motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <Edit3 size={14} aria-hidden="true" />
                      Edit Resume
                    </button>
                  )}
                </div>
              </div>

              {/* Scrollable Printable Resume Container */}
              <div
                id="resume-printable-sheet"
                className="max-h-[720px] overflow-y-auto rounded-lg"
              >
                {activeFormat === 'ats' ? (
                  <AtsResumePreview id="interactive-resume-sheet" data={resumeData} />
                ) : (
                  <ProfessionalResumePreview id="interactive-resume-sheet" data={resumeData} />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full Screen Preview Modal */}
      <AnimatePresence>
        {isFullPreview && (
          <div
            id="resume-full-screen-preview"
            role="dialog"
            aria-modal="true"
            aria-labelledby="resume-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/65 backdrop-blur-md"
          >
            <div
              className="absolute inset-0 cursor-pointer"
              aria-hidden="true"
              onClick={closePreviewModal}
            />

            <motion.div
              ref={modalPanelRef}
              tabIndex={-1}
              initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.18 }}
              className="relative bg-slate-100 dark:bg-slate-900 border border-outline-variant/30 text-on-surface max-w-5xl w-full max-h-[92vh] overflow-y-auto rounded-xl shadow-2xl p-4 sm:p-6 md:p-8 flex flex-col gap-5 z-10 focus:outline-none"
            >
              {/* Modal Header */}
              <div className="flex flex-wrap justify-between items-center gap-3 pb-4 border-b border-outline-variant/20">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    id="resume-modal-title"
                    className="font-headline text-xs font-extrabold text-primary uppercase tracking-widest"
                  >
                    {activeFormat === 'ats'
                      ? 'ATS Resume Preview'
                      : 'Professional Resume Preview'}
                  </span>

                  <div
                    role="tablist"
                    aria-label="Modal resume template switcher"
                    className="inline-flex rounded-lg bg-background p-1 border border-outline-variant/30"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeFormat === 'professional'}
                      onClick={() => setActiveFormat('professional')}
                      className={`min-h-[42px] px-3.5 py-1.5 rounded text-xs font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-primary ${
                        activeFormat === 'professional'
                          ? 'bg-[#0F294A] text-white'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      Professional
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeFormat === 'ats'}
                      onClick={() => setActiveFormat('ats')}
                      className={`min-h-[42px] px-3.5 py-1.5 rounded text-xs font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-primary ${
                        activeFormat === 'ats'
                          ? 'bg-neutral-900 text-white'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      ATS
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDownloadPdf(activeFormat)}
                    disabled={downloadingFormat !== null}
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F294A] text-white text-xs font-bold hover:bg-[#1E3A8A] transition-colors motion-reduce:transition-none cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <Download size={14} aria-hidden="true" />
                    {downloadingFormat === activeFormat
                      ? 'Generating PDF...'
                      : `Download ${activeFormat === 'ats' ? 'ATS' : 'Professional'} PDF`}
                  </button>
                  <button
                    type="button"
                    onClick={handlePrint}
                    aria-label="Print Resume"
                    className="min-h-[42px] min-w-[42px] flex items-center justify-center p-2 text-on-surface-variant hover:text-primary rounded-lg border border-outline-variant/30 bg-background transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                    title="Print Resume"
                  >
                    <Printer size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={closePreviewModal}
                    aria-label="Close Resume Preview"
                    className="min-h-[42px] min-w-[42px] flex items-center justify-center p-2 text-on-surface-variant hover:text-red-500 rounded-lg border border-outline-variant/30 bg-background transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                    title="Close Preview"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Active A4 Preview Sheet */}
              <div className="flex-grow">
                {activeFormat === 'ats' ? (
                  <AtsResumePreview data={resumeData} />
                ) : (
                  <ProfessionalResumePreview data={resumeData} />
                )}
              </div>

              {/* Footer */}
              <div className="pt-3 border-t border-outline-variant/20 flex items-center justify-between gap-3 text-xs text-on-surface-variant">
                <span>
                  Filename: <code>{RESUME_PDF_FILENAMES[activeFormat]}</code>
                </span>
                <button
                  type="button"
                  onClick={closePreviewModal}
                  className="min-h-[42px] px-5 py-2 bg-primary text-white font-headline text-xs font-bold rounded-lg hover:bg-primary/95 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
                >
                  Done Reviewing
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {isEditModalOpen && (
        <Suspense fallback={null}>
          <EditResumeModal
            isOpen={isEditModalOpen}
            onClose={() => setIsEditModalOpen(false)}
            onSave={() => void refreshFromSources(true)}
          />
        </Suspense>
      )}

      {isPrinting &&
        typeof document !== 'undefined' &&
        createPortal(
          <div id="resume-print-root">
            {activeFormat === 'ats' ? (
              <AtsResumePreview data={resumeData} />
            ) : (
              <ProfessionalResumePreview data={resumeData} />
            )}
          </div>,
          document.body,
        )}
    </section>
  );
}

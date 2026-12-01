import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { Analytics } from '@vercel/analytics/react';
import { Navbar, AppView } from './components/Navbar';
import { OpeningCurtain } from './components/OpeningCurtain';
import { CursorGlow } from './components/CursorGlow';
import { LandingPage } from './components/LandingPage';
import { ConnectedSurveyStage } from './components/ConnectedSurveyStage';
import { OwnerDashboard } from './components/OwnerDashboard';
import { SURVEY_CONFIG } from './data/surveyQuestions';

export function App() {
  const [activeView, setActiveView] = useState<AppView>('landing');
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [curtainDone, setCurtainDone] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const entranceReady = (curtainDone || Boolean(shouldReduceMotion)) && !isTransitioning;

  const navigateWithTransition = (target: AppView) => {
    if (target === activeView) return;

    if (shouldReduceMotion) {
      setActiveView(target);
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    setIsTransitioning(true);
    window.setTimeout(() => {
      setActiveView(target);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      window.setTimeout(() => {
        setIsTransitioning(false);
      }, 240);
    }, 320);
  };

  return (
    <div className="min-h-screen bg-[#f8faf7] text-[#082a1c]">
      <CursorGlow />
      <OpeningCurtain onComplete={() => setCurtainDone(true)} />
      <Analytics />

      {/* Page-to-page kinetic wipe transition */}
      <AnimatePresence>
        {isTransitioning && (
          <motion.div
            data-testid="page-transition-veil"
            initial={{ clipPath: 'inset(100% 0% 0% 0%)' }}
            animate={{
              clipPath: 'inset(0% 0% 0% 0%)',
              transition: { duration: 0.3, ease: [0.76, 0, 0.24, 1] },
            }}
            exit={{
              clipPath: 'inset(0% 0% 100% 0%)',
              transition: { duration: 0.36, ease: [0.76, 0, 0.24, 1] },
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#061c13] text-[#cdff8c]"
          >
            <span className="font-mono text-xs uppercase tracking-[0.3em]">
              Loading View…
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      <Navbar activeView={activeView} onNavigate={navigateWithTransition} />

      <main>
        <AnimatePresence mode="wait">
          {activeView === 'landing' && (
            <motion.div
              key="landing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <LandingPage
                totalQuestions={SURVEY_CONFIG.questions.length}
                estimatedMinutes={SURVEY_CONFIG.estimatedMinutes}
                entranceReady={entranceReady}
                onEnterSurvey={() => navigateWithTransition('survey')}
              />
            </motion.div>
          )}

          {activeView === 'survey' && (
            <motion.div
              key="survey"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.3 }}
            >
              <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
                <button
                  type="button"
                  onClick={() => navigateWithTransition('landing')}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-[#082a1c]/15 bg-white px-4 py-1.5 text-xs font-semibold text-[#082a1c] transition-colors hover:bg-[#eef3ec]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Overview</span>
                </button>
              </div>
              <ConnectedSurveyStage config={SURVEY_CONFIG} />
            </motion.div>
          )}

          {activeView === 'admin' && (
            <motion.div
              key="admin"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.3 }}
            >
              <OwnerDashboard />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="border-t border-[#082a1c]/10 bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-5 text-xs text-[#082a1c]/55 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>AskIT · 2026 AI Usage &amp; Privacy Survey</div>
          <div>
            Questions or issues? Contact{' '}
            <span className="inline-block bg-[#cdff8c] px-1.5 py-0.5 font-semibold text-[#082a1c]">
              Sarvam.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;

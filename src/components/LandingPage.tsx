import { useRef } from 'react';
import { ArrowDown, Cpu, Shield, EyeOff } from 'lucide-react';
import { motion } from 'framer-motion';
import { SplitText } from './reactbits/SplitText';
import { AnimatedContent } from './reactbits/AnimatedContent';
import { SpotlightCard } from './reactbits/SpotlightCard';
import { Particles } from './reactbits/Particles';
import { UiverseGlowButton } from './uiverse/UiverseGlowButton';
import { InteractiveSignalOrb } from './InteractiveSignalOrb';
import { PixelQuestionMark3D } from './PixelQuestionMark3D';
import { Lock3D } from './Lock3D';
import { Ribbon3D } from './Ribbon3D';
import { SurveyScrollPattern } from './SurveyScrollPattern';
import { useOffscreenPause } from '../hooks/useOffscreenPause';

interface LandingPageProps {
  totalQuestions: number;
  estimatedMinutes: number;
  entranceReady?: boolean;
  onEnterSurvey: () => void;
}

const IMPACT_AREAS = [
  {
    icon: Cpu,
    title: 'How AI fits into daily work',
    detail: 'See where people actually rely on AI tools versus where they still prefer doing things manually.',
  },
  {
    icon: Shield,
    title: 'Where privacy boundaries sit',
    detail: 'Understand what kind of data people are comfortable sharing with cloud models and where they draw the line.',
  },
  {
    icon: EyeOff,
    title: 'Local vs. cloud expectations',
    detail: 'Help measure whether people care about data-retention settings and on-device models.',
  },
];

export function LandingPage({
  totalQuestions,
  estimatedMinutes,
  entranceReady = true,
  onEnterSurvey,
}: LandingPageProps) {
  const { ref: heroRef, isOffscreen: heroOffscreen } = useOffscreenPause<HTMLElement>();
  const privacySectionRef = useRef<HTMLElement | null>(null);
  const studySectionRef = useRef<HTMLElement | null>(null);

  return (
    <div className="overflow-x-hidden">
      {/* 1. HERO SECTION — Text (no '?') + close 3D Pixel '?' + half-bleed Interactive Orb */}
      <section
        ref={heroRef}
        className={`relative flex min-h-[calc(100svh-68px)] items-center overflow-hidden bg-[#061c13] text-white ${
          heroOffscreen ? 'is-offscreen' : ''
        }`}
      >
        <div className="absolute inset-0">
          <Particles count={40} color="rgba(205, 255, 140, 0.35)" />
        </div>

        {/* Half-bleed Interactive Signal Orb on the right edge (subtle opacity on mobile so text & buttons stay crisp) */}
        <div className="pointer-events-auto absolute top-1/2 right-[-200px] z-0 w-[340px] -translate-y-1/2 opacity-45 sm:right-[-260px] sm:w-[500px] sm:opacity-75 lg:right-[-350px] lg:z-10 lg:w-[740px] lg:opacity-100">
          <InteractiveSignalOrb />
        </div>

        <div className="relative z-20 mx-auto w-full max-w-7xl px-5 py-10 sm:px-6 sm:py-12 lg:px-8">
          <div className="flex flex-col items-start gap-8 lg:flex-row lg:items-center lg:gap-4">
            {/* Left-aligned main text (no question mark) */}
            <div className="w-full max-w-xl">
              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={entranceReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="font-mono text-xs uppercase tracking-[0.2em] text-[#cdff8c]"
              >
                AI Usage &amp; Privacy Study
              </motion.p>

              <h1 className="mt-4 text-4xl font-semibold tracking-[-0.035em] text-white sm:text-5xl lg:text-[60px] lg:leading-[1.05]">
                <SplitText
                  text="How you use AI, and where you draw the privacy line"
                  delay={0.08}
                  ready={entranceReady}
                />
              </h1>

              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={entranceReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                transition={{ delay: entranceReady ? 0.12 : 0, duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                className="mt-5 max-w-md text-base leading-relaxed text-white/75 sm:text-lg"
              >
                {totalQuestions} straightforward questions, about {estimatedMinutes} minutes. Share
                how you use AI tools day to day and how you feel about data privacy.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={entranceReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
                transition={{ delay: entranceReady ? 0.2 : 0, duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                className="mt-8 flex flex-wrap items-center gap-3 sm:gap-4"
              >
                <UiverseGlowButton onClick={onEnterSurvey} variant="lime">
                  <span>Start Survey</span>
                </UiverseGlowButton>

                <a
                  href="#privacy"
                  className="group inline-flex min-h-[52px] items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-3 text-sm font-medium text-white/85 backdrop-blur-md transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-0.5 hover:border-[#cdff8c]/50 hover:bg-white/10 hover:text-white active:scale-[0.97]"
                >
                  <span>Privacy &amp; details</span>
                  <ArrowDown className="h-4 w-4 text-[#cdff8c] transition-transform duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-1" />
                </a>
              </motion.div>
            </div>

            {/* 3D Extruded Pixel Question Mark right beside the text, positioned slightly higher */}
            <motion.div
              initial={{ opacity: 0, scale: 0.88, y: 16 }}
              animate={
                entranceReady
                  ? { opacity: 1, scale: 1, y: 0 }
                  : { opacity: 0, scale: 0.88, y: 16 }
              }
              transition={{ delay: entranceReady ? 0.2 : 0, type: 'spring', damping: 24, stiffness: 180 }}
              className="self-center lg:-mt-14 lg:-ml-4"
            >
              <PixelQuestionMark3D />
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. 3D LOCK + 3D TILTING ROLLING RIBBON SECTION */}
      <section
        id="privacy"
        ref={privacySectionRef}
        className="relative overflow-hidden border-b border-[#082a1c]/10 bg-[#f8faf7] py-20 sm:py-28"
      >
        <SurveyScrollPattern targetRef={privacySectionRef} variant="privacy" />

        {/* Top gradient seam merging into #061c13 above */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#061c13]/15 to-transparent"
        />

        {/* Interactive 3D tilted rolling ribbon behind the Lock */}
        <Ribbon3D />

        <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <AnimatedContent className="lg:col-span-5">
              <Lock3D />
            </AnimatedContent>

            <AnimatedContent delay={0.1} className="lg:col-span-7">
              <div className="rounded-3xl border border-[#082a1c]/10 bg-white/90 p-7 shadow-sm backdrop-blur-md sm:p-9">
                <span className="font-mono text-xs uppercase tracking-widest text-[#082a1c]/55">
                  Private &amp; Fair
                </span>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#082a1c] sm:text-4xl">
                  One response per roll number. Nothing shared outside.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#082a1c]/72 sm:text-lg">
                  Your roll number only ensures everyone submits once. Individual answers stay
                  private, there are no third-party trackers, and nobody else can view what you
                  picked.
                </p>

                <div className="mt-7 grid gap-4 sm:grid-cols-2">
                  <SpotlightCard className="rounded-2xl border border-[#082a1c]/10 bg-[#f8faf7] p-5 transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:border-[#082a1c]/30 hover:bg-white hover:shadow-md">
                    <div className="text-sm font-semibold text-[#082a1c]">No duplicate votes</div>
                    <p className="mt-1 text-sm text-[#082a1c]/65">
                      Each roll number can submit once so the results stay accurate.
                    </p>
                  </SpotlightCard>
                  <SpotlightCard className="rounded-2xl border border-[#082a1c]/10 bg-[#f8faf7] p-5 transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:border-[#082a1c]/30 hover:bg-white hover:shadow-md">
                    <div className="text-sm font-semibold text-[#082a1c]">Zero ad trackers</div>
                    <p className="mt-1 text-sm text-[#082a1c]/65">
                      We only use a local browser check—no external analytics or tracking cookies.
                    </p>
                  </SpotlightCard>
                </div>
              </div>
            </AnimatedContent>
          </div>
        </div>
      </section>

      {/* 3. WHY SHARE YOUR FEEDBACK */}
      <section
        ref={studySectionRef}
        className="relative overflow-hidden bg-white py-16 sm:py-24"
      >
        <SurveyScrollPattern targetRef={studySectionRef} variant="study" />
        <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
          <AnimatedContent>
            <div className="max-w-2xl">
              <span className="font-mono text-xs uppercase tracking-widest text-[#082a1c]/55">
                Why Take It
              </span>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#082a1c] sm:text-4xl">
                What this study looks at.
              </h2>
            </div>
          </AnimatedContent>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {IMPACT_AREAS.map((area, idx) => {
              const Icon = area.icon;
              return (
                <AnimatedContent key={area.title} delay={idx * 0.08}>
                  <SpotlightCard className="group h-full rounded-3xl border border-[#082a1c]/10 bg-[#f8faf7] p-6 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1.5 hover:border-[#082a1c]/30 hover:bg-white hover:shadow-xl">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#082a1c] text-[#cdff8c] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110 group-hover:rotate-3">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-5 text-lg font-semibold text-[#082a1c]">{area.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#082a1c]/70">
                      {area.detail}
                    </p>
                  </SpotlightCard>
                </AnimatedContent>
              );
            })}
          </div>

          {/* Final CTA */}
          <AnimatedContent delay={0.12} className="mt-14">
            <div className="bg-micro-pattern-dark group flex flex-col items-start justify-between gap-6 rounded-3xl bg-[#061c13] p-7 text-white shadow-xl transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:shadow-[0_24px_60px_-15px_rgba(6,28,19,0.55)] sm:flex-row sm:items-center sm:p-10">
              <div>
                <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  Ready to share your perspective?
                </h3>
                <p className="mt-2 text-sm text-white/75 sm:text-base">
                  {totalQuestions} quick questions · Takes ~{estimatedMinutes} minutes.
                </p>
              </div>
              <UiverseGlowButton onClick={onEnterSurvey} variant="lime">
                <span>Start Survey</span>
              </UiverseGlowButton>
            </div>
          </AnimatedContent>

          {/* Bottom-of-scroll help note */}
          <div className="mt-10 text-center text-sm text-[#082a1c]/65">
            Having any trouble or submitted by mistake? Contact{' '}
            <span className="inline-block bg-[#cdff8c] px-1.5 py-0.5 font-semibold text-[#082a1c]">
              Sarvam.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

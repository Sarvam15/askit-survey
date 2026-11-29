import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, CheckCircle2, LockKeyhole, Send, AlertCircle, Sparkles } from 'lucide-react';
import { SurveyConfig } from '../data/surveyQuestions';
import { SpotlightCard } from './reactbits/SpotlightCard';
import { SurveyScrollPattern } from './SurveyScrollPattern';
import { useOffscreenPause } from '../hooks/useOffscreenPause';
import {
  clearLocalCompleted,
  getOrCreateDeviceToken,
  markLocalCompleted,
} from '../utils/deviceToken';

interface ConnectedSurveyStageProps {
  config: SurveyConfig;
}

interface NodeCoord {
  x: number;
  y: number;
  length: number;
}

const SVG_VIEWBOX_WIDTH = 302;

/**
 * Generates a smooth winding cubic-bezier SVG path passing through each card's
 * vertical center so milestone nodes and green flow align pixel-for-pixel.
 */
function buildSpinePath(nodeYs: number[]): string {
  if (nodeYs.length === 0) return 'M 151 40 L 151 2000';
  const points = nodeYs.map((y, idx) => ({
    x: idx % 2 === 0 ? 112 : 190,
    y,
  }));

  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midY = (curr.y + next.y) / 2;
    d += ` C ${curr.x} ${midY}, ${next.x} ${midY}, ${next.x} ${next.y}`;
  }
  return d;
}

export function ConnectedSurveyStage({ config }: ConnectedSurveyStageProps) {
  const { ref: sectionRef, isOffscreen } = useOffscreenPause<HTMLElement>();
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const glowPathRef = useRef<SVGPathElement | null>(null);
  const haloPathRef = useRef<SVGPathElement | null>(null);
  const markerRef = useRef<SVGGElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const startTimeRef = useRef<number>(Date.now());

  const [deviceId] = useState<string>(() => getOrCreateDeviceToken());
  const [rollNumber, setRollNumber] = useState('');
  const [respondentName, setRespondentName] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [activeIndex, setActiveIndex] = useState(0);

  // Dynamic layout + SVG path measurement & rAF tweening state
  const [stageHeight, setStageHeight] = useState(2200);
  const [spinePathD, setSpinePathD] = useState(() =>
    buildSpinePath(config.questions.map((_, i) => 160 + i * 380))
  );
  const [totalLength, setTotalLength] = useState(2400);
  const [nodeCoords, setNodeCoords] = useState<NodeCoord[]>([]);
  const animatedLengthRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  // Submission / eligibility state
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [alreadyCompleted, setAlreadyCompleted] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const totalQuestions = config.questions.length;
  const answeredCount = useMemo(
    () => config.questions.filter((q) => Boolean(answers[q.id])).length,
    [answers, config.questions]
  );

  // Furthest milestone unlocked by answering questions
  const furthestReachedIndex = useMemo(() => {
    let furthest = 0;
    config.questions.forEach((q, idx) => {
      if (answers[q.id]) {
        furthest = Math.max(furthest, Math.min(idx + 1, totalQuestions - 1));
      }
    });
    if (answeredCount === totalQuestions) {
      return totalQuestions - 1;
    }
    return furthest;
  }, [answers, answeredCount, config.questions, totalQuestions]);

  // Check if this browser device already has an active (non-revoked) submission
  useEffect(() => {
    let cancelled = false;
    async function checkEligibility() {
      try {
        const res = await fetch(
          `/api/survey/status?deviceId=${encodeURIComponent(deviceId)}`
        );
        if (!res.ok) {
          setCheckingStatus(false);
          return;
        }
        const data = await res.json();
        if (!cancelled) {
          if (data.alreadySubmitted) {
            setAlreadyCompleted(true);
          } else {
            clearLocalCompleted();
          }
          setCheckingStatus(false);
        }
      } catch {
        if (!cancelled) setCheckingStatus(false);
      }
    }
    checkEligibility();
    return () => {
      cancelled = true;
    };
  }, [deviceId]);

  // Measure actual card center Y offsets to build an exact SVG spine
  const measureCardGeometry = useCallback(() => {
    const container = stageContainerRef.current;
    if (!container) return;

    const containerHeight = container.offsetHeight;
    if (containerHeight > 200) {
      setStageHeight(containerHeight);
    }

    const ys = config.questions.map((_, idx) => {
      const card = cardRefs.current[idx];
      if (!card) return 160 + idx * 380;
      return card.offsetTop + Math.min(180, card.offsetHeight * 0.38);
    });

    setSpinePathD(buildSpinePath(ys));
  }, [config.questions]);

  useEffect(() => {
    if (checkingStatus || alreadyCompleted) return;
    measureCardGeometry();

    const container = stageContainerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measureCardGeometry());
    ro.observe(container);
    return () => ro.disconnect();
  }, [checkingStatus, alreadyCompleted, measureCardGeometry]);

  // Measure SVG spine path and compute exact milestone coordinates via getPointAtLength
  useEffect(() => {
    if (checkingStatus || alreadyCompleted) return;
    const pathEl = pathRef.current;
    if (!pathEl || typeof pathEl.getTotalLength !== 'function') return;

    const len = pathEl.getTotalLength();
    if (!len || Number.isNaN(len)) return;
    setTotalLength(len);

    const coords: NodeCoord[] = config.questions.map((_, idx) => {
      const fraction = totalQuestions > 1 ? idx / (totalQuestions - 1) : 0;
      const dist = len * fraction;
      const pt = pathEl.getPointAtLength(dist);
      return { x: pt.x, y: pt.y, length: dist };
    });
    setNodeCoords(coords);
  }, [checkingStatus, alreadyCompleted, spinePathD, config.questions, totalQuestions]);

  // Direct DOM updater for silky 60fps SVG path & marker animation (zero React re-renders)
  const applyProgressLength = useCallback(
    (len: number) => {
      const clamped = Math.max(0, Math.min(totalLength, len));
      const offset = Math.max(0, totalLength - clamped);

      if (pathRef.current) {
        pathRef.current.style.strokeDashoffset = String(offset);
      }
      if (glowPathRef.current) {
        glowPathRef.current.style.strokeDashoffset = String(offset);
      }
      if (haloPathRef.current) {
        haloPathRef.current.style.strokeDashoffset = String(offset);
      }
      if (
        markerRef.current &&
        pathRef.current &&
        typeof pathRef.current.getPointAtLength === 'function' &&
        totalLength > 0
      ) {
        const pt = pathRef.current.getPointAtLength(clamped);
        markerRef.current.setAttribute('transform', `translate(${pt.x}, ${pt.y})`);
      }
    },
    [totalLength]
  );

  // Animate stroke-dashoffset & marker position using requestAnimationFrame (60fps, no re-renders)
  useEffect(() => {
    if (nodeCoords.length === 0) return;

    const targetIdx =
      answeredCount === totalQuestions
        ? totalQuestions - 1
        : Math.max(furthestReachedIndex, activeIndex);
    const targetLength =
      answeredCount === totalQuestions
        ? totalLength
        : (nodeCoords[targetIdx]?.length ?? 0);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      animatedLengthRef.current = targetLength;
      applyProgressLength(targetLength);
      return;
    }

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }

    const startLen = animatedLengthRef.current;
    const delta = targetLength - startLen;
    if (Math.abs(delta) < 0.5) {
      animatedLengthRef.current = targetLength;
      applyProgressLength(targetLength);
      return;
    }

    const duration = 760;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Smooth quintic ease-out
      const eased = 1 - Math.pow(1 - t, 4);
      const nextLen = startLen + delta * eased;
      animatedLengthRef.current = nextLen;
      applyProgressLength(nextLen);

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [
    activeIndex,
    answeredCount,
    applyProgressLength,
    furthestReachedIndex,
    nodeCoords,
    totalLength,
    totalQuestions,
  ]);

  const handleSelectOption = (questionIndex: number, questionId: string, optionId: string) => {
    setErrorMessage(null);
    setAnswers((prev) => ({
      ...prev,
      [questionId]: optionId,
    }));

    if (questionIndex < totalQuestions - 1) {
      const nextIdx = questionIndex + 1;
      setActiveIndex(nextIdx);
      const nextCard = cardRefs.current[nextIdx];
      if (nextCard) {
        setTimeout(() => {
          nextCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 200);
      }
    } else {
      setActiveIndex(questionIndex);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const normalizedRoll = rollNumber.trim().toUpperCase();
    if (!normalizedRoll || normalizedRoll.length < 1) {
      setErrorMessage('Please enter your valid Roll Number (e.g. 15).');
      return;
    }

    if (answeredCount < totalQuestions) {
      const firstMissing = config.questions.findIndex((q) => !answers[q.id]);
      setErrorMessage(
        `Please answer all ${totalQuestions} questions before submitting (${answeredCount}/${totalQuestions} completed).`
      );
      if (firstMissing >= 0) {
        setActiveIndex(firstMissing);
        cardRefs.current[firstMissing]?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }
      return;
    }

    setSubmitting(true);
    try {
      const completionTimeMs = Math.max(1000, Date.now() - startTimeRef.current);
      const res = await fetch('/api/survey/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          surveyId: config.id,
          rollNumber: normalizedRoll,
          respondentName: respondentName.trim() || null,
          deviceId,
          answers,
          completionTimeMs,
        }),
      });

      const data = await res.json();
      if (res.status === 409) {
        setAlreadyCompleted(true);
        setErrorMessage(null);
        return;
      }

      if (!res.ok) {
        setErrorMessage(data.error || 'Unable to submit survey. Please try again.');
        return;
      }

      markLocalCompleted(normalizedRoll);
      setJustSubmitted(true);
      setAlreadyCompleted(true);
    } catch {
      setErrorMessage('Network error while submitting. Please verify the server is running.');
    } finally {
      setSubmitting(false);
    }
  };

  if (checkingStatus) {
    return (
      <section id="survey-stage" className="mx-auto max-w-4xl px-4 py-20 text-center">
        <div className="inline-flex items-center gap-3 rounded-full border border-[#082a1c]/15 bg-white px-5 py-3 text-sm font-medium text-[#082a1c]">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#082a1c]" />
          Verifying respondent eligibility…
        </div>
      </section>
    );
  }

  if (alreadyCompleted) {
    return (
      <section
        id="survey-stage"
        className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:py-24"
        data-testid="already-completed-state"
      >
        <div className="rounded-3xl border border-[#082a1c]/15 bg-[#082a1c] p-8 text-white shadow-2xl sm:p-12">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#cdff8c]/15 px-3.5 py-1.5 font-mono text-xs font-medium text-[#cdff8c]">
            <CheckCircle2 className="h-4 w-4" />
            <span>{justSubmitted ? 'RESPONSE RECORDED' : 'ELIGIBILITY VERIFIED'}</span>
          </div>

          <h2 className="mt-6 text-3xl font-semibold tracking-tight sm:text-4xl">
            You&apos;ve already completed this survey
          </h2>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-white/75">
            {justSubmitted
              ? 'Thanks for sharing your feedback! Your response has been saved.'
              : (
                <>
                  It looks like a response has already been submitted from this Roll Number or
                  browser. If you have any trouble, please contact{' '}
                  <span className="inline-block bg-[#cdff8c] px-1.5 py-0.5 font-semibold text-[#082a1c]">
                    Sarvam.
                  </span>
                </>
              )}
          </p>
        </div>
      </section>
    );
  }

  const initialOffset = Math.max(0, totalLength - animatedLengthRef.current);
  const initialMarker = nodeCoords[0] ?? { x: 112, y: 160 };
  const progressPercent = Math.round((answeredCount / totalQuestions) * 100);

  return (
    <section
      id="survey-stage"
      ref={sectionRef}
      className={`relative overflow-hidden pt-8 pb-32 sm:pt-12 sm:pb-36 lg:pt-16 ${isOffscreen ? 'is-offscreen' : ''}`}
    >
      <SurveyScrollPattern targetRef={sectionRef} />
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section header */}
        <div className="mb-10">
          <span className="font-mono text-xs font-medium uppercase tracking-widest text-[#082a1c]/60">
            CONNECTED COMPLETION PATH
          </span>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#082a1c] sm:text-4xl">
            {config.title}
          </h1>
        </div>

        {/* Responsive Floating Bottom-Right Progress Bar */}
        <div
          data-testid="floating-progress-bar"
          className="glass-panel group fixed right-3 bottom-3 z-40 flex items-center gap-2.5 rounded-full border border-[#082a1c]/20 px-3.5 py-2 shadow-[0_14px_38px_-8px_rgba(8,42,28,0.25)] transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:scale-[1.03] hover:border-[#082a1c]/40 hover:shadow-[0_20px_44px_-8px_rgba(8,42,28,0.34)] sm:right-6 sm:bottom-6 sm:gap-4 sm:rounded-2xl sm:px-5 sm:py-3.5"
        >
          <div className="font-mono text-xs uppercase tracking-wider text-[#082a1c]/80 tabular-nums sm:text-sm">
            <strong className="text-[#082a1c]">
              {answeredCount}/{totalQuestions}
            </strong>
          </div>
          <div className="relative h-2.5 w-20 overflow-hidden rounded-full bg-[#082a1c]/12 sm:h-3.5 sm:w-44 md:w-52">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#082a1c] via-[#16a34a] to-[#4ade80] transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className="rounded-full bg-[#cdff8c] px-2.5 py-0.5 font-mono text-xs font-bold text-[#082a1c] tabular-nums transition-transform duration-300 group-hover:scale-105 sm:rounded-lg sm:px-3 sm:py-1 sm:text-sm">
            {progressPercent}%
          </span>
        </div>

        {/* Desktop (>=1200px / xl) Winding SVG Spine + Alternating Cards */}
        <div ref={stageContainerRef} className="relative">
          {/* Desktop SVG Spine (hidden below xl) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-[302px] -translate-x-1/2 xl:block"
          >
            <svg
              viewBox={`0 0 ${SVG_VIEWBOX_WIDTH} ${stageHeight}`}
              className="h-full w-full overflow-visible"
            >
              <defs>
                <linearGradient id="green-flow-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#16a34a" />
                  <stop offset="50%" stopColor="#22c55e" />
                  <stop offset="100%" stopColor="#cdff8c" />
                </linearGradient>
              </defs>

              {/* 1. Baseline dotted path */}
              <path
                d={spinePathD}
                fill="none"
                stroke="rgba(8, 42, 28, 0.16)"
                strokeWidth="3"
                strokeDasharray="6 10"
                strokeLinecap="round"
                className="journey-svg-dots"
              />

              {/* 2. Fast GPU-friendly layered emerald/lime progress path (no expensive feGaussianBlur) */}
              <path
                ref={haloPathRef}
                d={spinePathD}
                fill="none"
                stroke="#22c55e"
                strokeOpacity="0.22"
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={totalLength}
                style={{ strokeDashoffset: initialOffset, willChange: 'stroke-dashoffset' }}
              />
              <path
                ref={pathRef}
                d={spinePathD}
                fill="none"
                stroke="#082a1c"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={totalLength}
                style={{ strokeDashoffset: initialOffset, willChange: 'stroke-dashoffset' }}
                className="journey-svg-progress"
              />
              <path
                ref={glowPathRef}
                d={spinePathD}
                fill="none"
                stroke="url(#green-flow-grad)"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={totalLength}
                style={{ strokeDashoffset: initialOffset, willChange: 'stroke-dashoffset' }}
              />

              {/* 3. Pinned milestone nodes along exact path coordinates */}
              {nodeCoords.map((coord, idx) => {
                const q = config.questions[idx];
                const isDone = Boolean(answers[q.id]);
                const isCurrent = activeIndex === idx;
                return (
                  <g
                    key={q.id}
                    transform={`translate(${coord.x}, ${coord.y})`}
                    className={isDone ? 'is-done' : ''}
                  >
                    <circle
                      r="17"
                      fill={isDone ? '#082a1c' : '#ffffff'}
                      stroke={isDone ? '#22c55e' : isCurrent ? '#082a1c' : 'rgba(8,42,28,0.25)'}
                      strokeWidth="3"
                    />
                    {isDone ? (
                      <circle r="7" fill="#cdff8c" />
                    ) : (
                      <text
                        textAnchor="middle"
                        dy="4"
                        fontSize="11"
                        fontFamily="Geist Mono, monospace"
                        fontWeight="600"
                        fill="#082a1c"
                      >
                        {idx + 1}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* 4. Live travelling beacon with concentric pulsing rings */}
              <g
                ref={markerRef}
                className="journey-marker"
                style={{ willChange: 'transform' }}
                transform={`translate(${initialMarker.x}, ${initialMarker.y})`}
              >
                <circle
                  r="42"
                  fill="none"
                  stroke="rgba(34, 197, 94, 0.35)"
                  strokeWidth="1.5"
                  className="journey-marker-ring"
                />
                <circle
                  r="31"
                  fill="none"
                  stroke="rgba(205, 255, 140, 0.75)"
                  strokeWidth="2"
                  className="journey-marker-ring"
                />
                <circle r="19" fill="#082a1c" stroke="#cdff8c" strokeWidth="3" />
                <circle r="6" fill="#cdff8c" />
              </g>
            </svg>
          </div>

          {/* Question Cards */}
          <div className="relative space-y-8 xl:space-y-12">
            {config.questions.map((question, idx) => {
              const selectedOption = answers[question.id];
              const isCompleted = Boolean(selectedOption);
              const isActive = activeIndex === idx;
              const isLeft = idx % 2 === 0;
              const mobileFill = isCompleted ? '1.000' : isActive ? '0.450' : '0.000';

              return (
                <motion.div
                  key={question.id}
                  ref={(el) => {
                    cardRefs.current[idx] = el;
                  }}
                  initial={{ opacity: 0, y: 28, scale: 0.97 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: false, amount: 0.16 }}
                  transition={{ type: 'spring', damping: 24, stiffness: 210 }}
                  onClick={() => setActiveIndex(idx)}
                  style={{ '--fill': mobileFill } as React.CSSProperties}
                  className="relative pl-12 xl:grid xl:grid-cols-12 xl:items-center xl:pl-0"
                >
                  {/* Mobile vertical spine along left edge (24px from container edge) */}
                  <div
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 left-[23px] w-[3px] bg-[#082a1c]/12 xl:hidden"
                  >
                    <div
                      className="w-full bg-gradient-to-b from-[#082a1c] to-[#22c55e] transition-all duration-500"
                      style={{
                        height: `calc(var(--fill, 0) * 100%)`,
                      }}
                    />
                  </div>
                  {/* Mobile step anchor node */}
                  <div
                    aria-hidden="true"
                    className={`absolute top-6 left-[9px] flex h-8 w-8 items-center justify-center rounded-full border-2 font-mono text-xs font-semibold transition-colors xl:hidden ${
                      isCompleted
                        ? 'border-[#22c55e] bg-[#082a1c] text-[#cdff8c]'
                        : isActive
                        ? 'border-[#082a1c] bg-[#cdff8c] text-[#082a1c]'
                        : 'border-[#082a1c]/25 bg-white text-[#082a1c]/70'
                    }`}
                  >
                    {isCompleted ? <Check className="h-4 w-4" /> : question.stepNumber}
                  </div>

                  {/* Card container: alternating left/right on xl */}
                  <div
                    className={`${
                      isLeft ? 'xl:col-span-5 xl:col-start-1' : 'xl:col-span-5 xl:col-start-8'
                    }`}
                  >
                    <div
                      data-testid={`question-card-${question.id}`}
                      className={`journey-card rounded-3xl border bg-white p-6 shadow-sm sm:p-7 ${
                        isActive ? 'is-active' : 'border-[#082a1c]/12'
                      } ${isCompleted ? 'is-completed' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-2 rounded-full bg-[#eef3ec] px-3 py-1 font-mono text-xs font-medium text-[#082a1c]">
                          <span className="tabular-nums">
                            {String(question.stepNumber).padStart(2, '0')}
                          </span>
                          <span>/</span>
                          <span>{question.category}</span>
                        </span>

                        {isCompleted ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#082a1c] px-2.5 py-1 font-mono text-[11px] font-medium text-[#cdff8c]">
                            <Check className="h-3 w-3" />
                            Answered
                          </span>
                        ) : (
                          <span className="font-mono text-[11px] uppercase tracking-wider text-[#082a1c]/45">
                            Required
                          </span>
                        )}
                      </div>

                      <h3 className="mt-4 text-xl font-semibold tracking-tight text-[#082a1c] sm:text-[22px] sm:leading-snug">
                        {question.prompt}
                      </h3>
                      <p className="mt-1.5 text-sm text-[#082a1c]/65">{question.helperText}</p>

                      <div
                        className="mt-5 space-y-2.5"
                        role="radiogroup"
                        aria-label={question.prompt}
                      >
                        {question.options.map((option) => {
                          const isSelected = selectedOption === option.id;
                          return (
                            <SpotlightCard
                              key={option.id}
                              role="radio"
                              aria-checked={isSelected}
                              tabIndex={0}
                              onClick={() =>
                                handleSelectOption(idx, question.id, option.id)
                              }
                              className={`min-h-[48px] cursor-pointer rounded-2xl border p-3.5 transition-all ${
                                isSelected
                                  ? 'border-[#082a1c] bg-[#082a1c] text-white shadow-md'
                                  : 'border-[#082a1c]/12 bg-[#f8faf7] text-[#082a1c] hover:border-[#082a1c]/35 hover:bg-white'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-3">
                                  <span
                                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                      isSelected
                                        ? 'border-[#cdff8c] bg-[#cdff8c] text-[#082a1c]'
                                        : 'border-[#082a1c]/30 bg-white'
                                    }`}
                                  >
                                    {isSelected && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
                                  </span>
                                  <div>
                                    <div className="text-sm font-semibold leading-snug">
                                      {option.label}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </SpotlightCard>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Final Verification & Submission Card */}
        <form
          onSubmit={handleSubmit}
          className="bg-micro-pattern-dark mx-auto mt-14 max-w-2xl rounded-3xl border border-[#082a1c]/15 bg-[#082a1c] p-6 text-white shadow-2xl sm:p-8"
        >
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#cdff8c]/15 px-3 py-1 font-mono text-xs font-medium text-[#cdff8c]">
              <LockKeyhole className="h-3.5 w-3.5" />
              FINAL VERIFICATION
            </span>
            <span className="font-mono text-xs text-white/65 tabular-nums">
              {answeredCount}/{totalQuestions} ANSWERED
            </span>
          </div>

          <h3 className="mt-4 text-2xl font-semibold tracking-tight">
            Lock in your Roll Number &amp; Submit
          </h3>
          <p className="mt-1.5 text-sm text-white/70">
            Enter your Roll Number (e.g. <code className="text-[#cdff8c]">15</code>) to submit.
            Each Roll Number can submit once.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="roll-number-input"
                className="block font-mono text-xs uppercase tracking-wider text-white/75"
              >
                Roll Number <span className="text-[#cdff8c]">*</span>
              </label>
              <input
                id="roll-number-input"
                type="text"
                required
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g. 15"
                className="mt-2 min-h-[44px] w-full rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 font-mono text-sm uppercase text-white placeholder:normal-case placeholder:text-white/40 focus:border-[#cdff8c] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="respondent-name-input"
                className="block font-mono text-xs uppercase tracking-wider text-white/75"
              >
                Name (Optional)
              </label>
              <input
                id="respondent-name-input"
                type="text"
                value={respondentName}
                onChange={(e) => setRespondentName(e.target.value)}
                placeholder="Your full name"
                className="mt-2 min-h-[44px] w-full rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:border-[#cdff8c] focus:outline-none"
              />
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-400/30 bg-red-500/15 p-3.5 text-sm text-red-100"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-white/60">
              <Sparkles className="h-4 w-4 text-[#cdff8c]" />
              <span>Encrypted transport · Instant analytics</span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-wipe inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[#cdff8c] px-7 py-3 text-sm font-semibold text-[#082a1c] shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>{submitting ? 'Submitting…' : 'Submit Verified Response'}</span>
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

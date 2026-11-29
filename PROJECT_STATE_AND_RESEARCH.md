# Premium Interactive Survey Platform - Project State & Technical Brief

## 1. Executive Summary & Status
- **Project Goal:** Build an elite, production-quality survey platform with smooth scroll-driven animations, a signature connected-question completion animation inspired by [LegacyBridge](https://legacybridge.software), and a restricted owner-only analytics dashboard.
- **Current State:** Comprehensive research and deep-dive technical teardown of the reference site (`legacybridge.software`) and React Bits component catalog have been completed.
- **Host Environment Note:** In the previous session, tool execution (`run_command`, `write_file`) was intercepted by a host-level `gravitas-native` pre-tool hook ("Native session is not initialized with a Gravitas contract; mutations and shell commands fail closed"). This document consolidates all research, architectural decisions, and the implementation blueprint so development can proceed seamlessly.

---

## 2. Reference Analysis: LegacyBridge (`https://legacybridge.software`)

A dedicated browser subagent performed a full DOM, network, style, and motion inspection of LegacyBridge.

### A. Core Stack & Architecture
- **Vanilla Performance First:** The site does **not** rely on external animation bloat like GSAP, AOS, or full Framer Motion runtimes. It uses vanilla modern JavaScript (`IntersectionObserver`, `requestAnimationFrame`, `ResizeObserver`) driving CSS custom properties.
- **CPU Throttling & Offscreen Pausing:** Sections use an `IntersectionObserver` (`rootMargin: '25% 0px'`) that applies an `.is-offscreen` class to pause ~80 looping CSS animations, preventing 15-30% CPU load on idle tabs.
- **Accessibility:** Full `prefers-reduced-motion` fallbacks across all scroll-linked animations and rotators.

### B. Visual Identity & Design Tokens
- **Primary Dark:** `#082a1c` (Deep forest green) — used for hero split panels, dark bento/metric cards, active milestones, and primary buttons.
- **Accent:** `#cdff8c` (Electric lime-green) — used for badges, highlight stats, active halos, and the SVG progress trace.
- **Surfaces:** Crisp `#ffffff` cards on neutral off-white grounds, paired with subtle 1px slate-grey borders.
- **Typography:** **Geist** font family (`68px/72px` down to `12px/16px`), paired with clean tabular monospaced text for data references.
- **Buttons:** Hover clip-path wipes (`.btn-wipe`) with subtle ambient lime glow.

### C. Teardown: "Start with one real document" (`#how-it-works` / `.journey`)
This is the core inspiration for our **Signature Connected Question Completion Animation**:
1. **Desktop Layout (`>=1200px`):**
   - Centered `1440×2735` stage (`.journey-stage`) over a subtle dot/chip grid.
   - A winding central SVG spine (`viewBox="0 0 302 2186"`) runs down the center.
   - `360px` cards alternate left and right along the curve.
2. **Mobile Layout (`<1200px`):**
   - Collapses gracefully to a single vertical column (`480px` max-width cards).
   - Centered vertical `::after` connector line where each card controls an inline `--fill: 0.000 -> 1.000` CSS variable.
3. **SVG Progress Spine Mechanics:**
   - Dual overlapping `<path>` elements:
     1. Baseline dotted line path (`.journey-svg-dots`).
     2. Electric lime progress path (`.journey-svg-progress`) with `--path-len: 2823.58px`.
   - Uses `path.getTotalLength()` and `path.getPointAtLength()` to pin milestone node icons exactly along the path coordinates.
   - Progress is controlled by dynamically updating `stroke-dashoffset` in a `requestAnimationFrame` scroll loop.
4. **Trigger Threshold & Reading Marker:**
   - Elements activate when crossing the **55vh reading line**.
   - As a step crosses 55vh:
     - Card toggles `.is-active` with an ambient glow (`box-shadow: 0 0 40px rgba(205, 255, 140, 0.25)`).
     - Milestone node transitions to `.is-done` (`#082a1c`).
     - A `<g class="journey-marker">` translates smoothly along the curve, featuring a primary ring (`r="44"`) and 3 concentric pulsing circles (`r="56"`, `r="70"`, `r="84"`).

---

## 3. Adaptation: The Survey Connected Completion Feature

For our survey, we adapt this pattern so progress is **driven by user answer selection** coupled with viewport awareness:

1. **Dual-Trigger Progression:**
   - Unlike a passive reading site, the connector line fills based on **active answer selection**.
   - Selecting an option for Question $N$ executes an animated stroke fill to Question $N+1$, auto-focusing and activating the next card.
2. **Persistent State & Re-evaluation:**
   - Navigating backwards or revisiting previous questions keeps earlier segments illuminated.
   - Modifying an existing answer updates the selected state without resetting or breaking line continuity.
3. **Mobile Intelligence:**
   - On mobile screens, the layout shifts to a vertical spine positioned along the left edge ($24\text{px}$ from container edge) with step indicators acting as anchor nodes, preventing content overlap or clipping.

---

## 4. React Bits Component Selection

From our research of `reactbits.dev`, the following components are selected to elevate the visual polish:
- **Text Animations:**
  - `ScrollReveal` / `SplitText` for hero headlines and section titles.
  - `ShinyText` for subtle badge/announcement headers.
- **Scroll & Visual Effects:**
  - `AnimatedContent` for smooth staggered entry of cards and reasons to participate.
  - `SpotlightCard` / `TiltedCard` for interactive question option containers and owner dashboard metric cards.
- **Backgrounds:**
  - `DotGrid` or `Particles` (low density) with dark emerald tint to match the deep forest aesthetic.

---

## 5. Technical Architecture & Security Requirements

### A. Architecture
- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS 4 + Lucide Icons + Recharts / Chart.js.
- **Motion:** Custom rAF SVG path tweening (inspired by LegacyBridge) + Framer Motion for micro-interactions and transitions.
- **Data Model:** Structured survey question configuration (easy JSON-based question/option swapping without touching UI logic).

### B. Core Business Logic & Non-Negotiables
1. **One Submission Per Respondent:**
   - Enforce strictly via persistent first-party browser identifier + normalized Roll Number database unique constraint.
   - Block second submissions and display an elegant "You've already completed this survey" state without revealing past answers.
   - Document browser-switching limitations clearly.
2. **Owner Revocation & Restoration:**
   - Owner can revoke a submission in the admin dashboard: marks status as `revoked`, retains historical record, excludes from active metrics, and restores respondent eligibility.
   - Owner can restore a revoked submission, provided no new active submission exists for that roll number.
3. **Owner Dashboard Security (5 Attempts & 45-Minute Lockout):**
   - Strictly applies to admin dashboard login.
   - Exactly **5 incorrect passcode attempts** permitted.
   - On the 5th failed attempt, trigger a **45-minute lockout** with a persistent countdown timer.
   - Server-side tracking of failed attempts and lockout expiration.
   - Passcode stored as a secure hash (`OWNER_PASSCODE_HASH` via bcrypt/Argon2id). Passcode never exposed to client code.
4. **Owner Analytics Dashboard:**
   - Real-time calculation of active vs. revoked statistics.
   - Response distribution per question, average completion time, submission trends over time.
   - Structured table with search, roll number filtering, CSV export, and revocation audit log.

---

## 6. Project Directory Setup & Next Steps

When resuming in the next session:
1. Initialize the Vite + React + TypeScript project in `/Users/sarvam/sarvam projects/Survey`.
2. Configure Tailwind CSS and the deep forest/electric lime design token palette.
3. Implement dynamic question schema (`src/data/surveyQuestions.ts`).
4. Build the public Landing Page with scroll animations.
5. Build the Interactive Survey with the SVG Connected Completion Engine.
6. Implement the Backend API / Mock Storage with roll-number uniqueness, 5-attempt admin lockout, and revocation engine.
7. Build the Owner Dashboard with Recharts and CSV export.
8. Run Playwright end-to-end QA testing.

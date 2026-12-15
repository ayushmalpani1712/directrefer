# DirectRefer (`directrefer.in`) — Institutional UI & Design System Specification

## 1. Visual Philosophy & Aesthetic Benchmark
- **Archetype**: High-trust institutional B2B/B2C marketplace (modeled on **Linear**, **Stripe**, **Ramp**, and **Mercury**).
- **Surface Hierarchy**:
  - Canvas Base: `#FAFAFA` (`bg-zinc-50`)
  - Elevated Cards / Drawers / Tables: `#FFFFFF` (`bg-white`) with `1px solid #E4E4E7` (`border-zinc-200`) hairline borders
  - Primary Ink: `#09090B` (`text-zinc-950`)
  - Secondary Ink: `#52525B` (`text-zinc-600`)
  - Primary Interactive Accent: `#4F46E5` (`indigo-600`)
  - Verified / Escrow / ATS Status Accent: `#059669` (`emerald-600`)
- **Typography**:
  - UI & Headings: `Inter` / `Plus Jakarta Sans` with tight negative tracking (`-0.025em` to `-0.035em` on headings).
  - Telemetry, Trust Scores, SLA Timers, Fees & ATS Receipt IDs: `JetBrains Mono` (`font-mono`).

## 2. Core Page Architecture (5-Tab Shell + Extensible Pattern)
1. **Overview / Landing (`01. Overview`)**:
   - Split hero with cryptographic trust badge, high-contrast CTA pair, 3-column conversion/SLA/escrow strip, and an interactive **Referral Odds & Escrow Estimator**.
   - 3-step **Trust Protocol** strip explaining AI Pre-Screening, Escrow Hold, and ATS Confirmation Receipts.
2. **Referral Marketplace (`02. Marketplace`)**:
   - Live search bar + Department pill filters + Minimum Trust Score threshold selector.
   - High-density Referrer Cards displaying company monogram badge, DKIM/LinkedIn verified checkmark, Trust Score (`0–100`), 3-metric SLA/Screen-Rate/Verified strip, active internal requisitions, skill tags, and escrow fee.
   - **3-Step Escrow Slide-Over Drawer**: Role selection -> High-signal pitch -> Escrow lock confirmation.
3. **AI Skill Match & Screening Studio (`03. AI Screening`)**:
   - Side-by-side Target JD & Candidate Resume inputs with composite match score, skill-level progress bars, and AI pitch guidance.
4. **Dual-Role Command Center (`04. Command Center`)**:
   - Role switcher (`Referrer Console` vs `Candidate Tracker`), 4-card KPI strip, Recharts AreaChart funnel telemetry, and immutable **Cryptographic ATS Audit Ledger**.
5. **Design System (`05. Design System`)**:
   - Click-to-copy HEX/Tailwind tokens and typographic scale reference.

## 3. Rules for Adding New Tabs / Pages in Claude Code
When adding new tabs (e.g., *Referral Bounties*, *Verified Companies Directory*, *Wallet & Payouts*, *Messages / Inbox*, *Profile & Verification*):
1. Register the new tab in the top navigation array (`navTabs`) with a `lucide-react` icon and numbered label (`06. ...`).
2. Match the exact surface grammar: `#FAFAFA` canvas, `#FFFFFF` cards with `border-zinc-200`, `rounded-xl`, `p-5`, and `font-mono` for all numbers, IDs, timestamps, and currency (`₹`).
3. Ensure every new tab respects the responsive mobile-first shell (`max-w-[390px]` mobile / `1440px` desktop) without horizontal overflow.
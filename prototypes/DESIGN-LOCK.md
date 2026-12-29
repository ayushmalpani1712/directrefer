# DirectRefer design lock (tokens v3)

Signed-off source for the port to React. Do not restyle during the port; change the token block first, in all five files, or not at all.

## Tokens
- Colours: canvas `#0a0d12`, surface `#11151c` (sheets only), raised `#181d27` (hover, selected, skeleton), line `#1d232d` (dividers), edge `#2a3240` (control borders), ink `#e8ecf2`, mute `#8f99aa`, brand `#4258b8`, accent `#a3abf0` (focus, progress), warn `#e0a23a`, bad `#ea7f7a`. No gradients, no shadows, no blur.
- Type: Geist 400/500/600. Three levels: heading (20/24 title, 14 section, semibold, tight), body 14/20, meta 12/16 muted. Numbers use tabular figures.
- Radius: 6px controls, 8px sheet, 4px inner, full for avatars and the switch only.
- Spacing: 4px grid. Gutters 16 / 24 / 32px. Container 1024px. Rows 20px vertical. Sections 24 to 48px.
- Controls: one height, 44px phone, 40px desktop. Focus ring 2px accent, 2px offset. Transitions 150ms colour only; sheet enters in 200ms. Reduced motion respected.

## Structure
- Lists are hairline rows on the canvas. No cards around lists. The only elevated surface is the request sheet.
- One filled button per row or screen. Second action is an outline or quiet text on the same baseline.
- Filters are underline tabs. Two-way choices are a segmented control.
- Every screen has default, loading (static skeleton), empty, error and limit-or-paused states.

## Lifecycle
Requested, Accepted, Submitted (asker confirms), Interviewing, Outcome (offer or not selected). Withdrawn and Expired are separate end states; Withdrawn never counts against the referrer. Each row shows one next step for whoever is looking at it.

## Free-plan limits shown in the UI
5 requests a day, monthly capacity per referrer, 14-day expiry, sign-in email cooldown, board opens at 5 confirmed referrers.

import { expect } from '@playwright/test';
import { test } from '../fixtures/test';

/**
 * Talent grid: every candidate card must be the same height (auto-rows-fr +
 * h-full + bottom-pinned actions), regardless of how many skills/reasons it has,
 * and the Invite row must sit the same distance from each card's bottom edge.
 */
test('talent cards are all the same size', async ({ professionalPage: page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/professional/talent', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);

  const metrics = await page.$$eval('.grid.auto-rows-fr > div', (els) =>
    els.map((card) => {
      const r = card.getBoundingClientRect();
      const invite = Array.from(card.querySelectorAll('button')).find((b) =>
        (b.textContent || '').includes('Invite')
      );
      const ir = invite?.getBoundingClientRect();
      return {
        height: Math.round(r.height),
        bottomGap: ir ? Math.round(r.bottom - ir.top) : null,
      };
    })
  );

  expect(metrics.length, 'expected candidate cards in the grid').toBeGreaterThan(1);

  const heights = metrics.map((m) => m.height);
  expect(
    Math.max(...heights) - Math.min(...heights),
    `heights: ${heights.join(', ')}`
  ).toBeLessThanOrEqual(2);

  const gaps = metrics.map((m) => m.bottomGap).filter((g): g is number => g !== null);
  expect(gaps.length).toBe(metrics.length);
  expect(
    Math.max(...gaps) - Math.min(...gaps),
    `invite bottom gaps: ${gaps.join(', ')}`
  ).toBeLessThanOrEqual(2);
});

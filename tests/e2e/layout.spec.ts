import { expect, test } from '@playwright/test'

for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
  test(`bundle fits a ${width}px viewport with usable controls`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    const builder = page.getByRole('region', { name: 'Bundle options' })
    const review = page.getByRole('complementary', { name: 'Your security system' })
    const builderRect = await builder.boundingBox()
    const reviewRect = await review.boundingBox()
    if (!builderRect || !reviewRect) throw new Error('Missing builder or review layout')
    if (width >= 1200)
      expect(reviewRect.x).toBeGreaterThanOrEqual(builderRect.x + builderRect.width)
    else expect(reviewRect.y).toBeGreaterThanOrEqual(builderRect.y + builderRect.height - 1)

    for (const step of ['cameras', 'plan', 'sensors', 'accessories']) {
      const header = page.locator(`#step-trigger-${step}`)
      if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click()
      const metrics = await page.evaluate(() => {
        const cards = Array.from(document.querySelectorAll('article'))
        const rects = cards.map((card) => card.getBoundingClientRect())
        const overlapping = rects.some((rect, index) =>
          rects
            .slice(index + 1)
            .some(
              (other) =>
                rect.left < other.right - 1 &&
                other.left < rect.right - 1 &&
                rect.top < other.bottom - 1 &&
                other.top < rect.bottom - 1,
            ),
        )
        const clipped = cards.some(
          (card) =>
            card.scrollWidth > card.clientWidth + 1 || card.scrollHeight > card.clientHeight + 1,
        )
        const outsidePage = Array.from(document.querySelectorAll('article, button, aside')).some(
          (el) => {
            const rect = el.getBoundingClientRect()
            return (
              rect.width > 0 &&
              (rect.left < -1 || rect.right > document.documentElement.clientWidth + 1)
            )
          },
        )
        return {
          horizontalOverflow:
            document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
          overlapping,
          clipped,
          outsidePage,
        }
      })
      expect(metrics, `${step} at ${width}px`).toEqual({
        horizontalOverflow: false,
        overlapping: false,
        clipped: false,
        outsidePage: false,
      })
    }
    const checkout = review.getByRole('button', { name: /^checkout/i })
    await checkout.click()
    await expect(page.getByRole('dialog')).toBeInViewport()
    await page.keyboard.press('Escape')
  })
}

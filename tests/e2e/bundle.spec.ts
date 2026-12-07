import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'

const camera = 'Wyze Cam v4'
const stepTitles = [
  'Choose your cameras',
  'Choose your plan',
  'Choose your sensors',
  'Add extra protection',
]
const card = (page: Page) => page.getByRole('article', { name: camera, exact: true })
const review = (page: Page) => page.getByRole('complementary', { name: 'Your security system' })
const step = (page: Page, index: number) =>
  page
    .getByRole('button', { name: new RegExp(stepTitles[index], 'i') })
    .filter({ hasNotText: /^Next:/i })
const control = (region: Locator, direction: 'Increase' | 'Decrease', variant: string) =>
  region.getByRole('button', { name: `${direction} ${camera} ${variant} quantity`, exact: true })
const qty = (region: Locator, variant: string) =>
  region.getByLabel(`${camera} ${variant} quantity`, { exact: true })
const color = (page: Page, name: string) => card(page).getByRole('radio', { name, exact: true })

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('fresh bundle opens the camera step and calculates the seeded order', async ({ page }) => {
  await expect(step(page, 0)).toHaveAttribute('aria-expanded', 'true')
  await expect(step(page, 0)).toContainText('2 selected')
  await expect(step(page, 1)).toHaveAttribute('aria-expanded', 'false')
  await expect(qty(card(page), 'White')).toHaveText('1')
  await expect(review(page)).toContainText('$187.89')
  await expect(review(page)).toContainText('Cam Unlimited')
  const errors = await page
    .locator('img')
    .evaluateAll((images) =>
      images
        .filter(
          (image) =>
            !(image as HTMLImageElement).complete || (image as HTMLImageElement).naturalWidth === 0,
        )
        .map((image) => image.getAttribute('src')),
    )
  expect(errors).toEqual([])
})

test('each variant keeps its quantity, review line, and shared product count', async ({ page }) => {
  const product = card(page)
  const summary = review(page)
  await control(product, 'Increase', 'White').click()
  await color(page, 'Black').check()
  await expect(qty(product, 'Black')).toHaveText('0')
  await expect(control(product, 'Decrease', 'Black')).toBeDisabled()
  for (let i = 0; i < 3; i++) await control(product, 'Increase', 'Black').click()
  await expect(qty(summary, 'White')).toHaveText('2')
  await expect(qty(summary, 'Black')).toHaveText('3')
  await expect(step(page, 0)).toContainText('2 selected')
  await expect(summary).toContainText('$299.81')
  await color(page, 'White').check()
  await expect(qty(product, 'White')).toHaveText('2')
  await control(summary, 'Decrease', 'Black').click()
  await color(page, 'Black').check()
  await expect(qty(product, 'Black')).toHaveText('2')
  await control(summary, 'Decrease', 'Black').click()
  await control(product, 'Decrease', 'Black').click()
  await expect(qty(summary, 'Black')).toHaveCount(0)
  await expect(qty(summary, 'White')).toHaveText('2')
  await expect(summary).toContainText('$215.87')
})

test('next buttons visit every step and accordion clicks preserve selections', async ({ page }) => {
  await control(card(page), 'Increase', 'White').click()
  for (let index = 1; index < stepTitles.length; index++) {
    await page.getByRole('button', { name: `Next: ${stepTitles[index]}`, exact: true }).click()
    await expect(step(page, index)).toHaveAttribute('aria-expanded', 'true')
    await expect(step(page, index - 1)).toHaveAttribute('aria-expanded', 'false')
  }
  await page.getByRole('button', { name: 'Review your system' }).click()
  await expect(review(page)).toBeInViewport()
  await step(page, 0).click()
  await expect(qty(card(page), 'White')).toHaveText('2')
  await step(page, 0).click()
  await expect(step(page, 0)).toHaveAttribute('aria-expanded', 'false')
})

test('only an explicit save survives a reload including active color and step', async ({
  page,
}) => {
  await color(page, 'Black').check()
  await control(card(page), 'Increase', 'Black').click()
  await step(page, 2).click()
  await page.getByRole('button', { name: /save my system for later/i }).click()
  await page.reload()
  await expect(step(page, 2)).toHaveAttribute('aria-expanded', 'true')
  await expect(qty(review(page), 'Black')).toHaveText('1')
  await step(page, 0).click()
  await expect(color(page, 'Black')).toBeChecked()
  await control(card(page), 'Increase', 'Black').click()
  await expect(qty(review(page), 'Black')).toHaveText('2')
  await page.reload()
  await expect(step(page, 2)).toHaveAttribute('aria-expanded', 'true')
  await expect(qty(review(page), 'Black')).toHaveText('1')
  await expect(review(page)).toContainText('$215.87')
})

test('recovers a usable seeded bundle after a damaged save', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('security-bundle-builder:v1', '{"version":'))
  await page.reload()
  await expect(qty(card(page), 'White')).toHaveText('1')
  await expect(review(page)).toContainText('$187.89')
})

test('checkout confirms the edited order and restores keyboard focus', async ({ page }) => {
  await control(card(page), 'Increase', 'White').click()
  const checkout = page.getByRole('button', { name: /^checkout/i })
  await checkout.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText(camera)
  await expect(dialog).toContainText('$215.87')
  await expect(dialog).toContainText('$9.99')
  await expect(dialog).toContainText(/prototype/i)
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Tab')
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true)
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(checkout).toBeFocused()
})

test('keyboard opens product details and switches accordion panels', async ({ page }) => {
  const trigger = card(page).getByRole('button', { name: `Learn more about ${camera}` })
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: camera })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  const plan = step(page, 1)
  await plan.focus()
  await page.keyboard.press('Space')
  await expect(plan).toHaveAttribute('aria-expanded', 'true')
})

test('rapid mixed card and review edits preserve totals and unique review lines', async ({
  page,
}) => {
  const product = card(page)
  const summary = review(page)
  for (let i = 0; i < 3; i++) {
    await control(product, 'Increase', 'White').dblclick({ delay: 0 })
    await color(page, 'Black').check()
    await control(product, 'Increase', 'Black').click()
    await color(page, 'White').check()
    await control(summary, 'Decrease', 'White').click()
    await step(page, 1).click()
    await step(page, 0).click()
  }
  await expect(qty(summary, 'White')).toHaveText('4')
  await expect(qty(summary, 'Black')).toHaveText('3')
  await expect(qty(product, 'White')).toHaveText('4')
  await expect(summary).toContainText('$355.77')
})

test('builder and checkout meet automated accessibility checks', async ({ page }) => {
  const scan = () =>
    new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
  for (const screen of ['builder', 'checkout']) {
    if (screen === 'checkout') await page.getByRole('button', { name: /^checkout/i }).click()
    const result = await scan()
    expect(
      result.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })),
    ).toEqual([])
  }
})

test('completes full journey with zero console errors, page errors, or failed requests', async ({
  page,
}) => {
  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  const failedResponses: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (err) => pageErrors.push(err.message))
  page.on('requestfailed', (req) => failedResponses.push(`${req.method()} ${req.url()}`))
  page.on('response', (res) => {
    if (res.status() >= 400) failedResponses.push(`${res.status()} ${res.url()}`)
  })

  await page.goto('/')
  await color(page, 'Gray').check()
  await control(card(page), 'Increase', 'Gray').click()
  await page.getByRole('button', { name: 'Next: Choose your plan', exact: true }).click()
  await page.getByRole('button', { name: 'Next: Choose your sensors', exact: true }).click()
  await page
    .getByRole('button', { name: 'Decrease Wyze Sense Motion Sensor quantity' })
    .first()
    .click()
  await page.getByRole('button', { name: 'Next: Add extra protection', exact: true }).click()
  await page.getByRole('button', { name: /save my system for later/i }).click()
  await page.reload()
  await page.getByRole('button', { name: /^checkout/i }).click()
  await expect(page.getByRole('dialog', { name: 'Your checkout summary' })).toBeVisible()
  await page.keyboard.press('Escape')

  expect(consoleErrors).toEqual([])
  expect(pageErrors).toEqual([])
  expect(failedResponses).toEqual([])
})

test('survives 100 rapid updates across products and variants without state corruption', async ({
  page,
}) => {
  const product = card(page)
  const summary = review(page)

  // 40 increments on Cam v4 White + 30 on Black + 30 decrements on White = net +10 White (11), +30 Black (30)
  await color(page, 'White').check()
  for (let i = 0; i < 40; i++) await control(product, 'Increase', 'White').click()
  await color(page, 'Black').check()
  for (let i = 0; i < 30; i++) await control(product, 'Increase', 'Black').click()
  await color(page, 'White').check()
  for (let i = 0; i < 30; i++) await control(product, 'Decrease', 'White').click()

  await expect(qty(product, 'White')).toHaveText('11')
  await expect(qty(summary, 'White')).toHaveText('11')
  await expect(qty(summary, 'Black')).toHaveText('30')
  await expect(summary.getByTestId('review-cam-v4-white')).toHaveCount(1)
  await expect(summary.getByTestId('review-cam-v4-black')).toHaveCount(1)
  await expect(step(page, 0)).toContainText('2 selected')

  // Expected total: seeded $187.89 (18789) + 10*2798 + 30*2798 = 18789 + 111920 = 130709 ($1,307.09)
  await expect(summary).toContainText('$1,307.09')
})

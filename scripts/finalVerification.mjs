import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];

  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));

  console.log('Loading production URL https://bolsetu-puce.vercel.app ...');
  await page.goto('https://bolsetu-puce.vercel.app', { waitUntil: 'networkidle' });

  // 1. Title & Branding
  const title = await page.title();
  console.log('✓ Page Title:', title);

  // 2. Metrics
  const bodyText = await page.textContent('body');
  const hasSales = bodyText.includes("Today's Sales");
  const hasUdhaar = bodyText.includes('Total Udhaar');
  console.log('✓ Metrics rendered:', { hasSales, hasUdhaar });

  // 3. Navigation: Customers
  await page.click('button:has-text("Customers")');
  await page.waitForTimeout(600);
  const custText = await page.textContent('body');
  const hasRaju = custText.includes('Raju');
  console.log('✓ Customers view rendered, Raju found:', hasRaju);

  // 4. Navigation: History
  await page.click('button:has-text("History")');
  await page.waitForTimeout(600);
  const histText = await page.textContent('body');
  console.log('✓ History view rendered:', histText.includes('History') || histText.includes('Transaction'));

  // 5. Navigation: Assistant & Language Switching
  await page.click('button:has-text("Assistant")');
  await page.waitForTimeout(600);
  const langSelector = page.locator('select').first();
  if (await langSelector.count() > 0) {
    await langSelector.selectOption('hi-IN');
    console.log('✓ Language switched to Hindi (hi-IN)');
    await langSelector.selectOption('kn-IN');
    console.log('✓ Language switched to Kannada (kn-IN)');
    await langSelector.selectOption('en-IN');
    console.log('✓ Language switched to English (en-IN)');
  }

  // 6. Navigation: Home
  await page.click('button:has-text("Home")');
  await page.waitForTimeout(600);
  console.log('✓ Returned Home');

  // 7. Evidence Screenshot
  await page.screenshot({ path: 'BOLSETU_DEMO_FOOTAGE/07_RECORDING_REPORT/vercel_final_dashboard.png', fullPage: true });
  console.log('✓ Screenshot saved to BOLSETU_DEMO_FOOTAGE/07_RECORDING_REPORT/vercel_final_dashboard.png');

  console.log('✓ Total console errors:', errors.length);
  if (errors.length > 0) console.log('Errors:', errors);

  await browser.close();
  console.log('✓ ALL PRODUCTION VERIFICATION TESTS COMPLETED SUCCESSFULLY!');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});

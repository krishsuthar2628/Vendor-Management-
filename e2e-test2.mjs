import { chromium } from '/home/z/.npm-global/lib/node_modules/playwright/index.mjs';

const errors = [];
const results = {};

(async () => {
  // Try with different launch options to access host network
  const browser = await chromium.launch({ 
    headless: true, 
    args: [
      '--no-sandbox', 
      '--disable-gpu', 
      '--disable-dev-shm-usage',
      '--disable-web-security',
      '--disable-features=IsolateOrigins,site-per-process',
    ],
    // Try to use the same Chrome that can access the network
    executablePath: '/home/z/.cache/ms-playwright/chromium-1223/chrome-linux64/chrome'
  });
  
  const context = await browser.newContext({
    // Try different network settings
    bypassCSP: true,
  });
  const page = await context.newPage();
  
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push({ page: page.url(), message: msg.text() });
    }
  });
  page.on('pageerror', err => {
    errors.push({ page: page.url(), message: err.message });
  });
  page.on('requestfailed', req => {
    errors.push({ page: page.url(), message: `Request failed: ${req.url()} - ${req.failure()?.errorText}` });
  });

  // Try multiple addresses
  const urls = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://21.0.22.45:3000',
    'http://0.0.0.0:3000',
  ];
  
  for (const url of urls) {
    try {
      console.log(`Trying ${url}...`);
      const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 10000 });
      console.log(`SUCCESS with ${url}, status: ${resp?.status()}`);
      break;
    } catch (e) {
      console.log(`Failed with ${url}: ${e.message.split('\n')[0]}`);
    }
  }
  
  await browser.close();
})();

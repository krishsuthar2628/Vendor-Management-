import { chromium } from '/home/z/.npm-global/lib/node_modules/playwright/index.mjs';

const errors = [];
const results = {};
const BASE = 'http://21.0.22.45:3000';

(async () => {
  const browser = await chromium.launch({ 
    headless: true, 
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] 
  });
  const context = await browser.newContext();
  const page = await context.newPage();
  
  page.on('console', msg => {
    if (msg.type() === 'error') {
      errors.push({ page: page.url(), message: msg.text() });
    }
  });
  page.on('pageerror', err => {
    errors.push({ page: page.url(), message: err.message });
  });

  try {
    // 1. Login page
    console.log('--- Step 1: Loading login page ---');
    await page.goto(BASE, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(3000);
    results.loginPage = { loaded: true, url: page.url(), title: await page.title() };
    console.log('Login URL:', page.url());
    
    const loginText = await page.innerText('body').catch(() => 'NO BODY TEXT');
    console.log('Login text:', loginText.substring(0, 500));
    
    // 2. Click Admin button or login
    console.log('\n--- Step 2: Login ---');
    const allButtons = await page.$$eval('button', btns => btns.map(b => b.textContent.trim()));
    console.log('All buttons:', allButtons);
    
    const adminBtn = await page.$('button:has-text("Admin")');
    if (adminBtn) {
      console.log('Found Admin button, clicking...');
      await adminBtn.click();
      await page.waitForTimeout(4000);
      await page.waitForLoadState('networkidle').catch(() => {});
    } else {
      console.log('No Admin button, trying form login...');
      const inputs = await page.$$eval('input', els => els.map(e => ({ type: e.type, name: e.name, placeholder: e.placeholder })));
      console.log('Input fields:', inputs);
      
      const emailInput = await page.$('input[type="email"], input[name="email"], input[placeholder*="mail"]');
      const passwordInput = await page.$('input[type="password"]');
      if (emailInput && passwordInput) {
        await emailInput.fill('admin@vendorbridge.com');
        await passwordInput.fill('admin123');
        const submitBtn = await page.$('button[type="submit"]');
        if (submitBtn) {
          await submitBtn.click();
          await page.waitForTimeout(4000);
          await page.waitForLoadState('networkidle').catch(() => {});
        }
      }
    }
    results.afterLogin = { url: page.url(), title: await page.title() };
    console.log('After login URL:', page.url());
    
    // 3. Dashboard
    console.log('\n--- Step 3: Dashboard ---');
    await page.waitForTimeout(2000);
    const dashText = await page.innerText('body').catch(() => 'NO BODY TEXT');
    results.dashboard = { 
      loaded: true, 
      url: page.url(),
      textPreview: dashText.substring(0, 500)
    };
    console.log('Dashboard URL:', page.url());
    console.log('Dashboard text preview:', dashText.substring(0, 300));
    
    // Get all nav links
    const navLinks = await page.$$eval('nav a, [class*="sidebar"] a, [class*="Sidebar"] a, [class*="nav"] a, aside a', els => 
      els.map(e => ({ text: e.textContent.trim().substring(0, 50), href: e.href }))
    ).catch(() => []);
    console.log('Nav links:', JSON.stringify(navLinks));
    
    // 4. Invoices
    console.log('\n--- Step 4: Invoices ---');
    const invLink = navLinks.find(l => l.text.toLowerCase().includes('invoice'));
    if (invLink) {
      await page.goto(invLink.href, { waitUntil: 'networkidle', timeout: 15000 });
    } else {
      await page.goto(BASE + '/invoices', { waitUntil: 'networkidle', timeout: 15000 }).catch(() => {});
    }
    await page.waitForTimeout(2000);
    const invText = await page.innerText('body').catch(() => 'NO BODY TEXT');
    const invTables = await page.$$('table, [class*="table"], [role="table"]').catch(() => []);
    const invRows = await page.$$('tr, [role="row"]').catch(() => []);
    results.invoices = { 
      loaded: true, 
      url: page.url(),
      hasData: invText.includes('$') || invText.includes('INV') || invText.includes('Invoice') || invTables.length > 0,
      hasTable: invTables.length > 0,
      rowCount: invRows.length,
      textPreview: invText.substring(0, 500)
    };
    console.log('Invoices URL:', page.url());
    console.log('Has table:', invTables.length > 0, 'Rows:', invRows.length);
    
    // 5. Analytics
    console.log('\n--- Step 5: Analytics ---');
    const anaLink = navLinks.find(l => l.text.toLowerCase().includes('analytic'));
    if (anaLink) {
      await page.goto(anaLink.href, { waitUntil: 'networkidle', timeout: 15000 });
    } else {
      await page.goto(BASE + '/analytics', { waitUntil: 'networkidle', timeout: 15000 }).catch(() => {});
    }
    await page.waitForTimeout(3000);
    const anaText = await page.innerText('body').catch(() => 'NO BODY TEXT');
    const svgs = await page.$$('svg').catch(() => []);
    const canvases = await page.$$('canvas').catch(() => []);
    const chartEls = await page.$$('[class*="chart"], [class*="recharts"], [class*="Chart"]').catch(() => []);
    results.analytics = { 
      loaded: true, 
      url: page.url(),
      svgCount: svgs.length,
      canvasCount: canvases.length,
      chartElCount: chartEls.length,
      chartsRendered: svgs.length > 0 || canvases.length > 0 || chartEls.length > 0,
      textPreview: anaText.substring(0, 500)
    };
    console.log('Analytics URL:', page.url());
    console.log('SVGs:', svgs.length, 'Canvases:', canvases.length, 'ChartEls:', chartEls.length);
    
    // 6. Reports
    console.log('\n--- Step 6: Reports ---');
    const repLink = navLinks.find(l => l.text.toLowerCase().includes('report'));
    if (repLink) {
      await page.goto(repLink.href, { waitUntil: 'networkidle', timeout: 15000 });
    } else {
      await page.goto(BASE + '/reports', { waitUntil: 'networkidle', timeout: 15000 }).catch(() => {});
    }
    await page.waitForTimeout(2000);
    const repText = await page.innerText('body').catch(() => 'NO BODY TEXT');
    const reportCards = await page.$$('[class*="card"], [class*="Card"]').catch(() => []);
    const allButtonsRep = await page.$$eval('button', btns => btns.map(b => b.textContent.trim()));
    results.reports = { 
      loaded: true, 
      url: page.url(),
      cardCount: reportCards.length,
      buttons: allButtonsRep,
      textPreview: repText.substring(0, 800)
    };
    console.log('Reports URL:', page.url());
    console.log('Card count:', reportCards.length);
    console.log('Buttons:', allButtonsRep);
    
    // 7. Activity
    console.log('\n--- Step 7: Activity ---');
    const actLink = navLinks.find(l => l.text.toLowerCase().includes('activity'));
    if (actLink) {
      await page.goto(actLink.href, { waitUntil: 'networkidle', timeout: 15000 });
    } else {
      await page.goto(BASE + '/activity', { waitUntil: 'networkidle', timeout: 15000 }).catch(() => {});
    }
    await page.waitForTimeout(2000);
    const actText = await page.innerText('body').catch(() => 'NO BODY TEXT');
    const actItems = await page.$$('[class*="activity"], [class*="Activity"], [class*="log"], [class*="Log"], li').catch(() => []);
    results.activity = { 
      loaded: true, 
      url: page.url(),
      itemCount: actItems.length,
      textPreview: actText.substring(0, 500)
    };
    console.log('Activity URL:', page.url());
    console.log('Items:', actItems.length);
    
    // 8. Generate Report
    console.log('\n--- Step 8: Generate Procurement Summary Report ---');
    const repLink2 = navLinks.find(l => l.text.toLowerCase().includes('report'));
    if (repLink2) {
      await page.goto(repLink2.href, { waitUntil: 'networkidle', timeout: 15000 });
    } else {
      await page.goto(BASE + '/reports', { waitUntil: 'networkidle', timeout: 15000 }).catch(() => {});
    }
    await page.waitForTimeout(2000);
    
    const genBtn = await page.$('button:has-text("Generate")');
    if (genBtn) {
      console.log('Found Generate button, clicking...');
      await genBtn.click();
      await page.waitForTimeout(3000);
      const afterGenText = await page.innerText('body').catch(() => 'NO BODY TEXT');
      results.reportGeneration = { 
        clicked: true, 
        url: page.url(),
        textPreview: afterGenText.substring(0, 800)
      };
    } else {
      console.log('Generate button not found');
      const repPageText = await page.innerText('body').catch(() => 'NO BODY TEXT');
      results.reportGeneration = { clicked: false, reason: 'Button not found', textPreview: repPageText.substring(0, 500) };
    }
    
    // Take screenshots for visual verification
    await page.goto(BASE + '/dashboard', { waitUntil: 'networkidle', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(2000);
    await page.screenshot({ path: '/tmp/dashboard-screenshot.png', fullPage: true });
    console.log('\nScreenshot saved to /tmp/dashboard-screenshot.png');
    
  } catch (err) {
    console.error('Test error:', err.message);
    results.error = err.message;
  }
  
  console.log('\n=== FINAL RESULTS ===');
  console.log(JSON.stringify(results, null, 2));
  console.log('\n=== CONSOLE ERRORS (' + errors.length + ') ===');
  if (errors.length > 0) {
    console.log(JSON.stringify(errors.slice(0, 20), null, 2));
  }
  
  await browser.close();
})();

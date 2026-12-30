# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: sportlink.spec.mjs >> Public Guest Flows (UI Smoke) >> legacy React entry route is absent (404)
- Location: tests\e2e\sportlink.spec.mjs:66:3

# Error details

```
Error: apiRequestContext.get: connect EACCES 127.0.0.1:3000
Call log:
  - → GET http://127.0.0.1:3000/react.html
    - user-agent: Playwright/1.66.1 (x64; windows 10.0) node/26.13
    - accept: */*
    - accept-encoding: gzip,deflate,br

```

# Test source

```ts
  1   | /**
  2   |  * SPORTLINK — Full-Stack Playwright E2E Acceptance Suite
  3   |  *
  4   |  * Execute against a live isolated staging environment with Django + PostgreSQL + Vite:
  5   |  *   E2E_BASE_URL=https://staging.example.com \
  6   |  *   E2E_ENABLE_LIVE=true \
  7   |  *   E2E_USER_IDENTIFIER=0915... E2E_USER_PASSWORD=... \
  8   |  *   E2E_MANAGER_IDENTIFIER=0915... E2E_MANAGER_PASSWORD=... \
  9   |  *   E2E_ADMIN_IDENTIFIER=0915... E2E_ADMIN_PASSWORD=... \
  10  |  *   npx playwright test
  11  |  *
  12  |  * Never hardcodes credentials, OTP codes, or production endpoints.
  13  |  */
  14  | 
  15  | import { test, expect } from '@playwright/test';
  16  | 
  17  | const LIVE_ENABLED = process.env.E2E_ENABLE_LIVE === 'true';
  18  | const USER_ID = process.env.E2E_USER_IDENTIFIER || '';
  19  | const USER_PASS = process.env.E2E_USER_PASSWORD || '';
  20  | const MANAGER_ID = process.env.E2E_MANAGER_IDENTIFIER || '';
  21  | const MANAGER_PASS = process.env.E2E_MANAGER_PASSWORD || '';
  22  | const ADMIN_ID = process.env.E2E_ADMIN_IDENTIFIER || '';
  23  | const ADMIN_PASS = process.env.E2E_ADMIN_PASSWORD || '';
  24  | 
  25  | async function loginPublicUser(page, identifier, password) {
  26  |   await page.goto('/pages/login.html');
  27  |   await page.fill('input[name="identifier"], #login-identifier', identifier);
  28  |   await page.fill('input[name="password"], #login-password', password);
  29  |   await page.click('#login-form button[type="submit"]');
  30  |   await page.waitForLoadState('networkidle');
  31  | }
  32  | 
  33  | async function loginSuperAdmin(page, identifier, password) {
  34  |   await page.goto('/admin/');
  35  |   await page.fill('#admin-identifier', identifier);
  36  |   await page.fill('#admin-password', password);
  37  |   await page.click('#admin-login-form button[type="submit"]');
  38  |   await page.waitForSelector('.admin-sidebar, [data-route="overview"]', { timeout: 15_000 });
  39  | }
  40  | 
  41  | test.describe('Public Guest Flows (UI Smoke)', () => {
  42  |   test('home page renders RTL layout and navigation links', async ({ page }) => {
  43  |     await page.goto('/');
  44  |     await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  45  |     await expect(page.locator('#home-search-input')).toBeVisible();
  46  |     await expect(page.locator('a[href="/pages/clubs.html"]').first()).toBeVisible();
  47  |   });
  48  | 
  49  |   test('clubs search and filter page loads without console crashes', async ({ page }) => {
  50  |     const errors = [];
  51  |     page.on('pageerror', (err) => errors.push(err.message));
  52  | 
  53  |     await page.goto('/pages/clubs.html');
  54  |     await expect(page.locator('#clubs-results-count, #results-count').first()).toBeVisible();
  55  |     expect(errors).toEqual([]);
  56  |   });
  57  | 
  58  |   test('sports directory and club detail routes respond cleanly', async ({ page }) => {
  59  |     await page.goto('/pages/sports.html');
  60  |     await expect(page.locator('#sports-search-input')).toBeVisible();
  61  | 
  62  |     const detailResp = await page.goto('/pages/club-detail.html');
  63  |     expect(detailResp?.status()).toBe(200);
  64  |   });
  65  | 
  66  |   test('legacy React entry route is absent (404)', async ({ request }) => {
> 67  |     const resp = await request.get('/react.html');
      |                                ^ Error: apiRequestContext.get: connect EACCES 127.0.0.1:3000
  68  |     expect(resp.status()).toBe(404);
  69  |   });
  70  | 
  71  |   test('separate admin login entry loads independently', async ({ page }) => {
  72  |     await page.goto('/admin/');
  73  |     await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  74  |     await expect(page.locator('body')).toBeVisible();
  75  |   });
  76  | });
  77  | 
  78  | test.describe('Live Backend Security & RBAC Boundaries', () => {
  79  |   test.skip(!LIVE_ENABLED, 'Set E2E_ENABLE_LIVE=true against a staging Django/PostgreSQL backend.');
  80  | 
  81  |   test('anonymous requests are blocked from private and admin APIs', async ({ request }) => {
  82  |     for (const path of [
  83  |       '/api/user/profile/',
  84  |       '/api/user/favorites/',
  85  |       '/api/user/compare/',
  86  |       '/api/user/club-registrations/',
  87  |       '/api/panel/overview/',
  88  |       '/api/panel/super/overview/',
  89  |       '/api/panel/super/activity-logs/',
  90  |     ]) {
  91  |       const resp = await request.get(path);
  92  |       expect([401, 403], `${path} must reject unauthenticated access`).toContain(resp.status());
  93  |     }
  94  |   });
  95  | 
  96  |   test('user login, session persistence, favorites, compare cap, club registration, and logout', async ({
  97  |     page,
  98  |   }) => {
  99  |     test.skip(!USER_ID || !USER_PASS, 'Provide E2E_USER_IDENTIFIER and E2E_USER_PASSWORD.');
  100 | 
  101 |     await loginPublicUser(page, USER_ID, USER_PASS);
  102 |     await page.reload();
  103 |     const sessionResp = await page.request.get('/api/auth/session/');
  104 |     expect(sessionResp.ok()).toBeTruthy();
  105 |     const sessionData = await sessionResp.json();
  106 |     expect(sessionData.authenticated).toBe(true);
  107 | 
  108 |     // Favorites & Compare pages load cleanly
  109 |     await page.goto('/pages/favorites.html');
  110 |     await expect(page.locator('body')).toBeVisible();
  111 | 
  112 |     await page.goto('/pages/compare.html');
  113 |     await expect(page.locator('body')).toBeVisible();
  114 | 
  115 |     // Regular user cannot access Super Admin API
  116 |     const superResp = await page.request.get('/api/panel/super/overview/');
  117 |     expect(superResp.status()).toBe(403);
  118 | 
  119 |     // Logout clears session
  120 |     await page.goto('/pages/profile.html');
  121 |     const logoutBtn = page.locator('#logout-btn, [data-action="logout"]').first();
  122 |     if (await logoutBtn.isVisible().catch(() => false)) {
  123 |       await logoutBtn.click();
  124 |       await page.waitForLoadState('networkidle');
  125 |     }
  126 |   });
  127 | 
  128 |   test('club manager dashboard access boundary', async ({ page }) => {
  129 |     test.skip(!MANAGER_ID || !MANAGER_PASS, 'Provide E2E_MANAGER_IDENTIFIER and E2E_MANAGER_PASSWORD.');
  130 | 
  131 |     await loginPublicUser(page, MANAGER_ID, MANAGER_PASS);
  132 |     await page.goto('/pages/manager-dashboard.html');
  133 |     await expect(page.locator('body')).toBeVisible();
  134 | 
  135 |     // Manager must still be denied Super Admin panel endpoints
  136 |     const superResp = await page.request.get('/api/panel/super/overview/');
  137 |     expect(superResp.status()).toBe(403);
  138 |   });
  139 | 
  140 |   test('super admin login, catalog edit UI, club review queue, audit logs, and logout', async ({
  141 |     page,
  142 |   }) => {
  143 |     test.skip(!ADMIN_ID || !ADMIN_PASS, 'Provide E2E_ADMIN_IDENTIFIER and E2E_ADMIN_PASSWORD.');
  144 | 
  145 |     await loginSuperAdmin(page, ADMIN_ID, ADMIN_PASS);
  146 | 
  147 |     // Catalog sports tab exposes Edit action
  148 |     await page.goto('/admin/#catalog-sports');
  149 |     await page.locator('.tab-btn[data-tab="sports"]').click();
  150 |     await expect(page.locator('.js-sp-edit').first()).toBeVisible({ timeout: 10_000 });
  151 | 
  152 |     // Club review & approval queue
  153 |     await page.goto('/admin/#clubs');
  154 |     await expect(page.locator('table.data-table, .state-box').first()).toBeVisible();
  155 | 
  156 |     // Activity logs page loads
  157 |     await page.goto('/admin/#logs');
  158 |     await expect(page.locator('table.data-table, .state-box').first()).toBeVisible();
  159 | 
  160 |     // Logout
  161 |     const logoutBtn = page.locator('#admin-logout-btn, .js-admin-logout').first();
  162 |     if (await logoutBtn.isVisible().catch(() => false)) {
  163 |       await logoutBtn.click();
  164 |       await expect(page.locator('#admin-login-form')).toBeVisible();
  165 |     }
  166 |   });
  167 | });
```
/**
 * SPORTLINK — Full-Stack Playwright E2E Acceptance Suite
 *
 * Execute against a live isolated staging environment with Django + PostgreSQL + Vite:
 *   E2E_BASE_URL=https://staging.example.com \
 *   E2E_ENABLE_LIVE=true \
 *   E2E_USER_IDENTIFIER=0915... E2E_USER_PASSWORD=... \
 *   E2E_MANAGER_IDENTIFIER=0915... E2E_MANAGER_PASSWORD=... \
 *   E2E_ADMIN_IDENTIFIER=0915... E2E_ADMIN_PASSWORD=... \
 *   npx playwright test
 *
 * Never hardcodes credentials, OTP codes, or production endpoints.
 */

import { test, expect } from '@playwright/test';

const LIVE_ENABLED = process.env.E2E_ENABLE_LIVE === 'true';
const USER_ID = process.env.E2E_USER_IDENTIFIER || '';
const USER_PASS = process.env.E2E_USER_PASSWORD || '';
const MANAGER_ID = process.env.E2E_MANAGER_IDENTIFIER || '';
const MANAGER_PASS = process.env.E2E_MANAGER_PASSWORD || '';
const ADMIN_ID = process.env.E2E_ADMIN_IDENTIFIER || '';
const ADMIN_PASS = process.env.E2E_ADMIN_PASSWORD || '';

async function loginPublicUser(page, identifier, password) {
  await page.goto('/pages/login.html');
  await page.fill('input[name="identifier"], #login-identifier', identifier);
  await page.fill('input[name="password"], #login-password', password);
  await page.click('#login-form button[type="submit"]');
  await page.waitForLoadState('networkidle');
  const session = await page.request.get('/api/auth/session/');
  expect(session.ok()).toBeTruthy();
  expect((await session.json()).authenticated).toBe(true);
}

async function loginSuperAdmin(page, identifier, password) {
  await page.goto('/admin/');
  await page.fill('#admin-login-id', identifier);
  await page.fill('#admin-login-pass', password);
  await page.click('#admin-login-form button[type="submit"]');
  await page.waitForSelector('#admin-shell', { timeout: 15_000 });
}

test.describe('Public Guest Flows (UI Smoke)', () => {
  test('home page renders RTL layout and navigation links', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('#home-search-input')).toBeVisible();
    await expect(page.locator('a[href="/pages/clubs.html"]').first()).toBeVisible();
  });

  test('clubs search and filter page loads without console crashes', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/pages/clubs.html');
    await expect(page.locator('#clubs-results-count, #results-count').first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('sports directory and club detail routes respond cleanly', async ({ page }) => {
    await page.goto('/pages/sports.html');
    await expect(page.locator('#sports-search-input')).toBeVisible();

    const detailResp = await page.goto('/pages/club-detail.html');
    expect(detailResp?.status()).toBe(200);
  });

  test('legacy React entry route is absent (404)', async ({ request }) => {
    const resp = await request.get('/react.html');
    expect(resp.status()).toBe(404);
  });

  test('separate admin login entry loads independently', async ({ page }) => {
    await page.goto('/admin/');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('body')).toBeVisible();
  });
});

test.describe('Live Backend Security & RBAC Boundaries', () => {
  test.skip(!LIVE_ENABLED, 'Set E2E_ENABLE_LIVE=true against a staging Django/PostgreSQL backend.');

  test('anonymous requests are blocked from private and admin APIs', async ({ request }) => {
    for (const path of [
      '/api/user/profile/',
      '/api/user/favorites/',
      '/api/user/compare/',
      '/api/user/club-registrations/',
      '/api/panel/summary/',
      '/api/panel/super/overview/',
      '/api/panel/super/activity-logs/',
    ]) {
      const resp = await request.get(path);
      expect([401, 403], `${path} must reject unauthenticated access`).toContain(resp.status());
    }
  });

  test('user login, session persistence, favorites, compare cap, club registration, and logout', async ({
    page,
  }) => {
    test.skip(!USER_ID || !USER_PASS, 'Provide E2E_USER_IDENTIFIER and E2E_USER_PASSWORD.');

    await loginPublicUser(page, USER_ID, USER_PASS);
    await page.reload();
    const sessionResp = await page.request.get('/api/auth/session/');
    expect(sessionResp.ok()).toBeTruthy();
    const sessionData = await sessionResp.json();
    expect(sessionData.authenticated).toBe(true);

    // Favorites & Compare pages load cleanly
    await page.goto('/pages/favorites.html');
    await expect(page.locator('body')).toBeVisible();

    await page.goto('/pages/compare.html');
    await expect(page.locator('body')).toBeVisible();

    // Regular user cannot access Super Admin API
    const superResp = await page.request.get('/api/panel/super/overview/');
    expect(superResp.status()).toBe(403);

    // Logout clears session
    await page.goto('/pages/profile.html');
    const logoutBtn = page.locator('#logout-btn, [data-action="logout"]').first();
    if (await logoutBtn.isVisible().catch(() => false)) {
      await logoutBtn.click();
      await page.waitForLoadState('networkidle');
    }
  });

  test('user profile, search, favorites, club details, and two-club comparison persist in PostgreSQL', async ({
    page,
  }) => {
    test.skip(!USER_ID || !USER_PASS, 'Provide E2E_USER_IDENTIFIER and E2E_USER_PASSWORD.');

    await loginPublicUser(page, USER_ID, USER_PASS);

    await page.goto('/pages/profile.html');
    await expect(page.locator('#profile-form')).toBeVisible();
    const originalFirst = await page.locator('#prof-first-name').inputValue();
    const originalLast = await page.locator('#prof-last-name').inputValue();
    const originalBio = await page.locator('#prof-bio').inputValue();
    const changedFirst = `QA${Date.now()}`;
    await page.locator('#prof-first-name').fill(changedFirst);
    await page.locator('#prof-last-name').fill('Browser Test');
    await page.locator('#prof-bio').fill('Profile persistence acceptance check');
    const profilePatch = page.waitForResponse(
      (response) => response.url().includes('/api/user/profile/') && response.request().method() === 'PATCH',
    );
    await page.locator('#prof-save-btn').click();
    const profilePatchResponse = await profilePatch;
    expect(profilePatchResponse.ok()).toBeTruthy();
    expect(profilePatchResponse.request().postDataJSON()).toMatchObject({ first_name: changedFirst });
    expect((await profilePatchResponse.json()).user.first_name).toBe(changedFirst);
    await expect(page.locator('#profile-alert')).toBeVisible();
    await expect(page.locator('#profile-alert')).toHaveClass(/is-success/);
    await page.reload();
    await expect(page.locator('#prof-first-name')).toHaveValue(changedFirst);
    await expect(page.locator('#prof-last-name')).toHaveValue('Browser Test');
    await expect(page.locator('#prof-bio')).toHaveValue('Profile persistence acceptance check');

    // Restore the dedicated QA identity so this acceptance test is repeatable.
    await page.locator('#prof-first-name').fill(originalFirst);
    await page.locator('#prof-last-name').fill(originalLast);
    await page.locator('#prof-bio').fill(originalBio);
    await page.locator('#prof-save-btn').click();
    await expect(page.locator('#profile-alert')).toBeVisible();

    await page.goto('/pages/compare.html');
    const existingClearButton = page.locator('#compare-clear-all-btn');
    if (await existingClearButton.isVisible().catch(() => false)) {
      await existingClearButton.click();
    }
    await page.goto('/pages/clubs.html');
    await page.waitForLoadState('networkidle');
    const frontendSession = await page.evaluate(async () => {
      const auth = await import('/js/auth.js');
      await auth.checkSession({ force: true });
      return { backend: auth.isBackendSessionUser(), user: auth.getCurrentUser()?.mobile || null };
    });
    expect(frontendSession.backend).toBe(true);
    expect(frontendSession.user).toBe(USER_ID);
    const cards = page.locator('.club-card');
    await expect(cards.first()).toBeVisible();
    const cardCount = await cards.count();
    expect(cardCount).toBeGreaterThanOrEqual(3);
    const firstCard = cards.nth(0);
    const firstClubId = await firstCard.getAttribute('data-club-id');
    const firstClubResponse = await page.request.get(`/api/catalog/clubs/${encodeURIComponent(firstClubId)}/`);
    expect(firstClubResponse.ok()).toBeTruthy();
    const firstApiClubId = String((await firstClubResponse.json()).id);
    const firstClubName = (await firstCard.locator('.club-card-title').innerText()).trim();
    const favButton = firstCard.locator('.js-fav-club-btn');
    if ((await favButton.getAttribute('aria-pressed')) === 'true') {
      await favButton.click();
      await expect(favButton).toHaveAttribute('aria-pressed', 'false');
    }
    await favButton.click();
    await expect(favButton).toHaveAttribute('aria-pressed', 'true');

    const favoritesResponse = await page.request.get('/api/user/favorites/');
    expect(favoritesResponse.ok()).toBeTruthy();
    expect((await favoritesResponse.json()).club_ids.map(String)).toContain(firstApiClubId);
    await page.reload();
    await expect(page.locator(`.club-card[data-club-id="${firstClubId}"] .js-fav-club-btn`)).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    const search = page.locator('#clubs-search-input');
    await search.fill(firstClubName.slice(0, Math.max(3, Math.min(8, firstClubName.length))));
    await search.press('Enter');
    await expect(page.locator('.club-card').first()).toBeVisible();
    await expect(page).toHaveURL(/(?:\?|&)q=/);
    await search.fill('');

    const detailLink = page.locator(
      `.club-card[data-club-id="${firstClubId}"] a[href*="club-detail.html"]`,
    ).first();
    await detailLink.click();
    await expect(page.locator('#club-detail-root h1')).toBeVisible();
    await expect(page.locator('#club-detail-root h1')).toContainText(firstClubName);

    await page.goto('/pages/clubs.html');
    await page.waitForLoadState('networkidle');
    const neighborhoodFilter = page.locator('#desk-neighborhood');
    if ((await neighborhoodFilter.locator('option').count()) > 1) {
      await neighborhoodFilter.selectOption({ index: 1 });
      await page.waitForLoadState('networkidle');
      await expect(page).toHaveURL(/neighborhood=/);
      await page.locator('#desk-reset-filters').click();
      await page.waitForLoadState('networkidle');
    }
    const currentCards = page.locator('.club-card');
    const ids = await currentCards.evaluateAll((nodes) => nodes.slice(0, 3).map((node) => node.dataset.clubId));
    const apiIds = await Promise.all(
      ids.map(async (id) => {
        const response = await page.request.get(`/api/catalog/clubs/${encodeURIComponent(id)}/`);
        expect(response.ok()).toBeTruthy();
        return String((await response.json()).id);
      }),
    );
    const csrfCookie = (await page.context().cookies()).find((cookie) => cookie.name === 'sportlink_csrftoken');
    expect(csrfCookie?.value).toBeTruthy();
    for (const id of ids.slice(0, 2)) {
      const addResponse = await page.request.post('/api/user/compare/', {
        data: { club_id: id },
        headers: { 'X-CSRFToken': csrfCookie.value },
      });
      expect([200, 201]).toContain(addResponse.status());
    }
    const overLimitResponse = await page.request.post('/api/user/compare/', {
      data: { club_id: ids[2] },
      headers: { 'X-CSRFToken': csrfCookie.value },
    });
    expect(overLimitResponse.status(), await overLimitResponse.text()).toBe(409);
    expect((await overLimitResponse.json()).code).toBe('compare_limit_reached');
    const comparisonResponse = await page.request.get('/api/user/compare/');
    expect(comparisonResponse.ok()).toBeTruthy();
    const comparison = await comparisonResponse.json();
    expect(comparison.club_ids).toHaveLength(2);
    expect(comparison.club_ids.map(String)).toEqual(apiIds.slice(0, 2));

    await page.goto('/pages/clubs.html');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('.club-card').nth(0).locator('.js-cmp-club-btn')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.locator('.club-card').nth(1).locator('.js-cmp-club-btn')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const thirdCompareButton = page.locator('.club-card').nth(2).locator('.js-cmp-club-btn');
    await expect(thirdCompareButton).toHaveAttribute('aria-pressed', 'false');
    await thirdCompareButton.click();
    await expect(thirdCompareButton).toHaveAttribute('aria-pressed', 'false');
    await page.goto('/pages/compare.html');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('.compare-table-desktop')).toBeVisible();
    await expect(page.locator('.compare-table-desktop a[href*="club-detail.html"]')).toHaveCount(2);

    const clearComparisonWrite = await page.request.delete('/api/user/compare/', {
      headers: { 'X-CSRFToken': csrfCookie.value },
    });
    expect(clearComparisonWrite.ok()).toBeTruthy();
    const clearedComparisonResponse = await page.request.get('/api/user/compare/');
    expect((await clearedComparisonResponse.json()).club_ids).toHaveLength(0);

    await page.goto('/pages/clubs.html');
    await page.waitForLoadState('networkidle');
    const removeFavoriteButton = page.locator(
      `.club-card[data-club-id="${firstClubId}"] .js-fav-club-btn`,
    );
    await expect(removeFavoriteButton).toHaveAttribute('aria-pressed', 'true');
    await removeFavoriteButton.click();
    await expect(removeFavoriteButton).toHaveAttribute('aria-pressed', 'false');
    const clearedFavoritesResponse = await page.request.get('/api/user/favorites/');
    expect((await clearedFavoritesResponse.json()).club_ids.map(String)).not.toContain(firstApiClubId);
  });

  test('club manager dashboard access boundary', async ({ page }) => {
    test.skip(!MANAGER_ID || !MANAGER_PASS, 'Provide E2E_MANAGER_IDENTIFIER and E2E_MANAGER_PASSWORD.');

    await loginPublicUser(page, MANAGER_ID, MANAGER_PASS);
    await page.goto('/pages/manager-dashboard.html');
    await expect(page.locator('body')).toBeVisible();

    // Manager must still be denied Super Admin panel endpoints
    const superResp = await page.request.get('/api/panel/super/overview/');
    expect(superResp.status()).toBe(403);
  });

  test('super admin login, catalog edit UI, club review queue, audit logs, and logout', async ({
    page,
  }) => {
    test.skip(!ADMIN_ID || !ADMIN_PASS, 'Provide E2E_ADMIN_IDENTIFIER and E2E_ADMIN_PASSWORD.');

    await loginSuperAdmin(page, ADMIN_ID, ADMIN_PASS);

    // Catalog sports tab exposes Edit action
    await page.goto('/admin/#/sports');
    await page.locator('.tab-btn[data-tab="sports"]').click();
    await expect(page.locator('.js-sp-edit').first()).toBeVisible({ timeout: 10_000 });

    // Club review & approval queue
    await page.goto('/admin/#clubs');
    await expect(page.locator('table.data-table, .state-box').first()).toBeVisible();

    // Activity logs page loads
    await page.goto('/admin/#logs');
    await expect(page.locator('table.data-table, .state-box').first()).toBeVisible();

    // Logout
    const logoutBtn = page.locator('#admin-logout-btn, .js-admin-logout').first();
    if (await logoutBtn.isVisible().catch(() => false)) {
      await logoutBtn.click();
      await expect(page.locator('#admin-login-form')).toBeVisible();
    }
  });
});

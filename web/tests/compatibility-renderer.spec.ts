import {expect, test} from '@playwright/test';
import {clickUi, fact, observeGame, waitRide} from './bevy-ui';

test('starts a solo shift without WebGPU or Ed25519', async ({page}, info) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', entry => {
    if (/Caught rendering error|panicked at|Shader.*error/i.test(entry.text())) errors.push(entry.text());
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'gpu', {value: {requestAdapter: async () => null}});
    Object.defineProperty(AbortSignal, 'timeout', {value: undefined});
    const generateKey = crypto.subtle.generateKey.bind(crypto.subtle);
    Object.defineProperty(crypto.subtle, 'generateKey', {
      value: (algorithm: AlgorithmIdentifier, ...args: unknown[]) =>
        (typeof algorithm === 'string' ? algorithm : algorithm.name) === 'Ed25519'
          ? Promise.reject(new DOMException('Ed25519 is unavailable', 'NotSupportedError'))
          : Reflect.apply(generateKey, crypto.subtle, [algorithm, ...args]),
    });
  });
  await observeGame(page);
  await page.route('**/api/meshes', route => route.fulfill({json: []}));
  await page.route('https://tile.openstreetmap.org/**', route => route.fulfill({
    path: new URL('../../assets/icon.png', import.meta.url).pathname,
    contentType: 'image/png',
  }));
  await page.route('**/api/osm?*', route => {
    const query = new URL(route.request().url()).searchParams;
    return query.get('x') === '0' && query.get('y') === '0' && !query.has('landscape')
      ? route.fulfill({path: new URL('../../fixtures/kreuzberg.json', import.meta.url).pathname, contentType: 'application/json'})
      : route.fulfill({json: {elements: []}});
  });
  await page.route('**/elevation/**', route => route.fulfill({status: 503}));
  await page.goto('/');
  await clickUi(page, 'Play');
  await expect.poll(() => fact(page, 'paket-map-loading')).toMatchObject({ready: true});
  await expect(page.locator('#lobby-map')).toHaveCount(0);
  await clickUi(page, 'Start shift');
  await waitRide(page);
  await expect(page.locator('#bootstrap')).toBeHidden();
  await expect(page.locator('#game')).toHaveAttribute('data-renderer', 'webgl2');
  await expect.poll(() => page.locator('#game').evaluate((canvas: HTMLCanvasElement) => {
    const gl = canvas.getContext('webgl2');
    return gl && !gl.isContextLost() && gl.drawingBufferWidth > 0;
  })).toBe(true);
  expect(await fact(page, 'paket-profile')).toBeUndefined();
  await expect(page.evaluate(() => (globalThis as any).paketMesh
    .connect({lat: 52.4895, lon: 13.3908}).catch((error: Error) => error.message)))
    .resolves.toContain('Ed25519 is unavailable');
  await page.screenshot({path: info.outputPath('webgl-solo-shift.png')});
  expect(errors).toEqual([]);
});

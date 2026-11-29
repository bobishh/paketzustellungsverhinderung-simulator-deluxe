import {expect, test} from '@playwright/test';
import {clickUi, observeGame} from './bevy-ui';

test('waits for the vector basemap before requesting any raster fallback tiles', async ({page}) => {
  await observeGame(page);
  let releaseStyle!: () => void;
  const pending = new Promise<void>(resolve => { releaseStyle = resolve; });
  let rasterRequests = 0;
  await page.route('https://tile.openstreetmap.org/**', route => {
    rasterRequests++;
    return route.abort();
  });
  let requestedStyle = false;
  await page.route('https://tiles.openfreemap.org/styles/fiord', async route => {
    requestedStyle = true;
    await pending;
    await route.fulfill({json:{version:8, sources:{}, layers:[
      {id:'land', type:'background', paint:{'background-color':'#355d65'}},
    ]}});
  });
  await page.route('**/api/meshes', route => route.fulfill({json:[]}));
  try {
    await page.goto('/');
    await clickUi(page, 'Play');
    await expect.poll(() => requestedStyle).toBe(true);
    await expect(page.locator('#lobby-map canvas')).toHaveCount(1);
    await expect(page.locator('#lobby-map')).toBeHidden();
    await expect.poll(() => rasterRequests, {intervals:[250],timeout:750}).toBe(0);
    releaseStyle();
    await expect(page.locator('#lobby-map[data-ready] canvas')).toBeVisible();
    expect(rasterRequests).toBe(0);
  } finally {
    releaseStyle();
  }
});

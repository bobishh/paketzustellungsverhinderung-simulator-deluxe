import {expect, test} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {fact, observeGame, waitRide} from './bevy-ui';

test('the van can drive across the single Friedrichstraße bridge', async ({page}, info) => {
  test.skip(!process.env.PAKET_REAL_GAME, 'Requires WebGPU.');
  await observeGame(page);
  await page.addInitScript(() => {
    addEventListener('paket-map-roads', event => Reflect.set(window, 'paket-map-roads', (event as CustomEvent).detail));
  });
  const bridge = JSON.parse(readFileSync(new URL('../../fixtures/erkner-bridge.json', import.meta.url), 'utf8'));
  await page.route('**/api/osm?*', route => route.fulfill({json: bridge}));
  await page.route('**/elevation/**', route => route.fulfill({status: 503}));
  await page.goto('/?lat=52.42569&lon=13.75108');
  await waitRide(page);
  const roads = () => page.evaluate(() => Reflect.get(window, 'paket-map-roads') as
    {bridge: boolean; motorRoad: boolean; width: number; points: [number, number][]}[]);
  await expect.poll(async () => (await roads())?.filter(road => road.bridge).length).toBe(1);
  const deck = (await roads()).find(road => road.bridge)!;
  expect(deck.motorRoad).toBe(true);
  expect(deck.width).toBeGreaterThan(13);

  await page.locator('#game').focus();
  await page.keyboard.press('v');
  await expect.poll(async () => (await fact(page, 'paket-hud'))?.form).toBe('van');
  const pose = () => fact<{position: [number, number]; altitude: number; heading: number}>(page, 'paket-radar');
  const start = await pose();
  const south = deck.points.reduce((a, b) => a[1] > b[1] ? a : b);
  const north = deck.points.reduce((a, b) => a[1] < b[1] ? a : b);
  const heading = (north[0] - south[0]) * -Math.sin(start.heading)
    + (north[1] - south[1]) * -Math.cos(start.heading);
  const advance = heading > 0 ? 'w' : 's';
  const samples: Awaited<ReturnType<typeof pose>>[] = [];
  await page.keyboard.down(advance);
  try {
    await expect.poll(async () => {
      const sample = await pose();
      samples.push(sample);
      return sample.altitude;
    }, {timeout: 30_000}).toBeGreaterThan(2.5);
    await page.screenshot({path: info.outputPath('erkner-van-on-deck.png')});
    await expect.poll(async () => (await pose()).position[1], {timeout: 30_000}).toBeLessThan(north[1] - 2);
  } finally {
    await page.keyboard.up(advance);
    await info.attach('van poses', {body: JSON.stringify({start, advance, north, south, samples}), contentType: 'application/json'});
  }
});

# Paketzustellungsverhinderung Simulator Deluxe

A 3D courier game where a proper delivery earns zero points. Drive a van, ring
doorbells, and see how many parcels you can misdeliver before your shift ends.
The game builds its streets from OpenStreetMap, so you can play in a real
neighbourhood, including your own.

**[Play in your browser](https://paketzustellungsverhinderung-simulator-deluxe.meta-uber-engineer.dev/)** · [Delivery guide and controls](docs/manual.md)

- **Pick a neighbourhood.** Start in Kreuzberg, Tokyo or one of four other preset districts, or search for a street address.
- **Leave evidence.** Ring the recipient, leave the parcel at the wrong door and photograph it to score. Residents can catch you and dogs can steal unattended boxes during dispatcher challenges.
- **Share a shift.** Couriers on the same shift share delivery stops and a clock. You can also play as a dog and interfere with deliveries.

![A courier carries a parcel beside their van on a Kreuzberg street, with the route and next delivery on screen.](docs/images/kreuzberg-shift.webp)

## Start your first shift

Open the game in a desktop browser with WebGPU or WebGL 2. If WebGPU is
unavailable, the game starts with WebGL 2. You can also use `?renderer=webgl2`
to select it directly. Select **Play**, choose a
neighbourhood and select **Start shift**. Move with **WASD**, use **V** to enter
or leave the van and press **E** beside it to collect the selected parcel.
The HUD shows what to do next. Use **M** for the route map and **F1** for
settings and controls.

To play together, start a shift and use **Share mesh** to copy the invitation
once it is ready. Your friends can paste it into the neighbourhood picker
while the host is online. Sign-in, saved career profiles and shared shifts
require browser support for Ed25519. Solo shifts can start without it.

## Build locally

Install Rust 1.98.0, Node.js 22 and Python 3.11 or newer. From this repository's
root, check out the MetaMesh revision pinned by CI in a sibling directory and
build the browser version.

```sh
git clone https://github.com/bobishh/meta-mesh.git ../mesh
git -C ../mesh checkout "$(awk '/^  MESH_REVISION:/{print $2}' .github/workflows/ci.yml)"
rustup toolchain install 1.98.0 --component rustfmt --target wasm32-unknown-unknown
version=$(python3 -c 'import tomllib; print(next(p["version"] for p in tomllib.load(open("Cargo.lock", "rb"))["package"] if p["name"] == "wasm-bindgen"))')
cargo +1.98.0 install wasm-bindgen-cli --version "$version" --locked
(cd web && npm ci --install-links)
RUSTUP_TOOLCHAIN=1.98.0 ./scripts/build-web.sh
cd web
npm exec -- wrangler dev --port 8788 --inspector-port 9229
```

Open [localhost:8788](http://127.0.0.1:8788). The Worker serves the compressed
WASM and handles map requests. For a native build, run
`cargo +1.98.0 run --locked -p paket-game` from the repository root. Linux
requires the [Bevy system libraries listed in CI](.github/workflows/ci.yml).

## Checks and deployment

From the repository root:

```sh
cargo +1.98.0 fmt -- --check
cargo +1.98.0 test --workspace --locked
cd web
npm run check
npm test
npx playwright install chromium
npm run test:browser
```

The browser tests use the built WASM game. Set `PAKET_TEST_PORT` and
`PAKET_TEST_INSPECTOR` to unused ports if the defaults are taken. For the
relay integration tests, run `npm run test:game`.

[CI](https://github.com/bobishh/paketzustellungsverhinderung-simulator-deluxe/actions/workflows/ci.yml)
publishes a tested `browser-build` artifact. For a public browser release,
prepare the starter caches with `scripts/cache-cities.py` and
`scripts/cache-elevation.py`, build the browser version, then run
`npm exec -- wrangler deploy` from `web/`. See the
[native distribution notes](docs/steam.md) and
[optional analytics configuration](docs/analytics.md).

Map data © OpenStreetMap contributors. The WebGPU picker uses OpenFreeMap
with a raster fallback. The WebGL 2 picker uses OpenStreetMap raster tiles.
Terrain heights come from Mapzen. See [third-party credits](THIRD_PARTY.md).

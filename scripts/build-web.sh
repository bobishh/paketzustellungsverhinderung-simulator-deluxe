#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Each renderer needs its own Bevy shader bindings.
for renderer in webgpu webgl2; do
    directory=game
    if [[ "$renderer" == webgl2 ]]; then directory=game-gl; fi
    "${CARGO:-cargo}" build --locked -p paket-game --profile web-release --target wasm32-unknown-unknown --features "$renderer"
    "${WASM_BINDGEN:-wasm-bindgen}" --target web --remove-name-section --remove-producers-section \
        --out-dir "web/public/$directory" --out-name paket_game \
        "${CARGO_TARGET_DIR:-target}/wasm32-unknown-unknown/web-release/paket-game.wasm"
done
mkdir -p web/public/mesh web/public/assets/fonts web/public/assets/street web/public/osm
cp assets/fonts/FiraMono-Medium.ttf assets/fonts/FiraMono-LICENSE web/public/assets/fonts/
cp assets/fonts/NotoSansJP-Variable.ttf assets/fonts/NotoSansJP-LICENSE web/public/assets/fonts/
cp assets/street/*.glb web/public/assets/street/
mkdir -p web/public/assets
cp assets/audio/* web/public/assets/
mkdir -p web/public/assets/native/audio web/public/assets/landing web/public/assets/branding
cp assets/native/audio/*.png web/public/assets/native/audio/
cp assets/landing/chamissoplatz.png web/public/assets/landing/
cp assets/branding/drehlss-van.png web/public/assets/branding/
cp ../mesh/packages/mesh-transport/transport-wasm/meta_mesh.js ../mesh/packages/mesh-transport/transport-wasm/meta_mesh_bg.wasm web/public/mesh/
# Public OSM geometry for curated starter cities avoids first-load Overpass delays.
python3 - <<'PY'
from pathlib import Path
import json, shutil
for p in Path('cache/osm').glob('*.json'):
    if p.name.startswith(('52.48950_13.39080_', '40.72650_-73.98150_', '-23.55050_-46.68920_', '35.66160_139.66820_', '-33.93350_18.41120_', '-33.88450_151.21330_')):
        source = json.loads(p.read_text())
        folder = Path('web/public/osm-v3' if source.get('paket_features') == 3 or p.name.endswith('_landscape.json') else 'web/public/osm')
        folder.mkdir(exist_ok=True)
        shutil.copy2(p, folder / p.name)
for p in Path('cache/elevation').glob('*.png'):
    x, y = p.stem.split('-')
    folder = Path('web/public/elevation') / x
    folder.mkdir(parents=True, exist_ok=True)
    shutil.copy2(p, folder / (y + '.png'))
PY
(cd web && npm run check && npm run build)
# Workers assets have a 25 MiB per-file limit. Serve the precompressed module at its normal URL.
python3 - <<'PY'
from pathlib import Path
import gzip
for p in Path('web/dist').rglob('*.wasm'):
    if p.stat().st_size > 24*1024*1024:
        out=p.with_suffix('.wasm.gz')
        out.write_bytes(gzip.compress(p.read_bytes(), compresslevel=9, mtime=0))
        if out.stat().st_size > 25*1024*1024: raise RuntimeError('Compressed module exceeds asset limit')
        p.unlink()
PY

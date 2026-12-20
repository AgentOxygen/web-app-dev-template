# three.js

Verified 2026-12-20: `three@0.187.0` + `@types/three@0.187.0` (same version, both pinned).
Headless: WebGL 2, `EXT_color_buffer_float`, `OES_texture_float_linear`, max texture 8192, float
`DataTexture` sampled in a `ShaderMaterial`, 2000-instance `InstancedMesh`: all work.

```bash
docker compose run --rm web npm install -E three@0.187.0 && docker compose run --rm web npm install -E -D @types/three@0.187.0
```

## Setup

```ts
import * as THREE from "three";
import { addIdleCheck } from "../dev/hooks";

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(devicePixelRatio);
el.append(renderer.domElement);

// Render on demand: a frame is drawn only after something asked for one, and only while
// something moves (controls damping, an animation) does it ask again. Idle costs nothing.
let pending = false;
export function requestRender() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    const moving = controls.update(); // OrbitControls with damping returns true while it moves
    renderer.render(scene, camera);
    if (moving || animating()) requestRender();
  });
}
addIdleCheck(() => !pending);
```

Call `requestRender()` from every command that changes what is drawn, and from pointer and
resize handlers.

## Gotchas (from hydroviewer and WildKings)

- **One `WebGLRenderer` for many views.** Chromium keeps about 16 WebGL contexts per page. Draw
  several globes or panels into one canvas with `setViewport` + `setScissor` + `setScissorTest(true)`
  and one camera per cell.
- **Colormaps in the shader.** Keep data in a float texture (`RedFormat`, `FloatType`) and map
  it through a lookup texture (e.g. a 1024-entry baked colormap) in the fragment shader. A year
  step then refills the texture in place; a threshold or range change only sets a uniform.
- **`InstancedMesh` fixes its largest instance count when first drawn.** A change of count
  (a different dot spacing) needs a new geometry.
- **Screenshots without `preserveDrawingBuffer`.** Redraw and read the canvas (`toDataURL`,
  `drawImage`) in the same task, e.g. through a `capture` event the stage handles synchronously.
- **Picking.** Intersect a plain sphere or plane mathematically rather than raycasting dense
  meshes; publish picked objects' screen bounds as entities (`Vector3.project` then to CSS pixels;
  `null` when behind the globe).
- **Typed arrays out of reactive state** (Svelte `$state.raw`, or a plain module variable).
- **Grab-to-rotate**: keep the grabbed point under the pointer, and ease off near the limb where
  a pixel covers a large angle (hydroviewer `grab.ts`).
- `build.chunkSizeWarningLimit: 800` in `vite.config.ts`: three alone is about 530 kB minified.
- Shaders: no `NaN` in data a shader reads; use a fill value or a mask channel.

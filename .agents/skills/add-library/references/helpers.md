# Small helpers (load them on click)

Each is needed by one button, so import it where it is used, `await import("...")`, and it stays
out of the first load. Versions as pinned in hydroviewer (re-check with `pick-version.mjs`).

## html-to-image (PNG of a panel or the whole page)

`html-to-image@1.11.13`. `toPng(node, { pixelRatio: 2, filter })`.

- WebGL canvases come out blank: redraw the canvas, copy it to an `<img>` laid over it in the
  same task, render, then remove the image.
- Leave controls out with a marker attribute (`data-no-shot`) and `filter: (n) => !n.dataset?.noShot`.
- Fill the background yourself (`backgroundColor` from the theme); transparent otherwise.

## gifenc (animated GIF in the browser)

`gifenc@1.0.3`. Quantize one palette from a sample of frames (e.g. 8 spread over the
animation), then `applyPalette` per frame and write only changed pixels.

- Delays are in 1/100 s and browsers slow anything under 20 ms to 100 ms: 25 fps (40 ms) is the
  practical ceiling. Expect several MB for 300 frames at 720 px.
- Show a cancelable progress cover and hold the page still while frames are made.

## zarrita (Zarr v3 over HTTP)

`zarrita@0.7.5` reads Zarr v3 with `bytes` + `gzip` codecs and consolidated metadata.

- Open stores explicitly (`zarr.open.v3`) and once per store; read one chunk per time step.
- Chunk the data for the reads the page makes (a year per chunk for maps; whole series for plots).
- The bucket must allow `Range` and expose `Content-Range`; never rely on `Content-Encoding` for
  chunks (it conflicts with ranges). See the `data-bucket` skill.

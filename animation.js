"use strict";

async function startAnimation() {
  const { cols, rows, fps, intro, ramp, frameCount, seed, data } = window.asciiEyes;
  const packed = Uint8Array.from(atob(data), char => char.charCodeAt(0));
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"));
  const frames = new Uint8Array(await new Response(stream).arrayBuffer());
  const cells = cols * rows;
  if (frames.length !== frameCount * cells) {
    throw new Error("The animation data has the wrong size.");
  }

  const canvas = document.querySelector("#animation");
  const toggle = document.querySelector("#toggle");
  const restart = document.querySelector("#restart");
  const context = canvas.getContext("2d", { alpha: false });
  const cw = 8;
  const ch = 14;
  canvas.width = cols * cw;
  canvas.height = rows * ch;

  const glyphs = document.createElement("canvas");
  glyphs.width = ramp.length * cw;
  glyphs.height = ch;
  const ink = glyphs.getContext("2d");
  ink.font = "13px Consolas, 'Courier New', monospace";
  ink.textBaseline = "middle";
  ink.fillStyle = "#f0dccd";
  for (let i = 1; i < ramp.length; i++) {
    ink.fillText(ramp[i], i * cw, ch / 2);
  }

  const appear = Uint8Array.from(atob(seed), char => char.charCodeAt(0));
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let running = !reducedMotion.matches;
  let elapsed = running ? 0 : intro;
  let lastTick = null;
  let lastFrame = -1;
  let request = 0;

  function draw() {
    const number = Math.floor(elapsed * fps) % frameCount;
    const offset = number * cells;
    const reveal = Math.min(1, elapsed / intro) * 255;
    context.fillStyle = "#050514";
    context.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < cells; i++) {
      const glyph = frames[offset + i];
      if (glyph && appear[i] <= reveal) {
        context.drawImage(glyphs, glyph * cw, 0, cw, ch,
          (i % cols) * cw, Math.floor(i / cols) * ch, cw, ch);
      }
    }
  }

  function tick(timestamp) {
    if (lastTick !== null) {
      elapsed += (timestamp - lastTick) / 1000;
    }
    lastTick = timestamp;
    const timelineFrame = Math.floor(elapsed * fps);
    if (timelineFrame !== lastFrame) {
      draw();
      lastFrame = timelineFrame;
    }
    request = requestAnimationFrame(tick);
  }

  function updatePlayback() {
    toggle.textContent = running ? "Pause" : "Play";
    lastTick = null;
    cancelAnimationFrame(request);
    if (running) {
      request = requestAnimationFrame(tick);
    }
  }

  toggle.addEventListener("click", () => {
    running = !running;
    updatePlayback();
  });
  restart.addEventListener("click", () => {
    elapsed = 0;
    lastFrame = -1;
    running = true;
    draw();
    updatePlayback();
  });
  document.addEventListener("visibilitychange", () => { lastTick = null; });

  draw();
  updatePlayback();
  toggle.disabled = restart.disabled = false;
  document.querySelector("#status").hidden = true;
}

startAnimation().catch(error => {
  console.error(error);
  document.querySelector("#status").textContent = "The animation couldn’t load. Try refreshing.";
});

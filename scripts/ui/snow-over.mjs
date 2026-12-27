/**
 * Bury an element in snow: flakes fall over it while a drift rises from its lower edge.
 * Resolves when nothing is left to see. The element must be positioned.
 * @param {HTMLElement} element
 * @param {number} [duration]  ms
 */
export function snowOver(element, duration = 1300) {
  const canvas = document.createElement("canvas");
  canvas.className = "wf-snow-over";
  const { clientWidth: w, clientHeight: h } = element;
  canvas.width = w;
  canvas.height = h;
  element.append(canvas);
  const ctx = canvas.getContext("2d");
  const flakes = Array.from({ length: Math.round(w * h / 1500) }, () => ({
    x: Math.random() * w * 1.4 - w * 0.4, y: -Math.random() * h * 1.1, r: 1 + Math.random() * 3.2, v: 0.8 + Math.random() * 0.8
  }));
  const phase = Math.random() * 6;
  const crest = (x, k) => h * (1 - 1.12 * k * k * (3 - 2 * k)) + (Math.sin(x / 61 + phase) * 9 + Math.sin(x / 23 + phase * 2) * 4) * Math.min(1, k * 3);

  return new Promise(resolve => {
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / duration);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(246,250,255,.95)";
      for (const f of flakes) {
        const y = f.y + t * h * 2.1 * f.v;
        if (y < -5 || y > h) continue;
        ctx.beginPath();
        ctx.arc(f.x + t * w * 0.35 * f.v, y, f.r, 0, 7);
        ctx.fill();
      }
      const k = Math.max(0, (t - 0.18) / 0.82);
      if (k > 0) {
        const snow = ctx.createLinearGradient(0, crest(0, k) - 12, 0, h);
        snow.addColorStop(0, "#ffffff");
        snow.addColorStop(0.25, "#e6eef8");
        snow.addColorStop(1, "#c3d2e6");
        ctx.fillStyle = snow;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w + 8; x += 8) ctx.lineTo(x, crest(x, k));
        ctx.lineTo(w, h);
        ctx.fill();
      }
      // Frames stop in a hidden tab, so the timer below has the last word.
      if (t < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
    setTimeout(resolve, duration + 300);
  });
}

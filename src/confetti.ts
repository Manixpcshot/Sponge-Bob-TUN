/**
 * Tiny canvas confetti — fired when a medal is unlocked.
 * Particle math is exposed as a pure function for tests.
 */

export interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  spin: number;
  life: number;
}

const COLORS = ['#f9c74f', '#c77dff', '#6ee7f2', '#f472b6', '#22c55e', '#fbbf24', '#818cf8'];

/** Creates a burst of particles from the top-center of a w×h canvas. */
export function createConfettiParticles(
  count: number,
  width: number,
  height: number,
  random: () => number = Math.random,
): ConfettiParticle[] {
  const particles: ConfettiParticle[] = [];
  for (let i = 0; i < count; i++) {
    particles.push({
      x: width * (0.15 + random() * 0.7),
      y: -20 - random() * height * 0.25,
      vx: (random() - 0.5) * 3.2,
      vy: 1.6 + random() * 2.6,
      size: 5 + random() * 7,
      color: COLORS[Math.floor(random() * COLORS.length)] ?? '#f9c74f',
      rotation: random() * Math.PI * 2,
      spin: (random() - 0.5) * 0.25,
      life: 1,
    });
  }
  return particles;
}

/** Launches a short confetti shower over the viewport. */
export function fireConfetti(durationMs = 1800): void {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  canvas.style.cssText =
    'position:fixed;inset:0;pointer-events:none;z-index:95;';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }

  const particles = createConfettiParticles(90, canvas.width, canvas.height);
  const start = performance.now();

  const frame = (now: number) => {
    const elapsed = now - start;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.045; // gravity
      p.rotation += p.spin;
      p.life = Math.max(0, 1 - elapsed / durationMs);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
      ctx.restore();
    }
    if (elapsed < durationMs) {
      requestAnimationFrame(frame);
    } else {
      canvas.remove();
    }
  };
  requestAnimationFrame(frame);
}

import { describe, expect, it } from 'vitest';
import { createConfettiParticles } from '../src/confetti';

describe('confetti particles', () => {
  it('creates the requested number of particles within canvas bounds', () => {
    const particles = createConfettiParticles(40, 1200, 800, () => 0.5);
    expect(particles).toHaveLength(40);
    for (const p of particles) {
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(1200);
      expect(p.y).toBeLessThanOrEqual(0); // starts above the canvas
      expect(p.size).toBeGreaterThan(0);
      expect(p.color).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('particles fall downward with gravity-ready velocities', () => {
    const particles = createConfettiParticles(10, 800, 600, () => 0.25);
    for (const p of particles) {
      expect(p.vy).toBeGreaterThan(0);
    }
  });

  it('is deterministic with a fixed random source', () => {
    const a = createConfettiParticles(8, 500, 400, () => 0.7);
    const b = createConfettiParticles(8, 500, 400, () => 0.7);
    expect(a).toEqual(b);
  });
});

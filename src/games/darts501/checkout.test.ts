import { describe, expect, it } from 'vitest';
import { checkout } from './checkout';

const points = (label: string) =>
  label === 'Bull' ? 50 : /^[DT]/.test(label) ? Number(label.slice(1)) * (label[0] === 'D' ? 2 : 3) : Number(label);

describe('Checkout-Vorschlag', () => {
  it('nennt die üblichen Wege', () => {
    expect(checkout(170, 3, 'double')).toEqual(['T20', 'T20', 'Bull']);
    expect(checkout(100, 3, 'double')).toEqual(['T20', 'D20']);
    expect(checkout(40, 3, 'double')).toEqual(['D20']);
    expect(checkout(56, 2, 'double')).toEqual(['16', 'D20']);
  });

  it('kennt die Reste ohne Finish', () => {
    for (const rest of [1, 159, 162, 163, 165, 166, 168, 169, 171]) expect(checkout(rest, 3, 'double')).toBeNull();
    expect(checkout(170, 2, 'double')).toBeNull();
    expect(checkout(180, 3, 'straight')).toEqual(['T20', 'T20', 'T20']);
    expect(checkout(1, 1, 'straight')).toEqual(['1']);
    expect(checkout(60, 1, 'master')).toEqual(['T20']);
  });

  it('geht immer genau auf und endet auf einem Double', () => {
    for (let rest = 2; rest <= 170; rest++) {
      const way = checkout(rest, 3, 'double');
      if (!way) continue;
      expect(way.reduce((sum, label) => sum + points(label), 0)).toBe(rest);
      expect(way[way.length - 1]).toMatch(/^D|Bull/);
    }
  });
});

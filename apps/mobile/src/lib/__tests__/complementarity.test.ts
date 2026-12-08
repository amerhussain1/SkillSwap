import { hasAnyOverlap, isFullyComplementary } from '../complementarity';

describe('isFullyComplementary', () => {
  it('requires both directions of skill overlap', () => {
    const me = { teaches: ['Python'], learns: ['Guitar'] };
    const other = { teaches: ['Guitar'], learns: ['Python'] };
    expect(isFullyComplementary(me, other)).toBe(true);
  });

  it('is false when only one direction overlaps', () => {
    const me = { teaches: ['Python'], learns: ['Guitar'] };
    const oneWay = { teaches: ['Guitar'], learns: ['Cooking'] };
    expect(isFullyComplementary(me, oneWay)).toBe(false);
    expect(hasAnyOverlap(me, oneWay)).toBe(true);
  });

  it('is false with no overlap at all', () => {
    const me = { teaches: ['Python'], learns: ['Guitar'] };
    const other = { teaches: ['Cooking'], learns: ['Piano'] };
    expect(isFullyComplementary(me, other)).toBe(false);
    expect(hasAnyOverlap(me, other)).toBe(false);
  });

  it('matches skill names case- and whitespace-insensitively', () => {
    const me = { teaches: ['  PYTHON '], learns: ['guitar'] };
    const other = { teaches: ['Guitar'], learns: ['python'] };
    expect(isFullyComplementary(me, other)).toBe(true);
  });
});

import { normalizePhone, formatPhone } from '../phone';
import { isValidPhone, buildWhatsAppUrl } from '@skillswap/shared';

describe('phone handling', () => {
  it('normalizes spaced local input to E.164', () => {
    expect(normalizePhone('+92 300 1234567')).toBe('+923001234567');
    expect(normalizePhone('0300-1234567')).toBe('+03001234567');
    expect(normalizePhone('0092 300 1234567')).toBe('+923001234567');
  });

  it('formats E.164 numbers for display', () => {
    expect(formatPhone('+923001234567')).toBe('+923 001 234 567');
  });

  it('validates E.164 numbers', () => {
    expect(isValidPhone('+923001234567')).toBe(true);
    expect(isValidPhone('03001234567')).toBe(false);
    expect(isValidPhone('+92')).toBe(false);
  });

  it('builds wa.me links only from valid numbers', () => {
    expect(buildWhatsAppUrl('+923001234567')).toBe(
      'https://wa.me/923001234567',
    );
    expect(buildWhatsAppUrl('+923001234567', 'Hi!')).toBe(
      'https://wa.me/923001234567?text=Hi!',
    );
    expect(() => buildWhatsAppUrl('123')).toThrow();
  });
});

import { describe, it, expect, beforeEach } from 'vitest';
import {
  getCurrencyRates, getExchangeRates, setExchangeRate, formatCurrency,
  convertCurrency, updateRate, getBaseCurrency, SUPPORTED_CURRENCIES,
} from '@/lib/currency';

beforeEach(() => { localStorage.clear(); });

describe('Currency — Rates', () => {
  it('getCurrencyRates retourne les taux par défaut', () => {
    const rates = getCurrencyRates();
    expect(rates.length).toBeGreaterThanOrEqual(8);
    expect(rates[0].code).toBe('DZD');
    expect(rates[0].rateToDZD).toBe(1);
  });

  it('getExchangeRates retourne Record<string, number>', () => {
    const rates = getExchangeRates();
    expect(rates.DZD).toBe(1);
    expect(typeof rates.EUR).toBe('number');
    expect(rates.EUR).toBeGreaterThan(0);
  });

  it('setExchangeRate met à jour', () => {
    setExchangeRate('EUR', 150);
    expect(getExchangeRates().EUR).toBe(150);
  });

  it('updateRate retourne le taux mis à jour', () => {
    const r = updateRate('USD', 130);
    expect(r?.rateToDZD).toBe(130);
    expect(r?.code).toBe('USD');
  });

  it('updateRate retourne null pour code inconnu', () => {
    expect(updateRate('XXX', 100)).toBeNull();
  });
});

describe('Currency — Conversion', () => {
  it('convertCurrency de EUR à DZD', () => {
    setExchangeRate('EUR', 145);
    const result = convertCurrency(100, 'EUR', 'DZD');
    expect(result).toBe(14500);
  });

  it('convertCurrency de DZD à EUR', () => {
    setExchangeRate('EUR', 145);
    const result = convertCurrency(14500, 'DZD', 'EUR');
    expect(result).toBeCloseTo(100, 0);
  });

  it('convertCurrency entre deux devises étrangères', () => {
    setExchangeRate('EUR', 145);
    setExchangeRate('USD', 135);
    const result = convertCurrency(100, 'EUR', 'USD');
    expect(result).toBeCloseTo(107.41, 0);
  });
});

describe('Currency — Formatting', () => {
  it('formatCurrency DZD', () => {
    const result = formatCurrency(150000, 'DZD');
    expect(result).toContain('DA');
  });

  it('formatCurrency EUR', () => {
    const result = formatCurrency(1000, 'EUR');
    expect(result).toContain('€');
  });

  it('formatCurrency sans code utilise DZD par défaut', () => {
    const result = formatCurrency(50000);
    expect(result).toContain('DA');
  });
});

describe('Currency — Constants', () => {
  it('SUPPORTED_CURRENCIES contient DZD', () => {
    expect(SUPPORTED_CURRENCIES).toContain('DZD');
  });

  it('getBaseCurrency retourne DZD par défaut', () => {
    expect(getBaseCurrency()).toBe('DZD');
  });
});

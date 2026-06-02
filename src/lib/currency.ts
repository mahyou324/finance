import { localDatabase } from './database';

export interface Currency {
  code: string;
  name: string;
  symbol: string;
  flag?: string;
}

export const SUPPORTED_CURRENCIES = ['DZD', 'EUR', 'USD', 'GBP', 'TND', 'CAD', 'AED', 'SAR'];

export const CURRENCY_CONFIG: Record<string, { name: string; symbol: string; decimals: number }> = {
  DZD: { name: 'Dinar Algérien', symbol: 'DA', decimals: 2 },
  EUR: { name: 'Euro', symbol: '€', decimals: 2 },
  USD: { name: 'Dollar US', symbol: '$', decimals: 2 },
  GBP: { name: 'Livre Sterling', symbol: '£', decimals: 2 },
  TND: { name: 'Dinar Tunisien', symbol: 'DT', decimals: 3 },
  CAD: { name: 'Dollar Canadien', symbol: 'CA$', decimals: 2 },
  AED: { name: 'Dirham Émirats', symbol: 'د.إ', decimals: 2 },
  SAR: { name: 'Riyal Saoudien', symbol: '﷼', decimals: 2 },
};

export interface CurrencyRate {
  code: string;
  label: string;
  symbol: string;
  rateToDZD: number;
  isDefault: boolean;
  updatedAt: string;
}

export interface CurrencySettings {
  defaultCurrency: string;
  decimals: number;
  autoUpdate: boolean;
  lastSync: string | null;
}

const CURRENCY_KEY = 'forsa_currency_rates';
const SETTINGS_KEY = 'forsa_currency_settings';

const DEFAULT_RATES: CurrencyRate[] = [
  { code: 'DZD', label: 'Dinar Algérien', symbol: 'DA', rateToDZD: 1, isDefault: true, updatedAt: new Date().toISOString() },
  { code: 'EUR', label: 'Euro', symbol: '€', rateToDZD: 145.5, isDefault: false, updatedAt: new Date().toISOString() },
  { code: 'USD', label: 'Dollar US', symbol: '$', rateToDZD: 135.2, isDefault: false, updatedAt: new Date().toISOString() },
  { code: 'GBP', label: 'Livre Sterling', symbol: '£', rateToDZD: 170.8, isDefault: false, updatedAt: new Date().toISOString() },
  { code: 'TND', label: 'Dinar Tunisien', symbol: 'DT', rateToDZD: 43.2, isDefault: false, updatedAt: new Date().toISOString() },
  { code: 'CAD', label: 'Dollar Canadien', symbol: 'CA$', rateToDZD: 99.1, isDefault: false, updatedAt: new Date().toISOString() },
  { code: 'AED', label: 'Dirham Émirats', symbol: 'د.إ', rateToDZD: 36.8, isDefault: false, updatedAt: new Date().toISOString() },
  { code: 'SAR', label: 'Riyal Saoudien', symbol: '﷼', rateToDZD: 36.0, isDefault: false, updatedAt: new Date().toISOString() },
];

export function getCurrencyRates(): CurrencyRate[] {
  try { const r = localStorage.getItem(CURRENCY_KEY); return r ? JSON.parse(r) : DEFAULT_RATES; } catch { return DEFAULT_RATES; }
}

function saveRates(rates: CurrencyRate[]): void {
  localStorage.setItem(CURRENCY_KEY, JSON.stringify(rates));
}

export function getCurrencySettings(): CurrencySettings {
  try { const r = localStorage.getItem(SETTINGS_KEY); return r ? JSON.parse(r) : { defaultCurrency: 'DZD', decimals: 2, autoUpdate: false, lastSync: null }; } catch { return { defaultCurrency: 'DZD', decimals: 2, autoUpdate: false, lastSync: null }; }
}

export function saveCurrencySettings(s: CurrencySettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

// Legacy API — for backward compat with existing components

export function getExchangeRates(): Record<string, number> {
  const rates: Record<string, number> = {};
  for (const r of getCurrencyRates()) rates[r.code] = r.rateToDZD;
  return rates;
}

export function setExchangeRate(code: string, rateToDZD: number): void {
  const rates = getCurrencyRates();
  const idx = rates.findIndex(r => r.code === code);
  if (idx === -1) return;
  rates[idx].rateToDZD = rateToDZD;
  rates[idx].updatedAt = new Date().toISOString();
  saveRates(rates);
}

export function formatCurrency(amount: number, code?: string, decimals?: number): string {
  const c = code || getBaseCurrency();
  const cfg = CURRENCY_CONFIG[c];
  const d = decimals ?? cfg?.decimals ?? 2;
  const formatted = new Intl.NumberFormat('fr-DZ', { minimumFractionDigits: d, maximumFractionDigits: d }).format(amount);
  if (!cfg) return `${formatted} ${c}`;
  return c === 'DZD' ? `${formatted} DA` : `${formatted} ${cfg.symbol}`;
}

export function convertCurrency(amount: number, from: string, to: string): number {
  const rates = getExchangeRates();
  const fromRate = rates[from] || 1;
  const toRate = rates[to] || 1;
  return (amount * fromRate) / toRate;
}

export function updateRate(code: string, rateToDZD: number): CurrencyRate | null {
  const rates = getCurrencyRates();
  const idx = rates.findIndex(r => r.code === code);
  if (idx === -1) return null;
  rates[idx].rateToDZD = rateToDZD;
  rates[idx].updatedAt = new Date().toISOString();
  saveRates(rates);
  return rates[idx];
}

export function addCurrency(code: string, label: string, symbol: string, rateToDZD: number): void {
  const rates = getCurrencyRates();
  if (rates.find(r => r.code === code)) throw new Error('Code devise déjà existant');
  rates.push({ code, label, symbol, rateToDZD, isDefault: false, updatedAt: new Date().toISOString() });
  saveRates(rates);
}

export function removeCurrency(code: string): void {
  const rates = getCurrencyRates().filter(r => r.code !== code && !r.isDefault);
  saveRates(rates);
}

export function getBaseCurrency(): string {
  return getCurrencySettings().defaultCurrency;
}

export async function syncRatesFromAPI(): Promise<boolean> {
  try {
    const resp = await fetch('https://api.exchangerate-api.com/v4/latest/DZD');
    if (!resp.ok) throw new Error('API indisponible');
    const data = await resp.json();
    const rates = getCurrencyRates();
    for (const r of rates) {
      if (r.code === 'DZD') continue;
      const apiRate = data.rates[r.code];
      if (apiRate) r.rateToDZD = 1 / apiRate;
      r.updatedAt = new Date().toISOString();
    }
    saveRates(rates);
    const s = getCurrencySettings();
    s.lastSync = new Date().toISOString();
    saveCurrencySettings(s);
    return true;
  } catch { return false; }
}

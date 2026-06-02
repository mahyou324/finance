// Financial calculations utilities for Algerian market
import { TAX_CONFIG } from './config';

// TVA (VAT) calculations
export class TVACalculator {
  static calculateTVA(amountHT: number, rate: number = TAX_CONFIG.tva.standard): number {
    return amountHT * rate;
  }

  static calculateAmountTTC(amountHT: number, rate: number = TAX_CONFIG.tva.standard): number {
    return amountHT + this.calculateTVA(amountHT, rate);
  }

  static calculateAmountHT(amountTTC: number, rate: number = TAX_CONFIG.tva.standard): number {
    return amountTTC / (1 + rate);
  }

  static getTVAFromTTC(amountTTC: number, rate: number = TAX_CONFIG.tva.standard): number {
    const amountHT = this.calculateAmountHT(amountTTC, rate);
    return amountTTC - amountHT;
  }
}

// Financial ratios and analysis
export class FinancialAnalyzer {
  static calculateProfitMargin(revenue: number, costs: number): number {
    if (revenue === 0) return 0;
    return ((revenue - costs) / revenue) * 100;
  }

  static calculateROI(gain: number, investment: number): number {
    if (investment === 0) return 0;
    return ((gain - investment) / investment) * 100;
  }

  static calculateCurrentRatio(currentAssets: number, currentLiabilities: number): number {
    if (currentLiabilities === 0) return 0;
    return currentAssets / currentLiabilities;
  }

  static calculateDebtToEquityRatio(totalDebt: number, totalEquity: number): number {
    if (totalEquity === 0) return 0;
    return totalDebt / totalEquity;
  }

  static calculateWorkingCapital(currentAssets: number, currentLiabilities: number): number {
    return currentAssets - currentLiabilities;
  }

  static calculateBreakEvenPoint(fixedCosts: number, pricePerUnit: number, variableCostPerUnit: number): number {
    const contributionMargin = pricePerUnit - variableCostPerUnit;
    if (contributionMargin <= 0) return 0;
    return fixedCosts / contributionMargin;
  }
}

// Currency and number formatting utilities
export class CurrencyFormatter {
  static formatDZD(amount: number, showCurrency: boolean = true): string {
    const formatted = new Intl.NumberFormat('fr-DZ', {
      style: 'decimal',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
    
    return showCurrency ? `${formatted} DZD` : formatted;
  }

  static formatPercentage(value: number, decimals: number = 2): string {
    return `${value.toFixed(decimals)}%`;
  }

  static parseAmount(value: string): number {
    const cleaned = value.replace(/[^\d,.-]/g, '').replace(',', '.');
    return parseFloat(cleaned) || 0;
  }
}

// Date utilities for financial periods
export class FinancialPeriods {
  static getCurrentFiscalYear(): { start: Date; end: Date } {
    const now = new Date();
    const year = now.getFullYear();
    
    return {
      start: new Date(year, 0, 1),
      end: new Date(year, 11, 31),
    };
  }

  static getQuarter(date: Date): number {
    return Math.floor(date.getMonth() / 3) + 1;
  }

  static getQuarterDates(year: number, quarter: number): { start: Date; end: Date } {
    const startMonth = (quarter - 1) * 3;
    const endMonth = startMonth + 2;
    
    return {
      start: new Date(year, startMonth, 1),
      end: new Date(year, endMonth + 1, 0),
    };
  }

  static getMonthDates(year: number, month: number): { start: Date; end: Date } {
    return {
      start: new Date(year, month - 1, 1),
      end: new Date(year, month, 0),
    };
  }
}

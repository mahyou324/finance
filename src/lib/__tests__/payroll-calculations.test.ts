// Tests complets Paie Algérienne — IRG, CNAS, CACOBATPH
import { describe, it, expect } from 'vitest';

// Import du module de test (les fonctions seront testées via les calculs réels)
// On importe depuis le fichier source
import { calculateIRG, getTaxSummary } from '@/lib/algeria-compliance';
import { TAX_CONFIG } from '@/lib/config';

describe('Paie Algérie — IRG', () => {
  // Barème IRG 2024/2025 annuel — le calculateur annualise puis mensualise
  it('calcul IRG: salaire 0 DA → 0 DA d\'impôt', () => {
    expect(calculateIRG(0)).toBe(0);
  });

  it('calcul IRG: salaire 20000 DA (SNMG, <240k/an) → 0 DA', () => {
    expect(calculateIRG(20000)).toBe(0);
  });

  it('calcul IRG: salaire 25000 DA (300k/an, tranche 23%) → 1150 DA', () => {
    const irg = calculateIRG(25000);
    expect(irg).toBeCloseTo(1150, 0);
  });

  it('calcul IRG: salaire 50000 DA (600k/an, tranches 23%+27%) → 7300 DA', () => {
    const irg = calculateIRG(50000);
    expect(irg).toBeCloseTo(7300, 0);
  });

  it('calcul IRG: salaire 120000 DA (1.44M/an, tranches 23%+27%+30%) → 27400 DA', () => {
    const irg = calculateIRG(120000);
    expect(irg).toBeCloseTo(27400, 0);
  });

  it('calcul IRG: salaire 150000 DA (1.8M/an) → 36400 DA', () => {
    const irg = calculateIRG(150000);
    expect(irg).toBeCloseTo(36400, 0);
  });

  it('calcul IRG: salaire 240000 DA (2.88M/an, tranches 23-33%) → 65800 DA', () => {
    const irg = calculateIRG(240000);
    expect(irg).toBeCloseTo(65800, 0);
  });

  it('calcul IRG: salaire 480000 DA (5.76M/an, tranche 35%) → 148200 DA', () => {
    const irg = calculateIRG(480000);
    expect(irg).toBeCloseTo(148200, 0);
  });

  it('calcul IRG: salaire 1000000 DA (12M/an, tranche 35%) → 330200 DA', () => {
    const irg = calculateIRG(1000000);
    expect(irg).toBeCloseTo(330200, 0);
  });
});

describe('Paie Algérie — CNAS', () => {
  it('taux CNAS employé = 9% (config)', () => {
    expect(TAX_CONFIG.cnas.employee).toBe(0.09);
  });

  it('taux CNAS employeur = 25% (config)', () => {
    expect(TAX_CONFIG.cnas.employer).toBe(0.25);
  });

  it('CNAS employé sur salaire 60000 → 5400 DA', () => {
    const cnas = 60000 * TAX_CONFIG.cnas.employee;
    expect(cnas).toBe(5400);
  });

  it('CNAS employeur sur salaire 60000 → 15000 DA', () => {
    const cnas = 60000 * TAX_CONFIG.cnas.employer;
    expect(cnas).toBe(15000);
  });
});

describe('Paie Algérie — CACOBATPH', () => {
  it('taux CACOBATPH = 1.5% (config)', () => {
    expect(TAX_CONFIG.cacobatph).toBe(0.015);
  });

  it('CACOBATPH sur salaire 60000 → 900 DA', () => {
    const ca = 60000 * TAX_CONFIG.cacobatph;
    expect(ca).toBe(900);
  });
});

describe('Paie Algérie — TVA', () => {
  it('taux TVA standard = 19% (config)', () => {
    expect(TAX_CONFIG.tva.standard).toBe(0.19);
  });

  it('taux TVA réduit = 9% (config)', () => {
    expect(TAX_CONFIG.tva.reduced).toBe(0.09);
  });

  it('TVA 19% sur 100000 HT → 19000', () => {
    const tva = 100000 * TAX_CONFIG.tva.standard;
    expect(tva).toBe(19000);
  });

  it('TTC pour 100000 HT TVA 19% → 119000', () => {
    const ttc = 100000 * (1 + TAX_CONFIG.tva.standard);
    expect(ttc).toBe(119000);
  });

  it('TTC pour 100000 HT TVA 9% → 109000', () => {
    const ttc = 100000 * (1 + TAX_CONFIG.tva.reduced);
    expect(ttc).toBeCloseTo(109000, 2);
  });
});

describe('Paie Algérie — Scénarios complets', () => {
  it('scénario: cadre 80000 DA/mois (960k/an → 23%+27%)', () => {
    const salaire = 80000;
    const irg = calculateIRG(salaire);
    const cnas_emp = salaire * TAX_CONFIG.cnas.employee;
    const cacobatph = salaire * TAX_CONFIG.cacobatph;

    expect(irg).toBeCloseTo(15400, 0);
    expect(cnas_emp).toBe(7200);
    expect(cacobatph).toBe(1200);
  });

  it('scénario: employé 35000 DA/mois (420k/an → 23%)', () => {
    const salaire = 35000;
    const irg = calculateIRG(salaire);
    const cnas_emp = salaire * TAX_CONFIG.cnas.employee;

    expect(irg).toBeCloseTo(3450, 0);
    expect(cnas_emp).toBe(3150);
  });

  it('scénario: salaire minimum 20000 DA', () => {
    const salaire = 20000;
    const irg = calculateIRG(salaire);
    const cnas_emp = salaire * TAX_CONFIG.cnas.employee;
    const net = salaire - irg - cnas_emp;

    expect(irg).toBe(0);
    expect(cnas_emp).toBe(1800);
    expect(net).toBe(18200);
  });
});

describe('TAX_CONFIG integrity', () => {
  it('barème IRG a 6 tranches', () => {
    expect(TAX_CONFIG.irg.brackets).toHaveLength(6);
  });

  it('tranches IRG dans l\'ordre croissant', () => {
    const brackets = TAX_CONFIG.irg.brackets;
    for (let i = 1; i < brackets.length; i++) {
      expect(brackets[i].min).toBeGreaterThanOrEqual(brackets[i-1].max);
    }
  });

  it('dernière tranche IRG va jusqu\'à Infinity', () => {
    const last = TAX_CONFIG.irg.brackets[TAX_CONFIG.irg.brackets.length - 1];
    expect(last.max).toBe(Infinity);
  });

  it('taux IRG ne dépassent pas 35%', () => {
    for (const b of TAX_CONFIG.irg.brackets) {
      expect(b.rate).toBeLessThanOrEqual(0.35);
    }
  });
});

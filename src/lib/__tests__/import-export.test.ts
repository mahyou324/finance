import { describe, it, expect, beforeEach } from 'vitest';
import { parseCSV, getImportConfigs, guessDelimiter } from '@/lib/import-export';

beforeEach(() => { localStorage.clear(); });

describe('Import-Export — CSV Parser', () => {
  it('parseCSV avec virgules', () => {
    const csv = 'name,email,phone\nAlice,alice@test.com,012345\nBob,bob@test.com,067890';
    const lines = parseCSV(csv);
    expect(lines).toHaveLength(3);
    expect(lines[0]).toEqual(['name', 'email', 'phone']);
    expect(lines[1]).toEqual(['Alice', 'alice@test.com', '012345']);
    expect(lines[2]).toEqual(['Bob', 'bob@test.com', '067890']);
  });

  it('parseCSV avec guillemets', () => {
    const csv = 'name,description\nTest,"Description, avec virgule"';
    const lines = parseCSV(csv);
    expect(lines[1][1]).toBe('Description, avec virgule');
  });

  it('parseCSV lignes vides ignorées', () => {
    const csv = 'a,b\n1,2\n\n3,4\n';
    const lines = parseCSV(csv);
    expect(lines).toHaveLength(3);
  });

  it('parseCSV fichier vide retourne []', () => {
    expect(parseCSV('')).toEqual([]);
  });

  it('parseCSV ligne simple', () => {
    expect(parseCSV('a,b,c')).toEqual([['a', 'b', 'c']]);
  });

  it('parseCSV avec retour chariot Windows', () => {
    const lines = parseCSV('col1,col2\r\nval1,val2\r\nval3,val4');
    expect(lines).toHaveLength(3);
  });
});

describe('Import-Export — Config', () => {
  it('getImportConfigs retourne 4 configurations', () => {
    const configs = getImportConfigs();
    expect(configs).toHaveLength(4);
    const tables = configs.map(c => c.table);
    expect(tables).toContain('clients');
    expect(tables).toContain('suppliers');
    expect(tables).toContain('products');
    expect(tables).toContain('employees');
  });

  it('chaque config a requiredFields non vide', () => {
    for (const c of getImportConfigs()) {
      expect(c.requiredFields.length).toBeGreaterThan(0);
    }
  });

  it('guessDelimiter détecte point-virgule', () => {
    expect(guessDelimiter('a;b;c\n1;2;3')).toBe(';');
  });

  it('guessDelimiter détecte virgule', () => {
    expect(guessDelimiter('a,b,c\n1,2,3')).toBe(',');
  });
});

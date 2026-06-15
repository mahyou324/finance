import '@testing-library/jest-dom';

class MockStorage {
  private store = new Map<string, string>();

  getItem(key: string): string | null { return this.store.get(key) ?? null; }
  setItem(key: string, value: string): void { this.store.set(key, value); }
  removeItem(key: string): void { this.store.delete(key); }
  clear(): void { this.store.clear(); }
  get length(): number { return this.store.size; }
  key(index: number): string | null { return [...this.store.keys()][index] ?? null; }
}

const subtleMock = {
  digest: async (_algo: string, data: ArrayBuffer) => {
    const bytes = new Uint8Array(data);
    let hash = 0;
    for (let i = 0; i < bytes.length; i++) {
      hash = ((hash << 5) - hash) + bytes[i];
      hash |= 0;
    }
    const result = new Uint8Array(32);
    new DataView(result.buffer).setUint32(0, hash, true);
    return result.buffer;
  },
  importKey: async (_fmt: string, _key: any, _algo: any, _extractable: boolean, _usages: string[]) => {
    return {} as CryptoKey;
  },
  deriveKey: async (_algo: any, _key: CryptoKey, derivedAlgo: any, _extractable: boolean, _usages: string[]) => {
    return {} as CryptoKey;
  },
  encrypt: async (_algo: any, _key: CryptoKey, data: ArrayBuffer) => {
    return data;
  },
  decrypt: async (_algo: any, _key: CryptoKey, data: ArrayBuffer) => {
    return data;
  },
};

Object.defineProperty(globalThis, 'localStorage', { value: new MockStorage() });
Object.defineProperty(globalThis, 'crypto', {
  value: {
    subtle: subtleMock,
    getRandomValues: (arr: Uint8Array) => { for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256); return arr; },
  },
});

// Note: window.addEventListener/dispatchEvent ne sont PAS stubés ici
// car les tests ErrorBoundary et autres ont besoin du vrai dispatchEvent.
// Les 14 "Unhandled Errors" dans error-boundary.test.tsx sont un artefact
// connu de React 18 + jsdom et n'affectent pas les résultats des tests.

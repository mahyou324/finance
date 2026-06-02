const CHUNK_SIZE = 500;
const CHUNK_INDEX_SUFFIX = '_chunks';

export function getChunkedKey(tableName: string, chunkIndex: number): string {
  return `forsa_finance_${tableName}_chunk_${chunkIndex}`;
}

export function getChunkIndexKey(tableName: string): string {
  return `forsa_finance_${tableName}${CHUNK_INDEX_SUFFIX}`;
}

export function getChunkCount(tableName: string): number {
  try {
    const raw = localStorage.getItem(getChunkIndexKey(tableName));
    return raw ? parseInt(raw, 10) : 0;
  } catch { return 0; }
}

export function readChunkedTable<T>(tableName: string): T[] {
  const count = getChunkCount(tableName);
  if (count === 0) {
    // Legacy: read single key
    try {
      const raw = localStorage.getItem(`forsa_finance_${tableName}`);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }
  const result: T[] = [];
  for (let i = 0; i < count; i++) {
    try {
      const raw = localStorage.getItem(getChunkedKey(tableName, i));
      if (raw) result.push(...JSON.parse(raw));
    } catch { /* skip corrupted chunk */ }
  }
  return result;
}

export function writeChunkedTable<T>(tableName: string, data: T[]): boolean {
  // If data is small, use legacy single key
  if (data.length <= CHUNK_SIZE) {
    for (let i = 0; i < getChunkCount(tableName); i++) {
      localStorage.removeItem(getChunkedKey(tableName, i));
    }
    localStorage.removeItem(getChunkIndexKey(tableName));
    try {
      localStorage.setItem(`forsa_finance_${tableName}`, JSON.stringify(data));
      return true;
    } catch {
      // Single key failed (likely quota), fall back to chunking
      return writeChunkedTableFallback(tableName, data);
    }
  }
  return writeChunkedTableFallback(tableName, data);
}

function writeChunkedTableFallback<T>(tableName: string, data: T[]): boolean {
  // Remove old chunks
  const oldCount = getChunkCount(tableName);
  for (let i = 0; i < oldCount; i++) {
    localStorage.removeItem(getChunkedKey(tableName, i));
  }
  localStorage.removeItem(getChunkIndexKey(tableName));

  // Remove legacy key
  localStorage.removeItem(`forsa_finance_${tableName}`);

  // Write new chunks
  const numChunks = Math.ceil(data.length / CHUNK_SIZE);
  try {
    for (let i = 0; i < numChunks; i++) {
      const chunk = data.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
      localStorage.setItem(getChunkedKey(tableName, i), JSON.stringify(chunk));
    }
    localStorage.setItem(getChunkIndexKey(tableName), numChunks.toString());
    return true;
  } catch (e) {
    console.error('[DB Chunking] Write failed:', e);
    return false;
  }
}

export function clearChunkedTable(tableName: string): void {
  const count = getChunkCount(tableName);
  for (let i = 0; i < count; i++) {
    localStorage.removeItem(getChunkedKey(tableName, i));
  }
  localStorage.removeItem(getChunkIndexKey(tableName));
  localStorage.removeItem(`forsa_finance_${tableName}`);
}

export function getAllChunkedKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && (key.includes('_chunk_') || key.includes(CHUNK_INDEX_SUFFIX))) {
      keys.push(key);
    }
  }
  return keys;
}

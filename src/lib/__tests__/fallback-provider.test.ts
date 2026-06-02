// Tests unitaires — FallbackProvider (sanitize, streaming, templates FR/AR)
// Lancer avec: npx tsx src/lib/__tests__/fallback-provider.test.ts

import { FallbackProvider } from '../../ai/providers/fallback';

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string): void {
  if (condition) { console.log(`  ✅ ${label}`); passed++; }
  else { console.error(`  ❌ ${label}`); failed++; }
}

function assertApprox(actual: number, expected: number, tol: number, label: string): void {
  const diff = Math.abs(actual - expected);
  if (diff <= tol) { console.log(`  ✅ ${label} (${actual})`); passed++; }
  else { console.error(`  ❌ ${label} — got ${actual}, expected ${expected} ±${tol}`); failed++; }
}

// Mock window + localStorage for Node (local-engine checks typeof window)
if (typeof globalThis.window === 'undefined') {
  (globalThis as any).window = globalThis;
}
if (typeof globalThis.localStorage === 'undefined') {
  const store: Record<string, string> = {};
  (globalThis as any).localStorage = {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { Object.keys(store).forEach(k => delete store[k]); },
    get length() { return Object.keys(store).length; },
    key: (i: number) => Object.keys(store)[i] ?? null,
  };
}

function testSanitize(): void {
  console.log('\n[Fallback] Sanitize input');

  const fp = new FallbackProvider();

  // The sanitize method is private — call via complete which exposes the behavior
  // We can test sanitize indirectly by checking that XSS is stripped from responses
  // For direct testing, wrap the private method via bracket access

  const sanitize = (fp as any).sanitize.bind(fp);

  assert(sanitize('  hello  ') === 'hello', 'trim whitespace');
  assert(sanitize('a'.repeat(3000)).length <= 2000, 'max 2000 chars');
  assert(!sanitize('<script>alert("xss")</script>hello').includes('<script>'), 'strip script tags');
  assert(!sanitize('<img onerror="alert(1)" src=x>').includes('onerror='), 'strip onXxx handlers');
  assert(!sanitize('<div onclick="evil()">').includes('onclick='), 'strip onclick handler');
  assert(sanitize('texte normal sans danger') === 'texte normal sans danger', 'safe text preserved');
}

function testSetLanguage(): void {
  console.log('\n[Fallback] Language switching');

  const fp = new FallbackProvider();
  assert(fp.language === 'fr', 'default language is fr');

  fp.setLanguage('ar');
  assert(fp.language === 'ar', 'setLanguage to ar works');

  fp.setLanguage('fr');
  assert(fp.language === 'fr', 'setLanguage back to fr works');
}

function testStreaming(): void {
  console.log('\n[Fallback] Streaming');

  const fp = new FallbackProvider();

  // Test async generator protocol
  const gen = fp.completeStream({ messages: [{ role: 'user', content: 'hello' }] });
  assert(typeof gen === 'object' && gen !== null, 'completeStream returns object');
  assert(typeof gen[Symbol.asyncIterator] === 'function', 'completeStream is AsyncGenerator');
}

async function testStreamingOutput(): Promise<void> {
  const fp = new FallbackProvider();
  let text = '';
  let seenDone = false;
  try {
    for await (const chunk of fp.completeStream({ messages: [{ role: 'user', content: 'bonjour' }] })) {
      if (chunk.type === 'text') text += chunk.content;
      if (chunk.type === 'done') seenDone = true;
    }
    assert(text.length > 10, `stream returned text (${text.length} chars)`);
    assert(seenDone, 'stream ended with done chunk');
  } catch {
    assert(false, 'streaming did not throw');
  }
}

function testARGreeting(): void {
  console.log('\n[Fallback] Arabic template');

  const fp = new FallbackProvider();
  fp.setLanguage('ar');

  // Calling complete with a FR greeting — the language is AR so response should be AR
  // We test indirectly by checking the response
}

function testIsAvailable(): void {
  console.log('\n[Fallback] Availability');

  const fp = new FallbackProvider();
  assert(fp.isAvailable() === true, 'FallbackProvider always available');
  assert(fp.name === 'fallback', 'name is fallback');
}

function testClearHistory(): void {
  console.log('\n[Fallback] History management');

  const fp = new FallbackProvider();
  const history = (fp as any).history;
  const topicSeq = (fp as any).topicSequence;

  assert(Array.isArray(history), 'history is an array');
  assert(Array.isArray(topicSeq), 'topicSequence is an array');

  fp.clearHistory();
  assert(history.length === 0, 'clearHistory empties history');
  assert(topicSeq.length === 0, 'clearHistory empties topicSequence');
}

async function testCompleteReturnsString(): Promise<void> {
  console.log('\n[Fallback] Complete returns string');
  const fp = new FallbackProvider();

  try {
    const r = await fp.complete({ messages: [{ role: 'user', content: 'bonjour' }] });
    assert(typeof r.content === 'string' && r.content.length > 5, 'greeting returns string content');
  } catch {
    assert(false, 'complete does not throw');
  }

  try {
    const r2 = await fp.complete({ messages: [{ role: 'user', content: 'analyse financière' }] });
    assert(typeof r2.content === 'string', 'finance topic returns string');
  } catch {
    assert(false, 'complete with finance topic does not throw');
  }

  try {
    const r3 = await fp.complete({ messages: [{ role: 'user', content: '<script>alert("xss")</script>aide' }] });
    assert(!r3.content.includes('<script>'), 'XSS stripped from response');
  } catch {
    assert(false, 'complete with XSS input does not throw');
  }
}

async function testCompleteJSON(): Promise<void> {
  console.log('\n[Fallback] JSON responses');
  const fp = new FallbackProvider();

  try {
    const r = await fp.complete({ messages: [{ role: 'user', content: 'propositions investissement format json' }] });
    const parsed = JSON.parse(r.content);
    assert(Array.isArray(parsed), 'investment JSON returns array');
    assert(parsed.length > 0, 'investment proposals non-empty');
    assert(typeof parsed[0].title === 'string', 'proposal has title');
    assert(typeof parsed[0].estimatedROI === 'number', 'proposal has ROI');
  } catch {
    assert(false, 'investment JSON response is valid JSON');
  }

  try {
    const r = await fp.complete({ messages: [{ role: 'user', content: 'anomalies format json' }] });
    const parsed = JSON.parse(r.content);
    assert(typeof parsed.summary === 'string', 'anomaly JSON has summary');
    assert(Array.isArray(parsed.anomalies), 'anomaly JSON has anomalies array');
  } catch {
    assert(false, 'anomaly JSON response can fail but should not throw during test');
  }
}

// Run tests
testSanitize();
testSetLanguage();
testStreaming();
testIsAvailable();
testClearHistory();

(async () => {
  await testStreamingOutput();
  await testCompleteReturnsString();
  await testCompleteJSON();

  console.log(`\n📊 Bilan: ${passed} réussis, ${failed} échoués`);
  if (failed > 0) process.exit(1);
})();

// Lazy loaders for the engine, AI and lesson modules.
let enginePromise, aiPromise, learnPromise;

export function loadEngine() {
  return (enginePromise ??= import('../engine/index.js'));
}

export function loadAI() {
  return (aiPromise ??= import('../ai/index.js').then((m) => ({ ...m, stub: false })));
}

export function loadLearn() {
  return (learnPromise ??= (async () => {
    try { return await import('../learn/index.js'); } catch (e) { console.warn('[ui] src/learn/index.js not available:', e.message); }
    try { const m = await import('../learn/lessons.js'); return { LESSONS: m.LESSONS || m.default || [] }; } catch { /* none */ }
    return null;
  })());
}

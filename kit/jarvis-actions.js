// Jarvis verbs for the Hideaway actions contract. Any Hideaway app may call these with act().
//   jarvis.remember {fact}        save a lasting fact about Avy
//   jarvis.forget   {match | id}  delete saved facts containing these words (or one by id)
// Collections: 'jarvis.memory' {fact, source, created_at}, 'jarvis.messages' {role, content, via, actions, created_at}
export async function apply(store, a) {
  const p = a.payload || {};
  if (a.type === 'jarvis.remember') {
    const fact = String(p.fact || '').trim();
    if (!fact) throw new Error('A fact is needed');
    const dupe = (await store.all('jarvis.memory')).find((m) => m.fact.toLowerCase() === fact.toLowerCase());
    if (dupe) return { id: dupe.id, fact: dupe.fact, already: true };
    const m = await store.put('jarvis.memory', { fact: fact.slice(0, 500), source: a.source || 'jarvis', created_at: Date.now() });
    return { id: m.id, fact: m.fact };
  }
  if (a.type === 'jarvis.forget') {
    const all = await store.all('jarvis.memory');
    const q = String(p.match || '').toLowerCase().trim();
    const hits = p.id ? all.filter((m) => m.id === p.id) : q ? all.filter((m) => m.fact.toLowerCase().includes(q)) : [];
    for (const m of hits) await store.del('jarvis.memory', m.id);
    return { forgot: hits.length, facts: hits.map((m) => m.fact) };
  }
  throw new Error('Jarvis does not know ' + a.type);
}

/** A small in-memory stand-in for the parts of Firestore's Admin SDK the routes use. */
type Data = Record<string, unknown>;
type Filter = [field: string, op: string, value: unknown];

export function fakeDb(seed: Record<string, Record<string, Data>> = {}) {
  const store = new Map(Object.entries(seed).map(([c, docs]) => [c, new Map(Object.entries(docs))]));
  const col = (name: string) => store.get(name) ?? store.set(name, new Map()).get(name)!;
  let nextId = 0;

  const ref = (name: string, id = `new-${++nextId}`) => ({
    id,
    get: async () => snap(name, id),
    set: async (d: Data) => { col(name).set(id, d); },
    update: async (d: Data) => { col(name).set(id, { ...col(name).get(id), ...d }); },
    delete: async () => { col(name).delete(id); },
  });
  const snap = (name: string, id: string) => {
    const d = col(name).get(id);
    return { id, exists: !!d, data: () => d, get: (field: string) => d?.[field], ref: ref(name, id) };
  };
  const matches = (d: Data, [field, op, value]: Filter) => {
    if (op === '==') return d[field] === value;
    if (op === 'in') return (value as unknown[]).includes(d[field]);
    if (op === 'array-contains') return Array.isArray(d[field]) && (d[field] as unknown[]).includes(value);
    // Anything else may need a composite index, which would fail on the real database.
    throw new Error(`fakeDb doesn't support ${op}`);
  };
  const query = (name: string, filters: Filter[] = [], max = Infinity) => ({
    where: (f: string, op: string, v: unknown) => query(name, [...filters, [f, op, v]], max),
    limit: (n: number) => query(name, filters, n),
    // Order isn't checked, only that the call is there.
    orderBy: () => query(name, filters, max),
    get: async () => {
      const docs = [...col(name)].filter(([, d]) => filters.every(f => matches(d, f))).slice(0, max)
        .map(([id]) => snap(name, id));
      return { docs, size: docs.length, empty: docs.length === 0 };
    },
  });

  return {
    collection: (name: string) => ({
      ...query(name),
      doc: (id?: string) => ref(name, id),
      add: async (d: Data) => { const r = ref(name); await r.set(d); return r; },
    }),
    batch: () => {
      const work: (() => Promise<void>)[] = [];
      type Ref = ReturnType<typeof ref>;
      return {
        set: (r: Ref, d: Data) => work.push(() => r.set(d)),
        update: (r: Ref, d: Data) => work.push(() => r.update(d)),
        delete: (r: Ref) => work.push(() => r.delete()),
        commit: async () => { for (const w of work) await w(); },
      };
    },
    /** Everything in a collection, by ID. */
    all: (name: string) => Object.fromEntries(col(name)),
  };
}

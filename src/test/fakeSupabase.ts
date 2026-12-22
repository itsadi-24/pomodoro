import { createClient, type SupabaseClient } from '@supabase/supabase-js';

type Row = Record<string, unknown>;

/**
 * The real Supabase client talking to an in-memory stand-in for its REST API: enough of select,
 * upsert and delete for sync, including the 1,000-row cap. `rows` is the "cloud", for tests to read
 * and to edit as another device would.
 */
export function fakeSupabase(maxRows = 1000) {
  const rows: Record<string, Row[]> = { sessions: [], tasks: [], tracks: [], settings: [] };
  const state = { offline: false, user: 'me' as string | null, tokenExpired: false, requests: [] as string[], beforeWrite: undefined as undefined | (() => Promise<void>) };
  const key = (table: string, r: Row) => (table === 'settings' ? String(r.user_id) : `${String(r.user_id)}/${String(r.id)}`);

  const fetchFake = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (state.offline) throw new TypeError('Failed to fetch');
    const url = new URL(String(input instanceof Request ? input.url : input));
    const table = url.pathname.split('/').pop()!;
    const method = init?.method ?? 'GET';
    const q = url.searchParams;
    state.requests.push(`${method} ${table}`);
    const token = new Headers(init?.headers).get('authorization')?.replace('Bearer token-', '');
    if (state.tokenExpired && token === state.user) return Response.json({ message: 'JWT expired' }, { status: 401 });
    // Like the real project: without a sign-in, reads succeed and find nothing.
    const signedIn = token === state.user;
    const matches = (r: Row) => {
      const user = q.get('user_id')?.replace('eq.', '');
      const after = q.get('id')?.match(/^gt\.(.*)$/)?.[1];
      const among = q.get('id')?.match(/^in\.\((.*)\)$/)?.[1].split(',').map((s) => s.replace(/^"|"$/g, ''));
      return signedIn && r.user_id === state.user && (!user || r.user_id === user) && (after === undefined || String(r.id) > after) && (!among || among.includes(String(r.id)));
    };
    if (method === 'GET') {
      const all = rows[table].filter(matches).sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1));
      const columns = q.get('select')!.split(',');
      const page = all
        .slice(0, Math.min(maxRows, Number(q.get('limit') ?? maxRows)))
        .map((r) => Object.fromEntries(columns.map((c) => [c, r[c] ?? null])));
      return new Response(JSON.stringify(page), {
        status: 200,
        headers: { 'content-type': 'application/json', 'content-range': `0-${Math.max(0, page.length - 1)}/${all.length}` },
      });
    }
    await state.beforeWrite?.();
    if (method === 'POST') {
      const body = JSON.parse(String(init!.body)) as Row | Row[];
      for (const r of Array.isArray(body) ? body : [body]) {
        const i = rows[table].findIndex((x) => key(table, x) === key(table, r));
        if (i < 0) rows[table].push(r);
        else rows[table][i] = { ...rows[table][i], ...r };
      }
      return new Response(null, { status: 201 });
    }
    if (method === 'DELETE') {
      rows[table] = rows[table].filter((r) => !matches(r));
      return new Response(null, { status: 204 });
    }
    throw new Error(`Unexpected ${method}`);
  };

  const client: SupabaseClient = createClient('http://fake.local', 'key', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: fetchFake as typeof fetch },
    // PostgREST retries failed reads by default; tests want the failure at once.
    db: { retry: false } as never,
  });
  client.auth.getSession = (async () => ({
    data: { session: state.user ? { access_token: `token-${state.user}`, user: { id: state.user } } : null },
    error: null,
  })) as never;
  return { client, rows, state };
}

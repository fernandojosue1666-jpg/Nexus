// NEXUS: returns short-lived signed URLs for active profile avatars/covers in private Storage.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ALLOWED_ORIGINS = new Set(
  (Deno.env.get('NEXUS_ALLOWED_ORIGINS') ?? '')
    .split(',').map((value) => value.trim()).filter(Boolean),
);
const TRUSTED_PRODUCTION_ORIGINS = new Set([
  'https://nexussciencehub.netlify.app',
]);
const LOCAL_DEV_ORIGIN_RE = /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i;
const STORAGE_PATH_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/[^/]{1,180}$/i;

function isAllowedOrigin(origin: string): boolean {
  if (!origin) return false;
  if (TRUSTED_PRODUCTION_ORIGINS.has(origin)) return true;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  return LOCAL_DEV_ORIGIN_RE.test(origin);
}

function json(status: number, payload: Record<string, unknown>, origin: string) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Vary': 'Origin',
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Max-Age': '600',
    },
  });
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get('origin') ?? '';
  if (!isAllowedOrigin(origin)) {
    return new Response('Origin not allowed', { status: 403, headers: { 'Cache-Control': 'no-store' } });
  }
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Max-Age': '600',
        'Vary': 'Origin',
      },
    });
  }
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' }, origin);
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return json(503, { error: 'server_not_configured' }, origin);

  let body: unknown;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 8192) return json(413, { error: 'payload_too_large' }, origin);
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: 'invalid_json' }, origin);
  }

  const pathsInput = body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>).paths
    : null;
  if (!Array.isArray(pathsInput)) return json(400, { error: 'invalid_request' }, origin);

  const uniquePaths = [...new Set(pathsInput.filter((p): p is string => typeof p === 'string' && STORAGE_PATH_RE.test(p)))].slice(0, 40);
  if (!uniquePaths.length) return json(200, { urls: {} }, origin);

  const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  // Only sign paths that are currently referenced by an active profile.
  const { data: profiles, error: profileLookupError } = await adminClient
    .from('profiles')
    .select('avatar_path, cover_path')
    .or(`avatar_path.in.(${uniquePaths.join(',')}),cover_path.in.(${uniquePaths.join(',')})`);
  if (profileLookupError) {
    console.error('NEXUS profile lookup failed:', profileLookupError.code ?? 'unknown');
    return json(500, { error: 'profile_lookup_failed' }, origin);
  }

  const allowedSet = new Set<string>();
  for (const row of profiles ?? []) {
    if (row.avatar_path && uniquePaths.includes(row.avatar_path)) allowedSet.add(row.avatar_path);
    if (row.cover_path && uniquePaths.includes(row.cover_path)) allowedSet.add(row.cover_path);
  }
  const verifiedPaths = [...allowedSet];
  if (!verifiedPaths.length) return json(200, { urls: {} }, origin);

  const { data: signed, error } = await adminClient.storage
    .from('nexus-profiles')
    .createSignedUrls(verifiedPaths, 3600);
  if (error) return json(500, { error: 'sign_failed' }, origin);

  const urls: Record<string, string> = {};
  for (const item of signed ?? []) {
    if (item.path && item.signedUrl) urls[item.path] = item.signedUrl;
  }
  return json(200, { urls }, origin);
});

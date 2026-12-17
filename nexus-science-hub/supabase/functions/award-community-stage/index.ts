// NEXUS: server-authoritative validation and reward for a community quiz stage.
// Deploy as a Supabase Edge Function. Never put SUPABASE_SERVICE_ROLE_KEY in the browser.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ALLOWED_ORIGINS = new Set(
  (Deno.env.get('NEXUS_ALLOWED_ORIGINS') ?? '')
    .split(',').map((value) => value.trim()).filter(Boolean),
);
const LOCAL_DEV_ORIGIN_RE = /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i;
function isAllowedOrigin(origin: string): boolean {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  return LOCAL_DEV_ORIGIN_RE.test(origin);
}
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 8 * 1024;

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
    return new Response(null, { status: 204, headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Max-Age': '600',
      'Vary': 'Origin',
    }});
  }
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' }, origin);

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
    return json(503, { error: 'server_not_configured' }, origin);
  }
  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return json(413, { error: 'payload_too_large' }, origin);
  }

  const authorization = request.headers.get('authorization') ?? '';
  if (!/^Bearer\s+\S+$/i.test(authorization)) return json(401, { error: 'unauthorized' }, origin);

  let body: unknown;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      return json(413, { error: 'payload_too_large' }, origin);
    }
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: 'invalid_json' }, origin);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json(400, { error: 'invalid_request' }, origin);
  }

  const input = body as Record<string, unknown>;
  const quizId = input.quizId;
  const stageNumber = input.stageNumber;
  const answer = input.answer;
  if (typeof quizId !== 'string' || !UUID_RE.test(quizId) ||
      typeof stageNumber !== 'number' || !Number.isInteger(stageNumber) || ![1, 2, 3].includes(stageNumber)) {
    return json(400, { error: 'invalid_request' }, origin);
  }
  if (stageNumber === 1 ? typeof answer !== 'boolean' :
      (!Number.isInteger(answer) || ![0, 1, 2].includes(answer as number))) {
    return json(400, { error: 'invalid_answer' }, origin);
  }

  // Authenticate with the user's bearer token. Never trust a user_id sent in the body.
  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const accessToken = authorization.replace(/^Bearer\s+/i, '');
  const { data: userData, error: authError } = await userClient.auth.getUser(accessToken);
  if (authError || !userData.user) return json(401, { error: 'unauthorized' }, origin);

  // Only this server-side client can execute the reward RPC.
  const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await adminClient.rpc('complete_community_quiz_stage', {
    p_user_id: userData.user.id,
    p_quiz_id: quizId,
    p_stage_number: stageNumber as number,
    p_answer: answer as boolean | number,
  });
  if (error) {
    // Avoid exposing SQL details or internal stack traces to the browser.
    console.error('NEXUS award RPC failed:', error.code ?? 'unknown');
    return json(500, { error: 'reward_processing_failed' }, origin);
  }
  return json(200, data && typeof data === 'object' ? data as Record<string, unknown> : { success: false }, origin);
});

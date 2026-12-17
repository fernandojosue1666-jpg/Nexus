#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"

for file in "$ROOT"/js/*.js; do
  node --check "$file"
done
node "$ROOT/tests/security-smoke.cjs"

python3 - "$ROOT" <<'PYTEST'
from pathlib import Path
import re, subprocess, sys
root = Path(sys.argv[1])
html = (root / 'index.html').read_text(encoding='utf-8')
# Classic scripts share one global lexical scope. Parse them in page load order
# as a single program as well as checking each file separately.
script_refs = re.findall(r'<script\b[^>]*src="(js/[^"]+)"[^>]*></script>', html, flags=re.I)
combined = '\n'.join((root / ref).read_text(encoding='utf-8') for ref in script_refs)
result = subprocess.run(['node', '--check'], input=combined, text=True, capture_output=True)
if result.returncode:
    print(result.stderr)
    raise SystemExit('Los scripts globales tienen declaraciones incompatibles.')
print('OK: scripts clásicos combinados sin redeclaraciones globales.')
missing = []
for ref in re.findall(r'(?:src|href)="([^"]+)"', html):
    if ref.startswith(('http://', 'https://', 'data:', '#', 'mailto:')):
        continue
    if not (root / ref).is_file():
        missing.append(ref)
if missing:
    print('Referencias locales faltantes:', ', '.join(missing))
    raise SystemExit(1)

client_sources = '\n'.join(p.read_text(encoding='utf-8') for p in (root / 'js').glob('*.js'))
sql1 = (root / 'supabase/001_security_foundation.sql').read_text(encoding='utf-8').lower()
sql2 = (root / 'supabase/002_social_and_rewards.sql').read_text(encoding='utf-8').lower()
sql3 = (root / 'supabase/003_complete_backend_sync.sql').read_text(encoding='utf-8').lower()
edge = (root / 'supabase/functions/award-community-stage/index.ts').read_text(encoding='utf-8')
headers = (root / '_headers').read_text(encoding='utf-8')
checks = {
    'PBKDF2 password hashing': 'PBKDF2' in client_sources,
    'passwordless login bypass removed': "if (!user.pass) { authError(" in client_sources,
    'founder privileges not granted by browser code': 'u.tokens = 999999' not in client_sources and 'fernandojosue1666@gmail.com' not in client_sources,
    'security response headers and CSP present': 'Content-Security-Policy:' in headers and 'X-Frame-Options: DENY' in headers,
    'Supabase RLS enabled in first migration': 'enable row level security' in sql1,
    'quiz answer key stored in a non-public schema': 'private.quiz_stage_answers' in sql2 and 'revoke all on schema private from public, anon, authenticated' in sql2,
    'reward RPC reads private answer key': 'select correct_answer into v_expected from private.quiz_stage_answers' in sql2,
    'startup checks the database catalog required by the frontend': "client.from('ranks_catalog').select('rank').limit(1)" in client_sources and 'create table if not exists public.ranks_catalog' in sql3,
    'Edge Function verifies the bearer token': 'auth.getUser(accessToken)' in edge,
    '3D resource cleanup implemented': 'disposeActiveThreeSimulation' in client_sources and 'renderer.dispose()' in client_sources,
    'security guide present': (root/'SECURITY.md').is_file(),
    'backend setup guide present': (root/'SUPABASE_SETUP.md').is_file(),
}
failed = [name for name, ok in checks.items() if not ok]
for name, ok in checks.items():
    print(('OK: ' if ok else 'FAIL: ') + name)
if failed:
    raise SystemExit(1)
print('OK: sintaxis JavaScript, test de hash, rutas locales y verificaciones estáticas.')
print('AVISO: las migraciones SQL y la Edge Function deben probarse en un proyecto Supabase real antes de producción.')
PYTEST

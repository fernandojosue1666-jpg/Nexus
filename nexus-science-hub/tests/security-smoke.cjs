'use strict';

// Small deterministic smoke tests for the local demonstration password helper.
// This does not replace integration tests against Supabase or the browser UI.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

const projectRoot = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(projectRoot, 'js/08-auth-and-rewards.js'), 'utf8');
const usersSource = fs.readFileSync(path.join(projectRoot, 'js/06-users-and-ranks.js'), 'utf8');
const legacyHashDeclaration = usersSource.match(/const legacyHashPass = [^\n]+;/)?.[0];
assert.ok(legacyHashDeclaration, 'Shared legacy hash helper must exist in the users module');
const start = source.indexOf('const PASSWORD_MIN_LENGTH');
const end = source.indexOf('        function showReset()', start);
assert.ok(start >= 0 && end > start, 'Password helper block must exist');

const context = {
  crypto: webcrypto,
  window: { crypto: webcrypto },
  TextEncoder,
  Uint8Array,
  btoa,
  atob,
  console
};
vm.createContext(context);
vm.runInContext(
  `${legacyHashDeclaration}\n${source.slice(start, end)}\nglobalThis.__passwordApi = { hashPass, verifyPassword, legacyHashPass, PBKDF2_ITERATIONS };`,
  context,
  { timeout: 5000 }
);

(async () => {
  const api = context.__passwordApi;
  const password = 'NEXUS-test-passphrase-2026!';
  const hashA = await api.hashPass(password);
  const hashB = await api.hashPass(password);

  assert.match(hashA, /^pbkdf2-sha256\$310000\$/);
  assert.notEqual(hashA, hashB, 'Each password hash must use a fresh random salt');
  assert.equal((await api.verifyPassword(password, hashA)).ok, true);
  assert.equal((await api.verifyPassword('not-the-password', hashA)).ok, false);
  assert.equal((await api.verifyPassword(password, 'malformed-pbkdf2$hash')).ok, false);

  const legacy = api.legacyHashPass('Old-NEXUS-password');
  const migration = await api.verifyPassword('Old-NEXUS-password', legacy);
  assert.equal(migration.ok, true);
  assert.equal(migration.needsUpgrade, true);
  assert.equal((await api.verifyPassword('incorrect', legacy)).ok, false);

  process.stdout.write('OK: PBKDF2, sal aleatoria, rechazo de contraseñas erróneas y migración de hash legado.\n');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

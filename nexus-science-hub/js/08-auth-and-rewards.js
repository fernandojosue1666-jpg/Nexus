/* Recompensas, recuperación de cuenta y autenticación local. Archivo clásico compartido con el resto de js/*.js; respeta el orden del index.html. */
function awardStage(n) {
            n = Number(n);
            if (!currentUser || !activeArticle || ![1, 2, 3].includes(n)) return 'No se pudo validar el nivel.';
            const stage = activeArticle.stages && activeArticle.stages['stage' + n];
            if (!stage || !Number.isFinite(Number(stage.reward))) return 'El nivel no contiene una recompensa válida.';
            const key = activeArticle.id + '_' + n;
            if (currentUser.done[key]) return 'Ya habías superado este nivel: sin tokens extra.';
            const own = activeArticle.creator && activeArticle.creator === currentUser.email;
            const g = own ? 0 : Math.max(0, Math.round(Number(stage.reward) * rankInfo(currentUser.rank).mult));
            const ctx = { correct: true, fast: Date.now() - (window.stageStartedAt || 0) < 6000, comeback: currentUser.fails >= 3 };
            currentUser.fails = 0; currentUser.done[key] = true; currentUser.tokens += g; currentUser.earned += g;
            saveUserToStorage(); updateUI(); checkAchievements(ctx);
            return g ? `+${g} Tokens añadidos (x${rankInfo(currentUser.rank).mult}).` : 'Eres el autor de este quiz: no genera tokens.';
        }
        function coverHTML(art, locked) {
            const lock = locked ? `<div class="absolute inset-0 bg-space-950/70 backdrop-blur-sm flex flex-col items-center justify-center gap-1"><i class="fa-solid fa-lock text-3xl text-amber-400"></i><span class="text-amber-300 font-extrabold text-sm">${needRank(art) ? RANKS[art.minRank].n : artCost(art) + ' Tokens'}</span></div>` : '';
            const base = art.image ? imgBox(art.image, art.title, 'w-full h-full') : `<div class="relative w-full h-full overflow-hidden">${artInline(art.title)}</div>`;
            return base + lock;
        }
        async function unlockArticle(id) {
            const a = articles.find(x => x && x.id === id);
            if (!currentUser) { openAuthModal('login'); return; }
            if (!a) { showToast('El artículo solicitado no existe.', 'error'); return; }
            if (currentUser.unlocked.includes(id)) { showToast('Este artículo ya está desbloqueado.', 'info'); return; }
            if (needRank(a)) { showToast(`Este artículo requiere el rango ${RANKS[a.minRank].n}. Cómpralo en Rangos & Niveles.`, 'error'); return; }
            if (currentUser.tokens < artCost(a)) { showToast(`Te faltan ${artCost(a) - currentUser.tokens} Tokens para desbloquear este artículo.`, 'error'); return; }
            if (window.pendingUnlock !== id) { window.pendingUnlock = id; setTimeout(() => { window.pendingUnlock = null; }, 4000); showToast(`Pulsa de nuevo para confirmar: ${artCost(a)} Tokens`, 'success'); return; }
            window.pendingUnlock = null;
            if (window.NexusBackend && NexusBackend.isReady()) {
                try {
                    const { data, error } = await NexusBackend.client.rpc('unlock_nexus_article', { p_article_id: id });
                    if (error || !data || !data.success) {
                        showToast('No se pudo desbloquear el artículo en Supabase.', 'error');
                        return;
                    }
                    await NexusBackend.hydrateCurrentUser();
                    updateUI();
                    showToast('¡Artículo desbloqueado!', 'success');
                    NexusBackend.showNewAchievements(data.new_achievements);
                } catch (err) {
                    console.error('NEXUS unlock_nexus_article error:', err);
                    showToast('Error al desbloquear el artículo.', 'error');
                }
                return;
            }
            currentUser.tokens -= artCost(a); currentUser.spent = (currentUser.spent || 0) + artCost(a); currentUser.unlocked.push(id);
            saveUserToStorage(); updateUI(); showToast('¡Artículo desbloqueado!', 'success'); notify('unlock', 'Artículo desbloqueado', a.title); checkAchievements({});
        }
        /* ---- Autenticación local de demostración ----
         * Antes de producción, sustituir este bloque por Supabase Auth.
         * PBKDF2 dificulta ataques offline, pero localStorage sigue siendo editable
         * por el usuario: NO proporciona autenticación real ni autoridad de permisos.
         */
        const PASSWORD_MIN_LENGTH = 12;
        const PASSWORD_MAX_LENGTH = 128;
        const PBKDF2_ITERATIONS = 310000;
        const RESET_PROVIDER_CONFIGURED = false;
        const bytesToBase64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
        const base64ToBytes = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
        // legacyHashPass se define una sola vez en 06-users-and-ranks.js.

        async function hashPass(password) {
            if (!window.crypto || !crypto.subtle) throw new Error('La autenticación local requiere HTTPS o localhost y Web Crypto.');
            const salt = crypto.getRandomValues(new Uint8Array(16));
            const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
            const derived = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS }, material, 256);
            return `pbkdf2-sha256$${PBKDF2_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(derived)}`;
        }

        async function verifyPassword(password, encoded) {
            if (typeof encoded !== 'string' || !encoded) return { ok: false, needsUpgrade: false };
            if (!encoded.startsWith('pbkdf2-sha256$')) {
                return { ok: encoded === legacyHashPass(password), needsUpgrade: encoded === legacyHashPass(password) };
            }
            try {
                const parts = encoded.split('$');
                if (parts.length !== 4 || parts[0] !== 'pbkdf2-sha256') return { ok: false, needsUpgrade: false };
                const iterations = Number(parts[1]);
                if (!Number.isInteger(iterations) || iterations < 100000 || iterations > 1000000) return { ok: false, needsUpgrade: false };
                const salt = base64ToBytes(parts[2]);
                const expected = base64ToBytes(parts[3]);
                if (salt.length !== 16 || expected.length !== 32) return { ok: false, needsUpgrade: false };
                const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
                const actual = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, material, 256));
                let diff = actual.length ^ expected.length;
                for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i];
                return { ok: diff === 0, needsUpgrade: iterations < PBKDF2_ITERATIONS };
            } catch (_) { return { ok: false, needsUpgrade: false }; }
        }

        function showReset() {
            authError('');
            if (window.NexusBackend && NexusBackend.isReady()) {
                document.getElementById('form-login').classList.add('hidden');
                document.getElementById('form-register').classList.add('hidden');
                document.getElementById('form-reset').classList.remove('hidden');
                document.getElementById('reset-step1')?.classList.toggle('hidden', NexusBackend.state.recoveryMode);
                document.getElementById('reset-step2')?.classList.toggle('hidden', !NexusBackend.state.recoveryMode);
                return;
            }
            authError('La recuperación local está deshabilitada por seguridad. Al conectar Supabase Auth podrás recuperar la cuenta mediante un enlace de un solo uso enviado por correo.');
            document.getElementById('form-login').classList.remove('hidden');
            document.getElementById('form-reset').classList.add('hidden');
        }
        function showRecoveryNewPasswordForm() {
            authError('');
            document.getElementById('form-login')?.classList.add('hidden');
            document.getElementById('form-register')?.classList.add('hidden');
            document.getElementById('form-reset')?.classList.remove('hidden');
            document.getElementById('reset-step1')?.classList.add('hidden');
            document.getElementById('reset-step2')?.classList.remove('hidden');
        }
        async function sendResetCode() {
            if (window.NexusBackend && NexusBackend.isReady()) {
                const email = String(document.getElementById('reset-email')?.value || '').trim().toLowerCase();
                if (!/^\S+@\S+\.\S+$/.test(email)) { authError('Escribe un correo válido.'); return; }
                const { error } = await NexusBackend.client.auth.resetPasswordForEmail(email, {
                    redirectTo: window.location.origin + window.location.pathname
                });
                if (error) { authError(error.message || 'No se pudo enviar el enlace de recuperación.'); return; }
                authError('');
                showToast('Enlace de recuperación enviado a tu correo.', 'success');
                switchAuthTab('login');
                return;
            }
            authError('No se generan códigos de recuperación en el navegador. Configura Supabase Auth para enviar enlaces de recuperación verificados desde el servidor.');
        }
        async function confirmReset() {
            if (window.NexusBackend && NexusBackend.isReady() && NexusBackend.state.recoveryMode) {
                const newPass = String(document.getElementById('reset-pass')?.value || '');
                if (newPass.length < PASSWORD_MIN_LENGTH || newPass.length > PASSWORD_MAX_LENGTH) {
                    authError(`La contraseña debe tener entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres.`);
                    return;
                }
                const { error } = await NexusBackend.client.auth.updateUser({ password: newPass });
                if (error) { authError(error.message || 'No se pudo actualizar la contraseña.'); return; }
                NexusBackend.state.recoveryMode = false;
                await NexusBackend.refreshAll();
                closeModal('modal-auth');
                showToast('Contraseña actualizada correctamente.', 'success');
                return;
            }
            authError('No se permite cambiar contraseñas mediante códigos almacenados en este navegador. Usa la recuperación de Supabase Auth cuando esté configurada.');
        }
        function switchAuthTab(tab) {
            authError('');
            const login = tab === 'login';
            document.getElementById('form-login').classList.toggle('hidden', !login);
            document.getElementById('form-register').classList.toggle('hidden', login);
            document.getElementById('form-reset').classList.add('hidden');
            document.getElementById('auth-tab-login').className = `w-1/2 pb-3 text-sm font-bold border-b-2 ${login ? 'border-cyan-400 text-cyan-400' : 'border-transparent text-gray-400'}`;
            document.getElementById('auth-tab-register').className = `w-1/2 pb-3 text-sm font-bold border-b-2 ${login ? 'border-transparent text-gray-400' : 'border-cyan-400 text-cyan-400'}`;
        }
        function openAuthModal(tab = 'login') { document.getElementById('modal-auth').classList.remove('hidden'); switchAuthTab(tab); }
        function authError(msg) { const box = document.getElementById('auth-error'); if (!box) return; box.textContent = msg; box.classList.toggle('hidden', !msg); }

        async function handleLogin(e) {
            if (e && e.preventDefault) e.preventDefault();
            try {
                const email = document.getElementById('login-email').value.trim().toLowerCase();
                const password = document.getElementById('login-pass').value;
                if (!email || !password) { authError('Escribe tu correo y tu contraseña.'); return; }
                if (window.NexusBackend && NexusBackend.isReady()) {
                    const { error } = await NexusBackend.client.auth.signInWithPassword({ email, password });
                    if (error) {
                        if (/email not confirmed/i.test(error.message || '')) {
                            authError('Tu correo aún no está confirmado. Revisa tu bandeja de entrada antes de iniciar sesión.');
                        } else {
                            authError('Correo o contraseña incorrectos.');
                        }
                        return;
                    }
                    await NexusBackend.refreshAll();
                    closeModal('modal-auth');
                    showToast(`¡Bienvenido de nuevo, ${currentUser ? currentUser.name : 'Investigador'}!`, 'success');
                    return;
                }
                const user = getUsers()[email];
                if (!user) { authError('Correo o contraseña incorrectos.'); return; }
                if (!user.pass) { authError('Esta cuenta no tiene credenciales verificables. No se puede crear una contraseña automáticamente; migra la cuenta mediante un proceso de recuperación seguro.'); return; }
                const result = await verifyPassword(password, user.pass);
                if (!result.ok) { authError('Correo o contraseña incorrectos.'); return; }
                if (result.needsUpgrade) user.pass = await hashPass(password);
                currentUser = normalizeUser(user);
                applyFounderProgress(currentUser); // inactivo en modo local; el backend asignará roles verificados.
                saveUserToStorage(); updateUI(); resetNotificationWatch(); closeModal('modal-auth');
                showToast('Sesión local iniciada. Esta cuenta no está protegida frente a modificaciones del navegador.', 'info');
            } catch (err) {
                console.error('NEXUS login failed:', err);
                authError(err && err.message ? err.message : 'No se pudo iniciar sesión.');
            }
        }

        async function handleRegister(e) {
            if (e && e.preventDefault) e.preventDefault();
            try {
                const email = document.getElementById('reg-email').value.trim().toLowerCase();
                const name = document.getElementById('reg-name').value.trim();
                const password = document.getElementById('reg-pass').value;
                if (!name || name.length > 40) { authError('El nombre debe tener entre 1 y 40 caracteres.'); return; }
                if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) { authError('Escribe un correo válido.'); return; }
                if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) { authError(`La contraseña debe tener entre ${PASSWORD_MIN_LENGTH} y ${PASSWORD_MAX_LENGTH} caracteres.`); return; }
                if (window.NexusBackend && NexusBackend.isReady()) {
                    const { data, error } = await NexusBackend.client.auth.signUp({
                        email,
                        password,
                        options: {
                            data: { display_name: name },
                            emailRedirectTo: window.location.origin + window.location.pathname
                        }
                    });
                    if (error) {
                        authError(/already registered/i.test(error.message || '') ? 'Ese correo ya está registrado.' : (error.message || 'No se pudo crear la cuenta.'));
                        return;
                    }
                    if (data && data.session) {
                        await NexusBackend.refreshAll();
                        closeModal('modal-auth');
                        showToast(`¡Bienvenido a NEXUS, ${name}! Cuenta #${currentUser ? currentUser.creationNumber : ''} creada en Supabase.`, 'success');
                    } else {
                        authError('');
                        switchAuthTab('login');
                        showToast('Cuenta creada. Revisa tu correo para confirmar tu cuenta y luego inicia sesión.', 'success');
                    }
                    return;
                }
                const users = getUsers();
                if (users[email]) { authError('Ese correo ya está registrado.'); return; }
                const passwordHash = await hashPass(password);
                // Releer después del hash para reducir carreras entre pestañas. El contador
                // de IDs sigue siendo local y no es globalmente único hasta usar el backend.
                const latestUsers = getUsers();
                if (latestUsers[email]) { authError('No se pudo crear la cuenta con esos datos. Comprueba el correo o inicia sesión.'); return; }
                const creationNumber = reserveCreationNumber(latestUsers);
                currentUser = normalizeUser({ name, email, pass: passwordHash, tokens: 20, earned: 20, creationNumber, createdAt: Date.now() });
                applyFounderProgress(currentUser);
                saveUserToStorage(); updateUI(); resetNotificationWatch(); closeModal('modal-auth');
                showToast('Cuenta local creada. Para protegerla y sincronizarla, conecta Supabase Auth.', 'success');
                notify('info', '¡Bienvenido a Nexus!', 'Recibiste 20 Tokens de bienvenida.');
            } catch (err) {
                console.error('NEXUS registration failed:', err);
                authError(err && err.message ? err.message : 'No se pudo crear la cuenta.');
            }
        }

        async function logout() {
            if (typeof cancelProfileMediaOperations === 'function') cancelProfileMediaOperations();
            if (typeof disposeActiveThreeSimulation === 'function') disposeActiveThreeSimulation();
            if (window.NexusBackend && NexusBackend.isReady()) {
                try { await NexusBackend.client.auth.signOut(); } catch (_) {}
                await NexusBackend.refreshAll();
            } else {
                currentUser = null; store.removeItem('nexus_user_v2');
                updateUI();
            }
            const dropdown = document.getElementById('profile-dropdown');
            if (dropdown) dropdown.classList.add('hidden');
            navigateTo('home'); showToast('Sesión cerrada.', 'info');
        }

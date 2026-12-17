/* Usuarios, numeración, ranking y rangos. Archivo clásico compartido con el resto de js/*.js; respeta el orden del index.html. */
// Numeración de cuentas. En esta versión está guardada en localStorage,
        // por lo que es secuencial en este navegador; para un contador global entre
        // dispositivos se debe usar una base de datos central en el servidor.
        const ACCOUNT_COUNTER_KEY = 'nexus_next_account_number';
        function ensureCreationNumbers(users) {
            const entries = Object.entries(users || {});
            const used = new Set([1]); // #1 queda reservado para asignación administrativa verificada en backend.
            const pending = [];
            let maxNumber = 1;
            entries.forEach(([email, user], index) => {
                if (!user || typeof user !== 'object' || Array.isArray(user)) return;
                const number = Number(user.creationNumber);
                if (Number.isSafeInteger(number) && number >= 2 && !used.has(number)) {
                    used.add(number);
                    maxNumber = Math.max(maxNumber, number);
                } else {
                    pending.push({ user, index });
                }
            });

            const storedNext = Number.parseInt(store.getItem(ACCOUNT_COUNTER_KEY) || '2', 10);
            let next = Math.max(2, Number.isSafeInteger(storedNext) ? storedNext : 2, maxNumber + 1);
            // Las cuentas antiguas sin número reciben uno siguiendo el orden conservado.
            pending.sort((a, b) => a.index - b.index).forEach(({ user }) => {
                user.creationNumber = next;
                used.add(next);
                maxNumber = next;
                next += 1;
            });

            const nextCounter = String(Math.max(next, maxNumber + 1, 2));
            if (store.getItem(ACCOUNT_COUNTER_KEY) !== nextCounter) store.setItem(ACCOUNT_COUNTER_KEY, nextCounter);
            // Solo persiste una migración real; las lecturas habituales no escriben en disco.
            if (pending.length) store.setItem('nexus_users', JSON.stringify(users || {}));
            return users || {};
        }
        function reserveCreationNumber(users) {
            const numbers = Object.values(users || {}).map(user => Number(user && user.creationNumber))
                .filter(number => Number.isSafeInteger(number) && number >= 2);
            const storedNext = Number.parseInt(store.getItem(ACCOUNT_COUNTER_KEY) || '2', 10);
            const next = Math.max(2, Number.isSafeInteger(storedNext) ? storedNext : 2,
                numbers.length ? Math.max(...numbers) + 1 : 2);
            store.setItem(ACCOUNT_COUNTER_KEY, String(next + 1));
            return next;
        }
        const getUsers = () => {
            try { return ensureCreationNumbers(JSON.parse(store.getItem('nexus_users') || '{}')); }
            catch (e) { return ensureCreationNumbers({}); }
        };

        // Ranking local: el puntaje usa los Tokens acumulados históricamente (earned),
        // no el saldo actual, para que gastar Tokens no haga perder posiciones.
        function renderLeaderboard() {
            const body = document.getElementById('leaderboard-body');
            if (!body) return;
            const useRemote = Boolean(window.NexusBackend && NexusBackend.isReady());
            const rows = useRemote
                ? (NexusBackend.state.leaderboard || []).map(r => ({
                    userId: r.userId,
                    email: '',
                    name: String(r.name || 'Investigador'),
                    photo: r.photo || '',
                    creationNumber: Number.isSafeInteger(Number(r.creationNumber)) && Number(r.creationNumber) > 0 ? Number(r.creationNumber) : null,
                    score: Math.max(0, Number(r.score) || 0),
                    tokens: Math.max(0, Number(r.tokens) || 0),
                    levels: Math.max(0, Number(r.levels) || 0),
                    rank: Math.max(0, Math.min(Number(r.rank) || 0, LAST_RANK))
                }))
                : Object.entries(getUsers()).map(([email, saved]) => {
                    if (!saved || typeof saved !== 'object') return null;
                    const user = normalizeUser({ ...saved, email: saved.email || email });
                    const created = Number(user.creationNumber);
                    return {
                        email: String(user.email || email).toLowerCase(),
                        name: String(user.name || 'Investigador'),
                        photo: user.profilePhoto || '',
                        creationNumber: Number.isSafeInteger(created) && created > 0 ? created : null,
                        score: Math.max(0, Number(user.earned ?? user.tokens ?? 0) || 0),
                        tokens: Math.max(0, Number(user.tokens) || 0),
                        levels: Object.keys(user.done || {}).length,
                        rank: Math.max(0, Math.min(Number(user.rank) || 0, LAST_RANK))
                    };
                }).filter(Boolean);

            const sortBy = document.getElementById('ranking-sort')?.value || 'score';
            rows.sort((a, b) => {
                if (sortBy === 'levels') return b.levels - a.levels || b.score - a.score || (a.creationNumber || 0) - (b.creationNumber || 0);
                if (sortBy === 'rank') return b.rank - a.rank || b.score - a.score || (a.creationNumber || 0) - (b.creationNumber || 0);
                if (sortBy === 'tokens') return b.tokens - a.tokens || b.score - a.score || (a.creationNumber || 0) - (b.creationNumber || 0);
                return b.score - a.score || b.levels - a.levels || (a.creationNumber || 0) - (b.creationNumber || 0);
            });

            const totalLevels = rows.reduce((sum, row) => sum + row.levels, 0);
            const totalEl = document.getElementById('ranking-total-users');
            const bestEl = document.getElementById('ranking-best-score');
            const levelsEl = document.getElementById('ranking-total-levels');
            if (totalEl) totalEl.textContent = rows.length.toLocaleString('es-ES');
            if (bestEl) bestEl.textContent = rows.reduce((best, row) => Math.max(best, row.score), 0).toLocaleString('es-ES');
            if (levelsEl) levelsEl.textContent = totalLevels.toLocaleString('es-ES');

            const myId = currentUser && currentUser.id;
            const myEmail = currentUser && String(currentUser.email || '').toLowerCase();
            const myPosition = useRemote
                ? (myId ? rows.findIndex(row => row.userId === myId) + 1 : 0)
                : (myEmail ? rows.findIndex(row => row.email === myEmail) + 1 : 0);
            const myPositionEl = document.getElementById('ranking-your-position');
            if (myPositionEl) {
                if (!currentUser) myPositionEl.textContent = 'Inicia sesión para consultar tu posición en el ranking.';
                else if (myPosition) myPositionEl.textContent = `Tu posición: #${myPosition} de ${rows.length} · ${rows[myPosition - 1].score.toLocaleString('es-ES')} puntos acumulados.`;
                else myPositionEl.textContent = 'Tu cuenta todavía no aparece en la tabla. Actualiza el ranking.';
            }

            if (!rows.length) {
                body.innerHTML = '<tr><td colspan="6" class="px-5 py-12 text-center"><i class="fa-solid fa-users text-3xl text-gray-600"></i><p class="text-sm text-gray-400 mt-3">Todavía no hay usuarios registrados.</p><p class="text-xs text-gray-600 mt-1">Cuando se creen cuentas, aparecerán aquí automáticamente.</p></td></tr>';
                return;
            }

            body.innerHTML = rows.map((row, index) => {
                const place = index + 1;
                const isMe = useRemote ? (!!myId && row.userId === myId) : (!!myEmail && row.email === myEmail);
                const medal = place === 1 ? '<i class="fa-solid fa-crown text-amber-300"></i>' : place === 2 ? '<i class="fa-solid fa-medal text-slate-300"></i>' : place === 3 ? '<i class="fa-solid fa-medal text-orange-400"></i>' : `<span class="text-gray-400 font-mono">${place}</span>`;
                const rank = RANKS[row.rank] || RANKS[0];
                const avatarUser = { name: row.name, profilePhoto: row.photo };
                return `<tr class="transition-colors ${isMe ? 'bg-cyan-500/[0.08]' : 'hover:bg-white/[0.025]'}">
                    <td class="px-4 sm:px-5 py-3.5"><div class="flex items-center gap-2 text-sm font-extrabold">${medal}${place <= 3 ? `<span class="text-gray-300">#${place}</span>` : ''}</div></td>
                    <td class="px-4 sm:px-5 py-3.5"><div class="min-w-[230px]"><button type="button" onclick="openPublicProfile(${Number(row.creationNumber) || 0})" aria-label="Ver perfil público de ${esc(row.name)}" title="Ver perfil de ${esc(row.name)}" class="group flex items-center gap-3 text-left w-full rounded-xl -m-1 p-1 hover:bg-cyan-500/[0.07] focus:outline-none focus:ring-2 focus:ring-cyan-400/60 transition-colors"><div class="w-10 h-10 rounded-full overflow-hidden border border-gray-700 bg-space-800 flex-none group-hover:border-cyan-400/60">${profileAvatarHTML(avatarUser)}</div><div class="min-w-0 flex-1"><div class="flex items-center gap-2"><span class="text-sm font-bold text-white group-hover:text-cyan-200 truncate">${esc(row.name)}</span>${isMe ? '<span class="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/20">TÚ</span>' : ''}</div><div class="text-[10px] text-gray-500">${row.creationNumber ? `Cuenta #${row.creationNumber}` : 'Investigador registrado'} · <span class="text-cyan-400/80 group-hover:text-cyan-300">Ver perfil <i class="fa-solid fa-arrow-up-right-from-square ml-0.5"></i></span></div></div></button></div></td>
                    <td class="px-4 sm:px-5 py-3.5"><span class="inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1 rounded-lg bg-space-800 border border-gray-700/80 text-[10px] font-bold" style="color:${rank.h}"><i class="fa-solid ${rank.i}"></i>${esc(rank.n)}</span></td>
                    <td class="px-4 sm:px-5 py-3.5 text-right"><span class="text-sm font-extrabold text-amber-300 tabular-nums">${row.score.toLocaleString('es-ES')}</span><span class="block text-[9px] text-gray-500">puntos</span></td>
                    <td class="px-4 sm:px-5 py-3.5 text-right"><span class="text-sm font-bold text-cyan-300 tabular-nums">${row.tokens.toLocaleString('es-ES')}</span></td>
                    <td class="px-4 sm:px-5 py-3.5 text-right"><span class="text-sm font-bold text-emerald-300 tabular-nums">${row.levels.toLocaleString('es-ES')}</span></td>
                </tr>`;
            }).join('');
        }

        const legacyHashPass = t => { let x = 0; for (const c of t) x = (x * 31 + c.charCodeAt(0)) | 0; return x.toString(36); };
        const needRank = a => (a.minRank || 0) > (currentUser ? currentUser.rank : 0);
        const isLocked = a => a.tokensCost > 0 && !(currentUser && currentUser.unlocked.includes(a.id));
        function normalizeUser(u) {
            if (!u || typeof u !== 'object' || Array.isArray(u)) u = {};
            const safeCount = (value, fallback = 0, max = 1_000_000_000) => {
                const number = Number(value);
                return Number.isSafeInteger(number) ? Math.max(0, Math.min(max, number)) : fallback;
            };
            u.name = String(u.name || 'Investigador').trim().slice(0, 40) || 'Investigador';
            u.email = String(u.email || '').trim().toLowerCase().slice(0, 254);
            u.tokens = safeCount(u.tokens);
            u.earned = safeCount(u.earned ?? u.tokens, u.tokens, 1_000_000_000_000);
            u.spent = safeCount(u.spent);
            u.rank = Math.max(0, Math.min(Number.isSafeInteger(Number(u.rank)) ? Number(u.rank) : 0, LAST_RANK));
            u.fails = safeCount(u.fails, 0, 1_000_000);
            u.talks = safeCount(u.talks, 0, 1_000_000);
            u.creationNumber = safeCount(u.creationNumber, 0, Number.MAX_SAFE_INTEGER);
            u.unlocked = Array.isArray(u.unlocked) ? [...new Set(u.unlocked.filter(x => typeof x === 'string' && x.length <= 120))].slice(0, 500) : [];
            const asRecord = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
            u.done = Object.fromEntries(Object.entries(asRecord(u.done)).filter(([key]) => key.length <= 160).slice(0, 2000));
            u.ach = Object.fromEntries(Object.entries(asRecord(u.ach)).filter(([key]) => key.length <= 80).slice(0, 200));
            u.notifs = Array.isArray(u.notifs) ? u.notifs.slice(-60).filter(item => item && typeof item === 'object' &&
                typeof item.type === 'string' && item.type.length <= 40 &&
                String(item.title || '').length <= 120 && String(item.text || '').length <= 500) : [];
            const inventory = asRecord(u.inv);
            u.inv = {
                m: Array.isArray(inventory.m) ? [...new Set(inventory.m.filter(x => typeof x === 'string' && x.length <= 80))].slice(0, 200) : [],
                f: Array.isArray(inventory.f) ? [...new Set(inventory.f.filter(x => typeof x === 'string' && x.length <= 80))].slice(0, 200) : []
            };
            if (typeof u.pass !== 'string' || u.pass.length > 512) u.pass = '';
            if (!isValidProfileImageData(u.profilePhoto)) u.profilePhoto = '';
            if (!isValidProfileImageData(u.profileCover)) u.profileCover = '';
            return u;
        }
        const RANKS = [
            { n: 'Novato Cósmico', c: 0, m: 1, d: 0, i: 'fa-seedling', h: '#22d3ee' },
            { n: 'Aprendiz Estelar', c: 20, m: 1.25, d: 0, i: 'fa-star', h: '#34d399' },
            { n: 'Investigador Senior', c: 50, m: 1.5, d: 5, i: 'fa-flask', h: '#a78bfa' },
            { n: 'Científico Orbital', c: 100, m: 2, d: 10, i: 'fa-satellite', h: '#60a5fa' },
            { n: 'Analista Nebular', c: 160, m: 2.5, d: 12, i: 'fa-meteor', h: '#f472b6' },
            { n: 'Físico Cuántico', c: 240, m: 3, d: 15, i: 'fa-atom', h: '#fb923c' },
            { n: 'Maestro Cuántico', c: 340, m: 3.5, d: 18, i: 'fa-graduation-cap', h: '#fbbf24' },
            { n: 'Arquitecto Estelar', c: 460, m: 4, d: 21, i: 'fa-compass-drafting', h: '#2dd4bf' },
            { n: 'Guardián del Nexus', c: 620, m: 5, d: 24, i: 'fa-shield-halved', h: '#e879f9' },
            { n: 'Sabio Galáctico', c: 800, m: 6, d: 27, i: 'fa-user-astronaut', h: '#f87171' },
            { n: 'Leyenda del Cosmos', c: 1000, m: 8, d: 30, i: 'fa-crown', h: '#facc15' }
        ];
        const LAST_RANK = RANKS.length - 1;
        const cleanExp = e => { const s = (e || '').replace(/^\s*(¡?correcto|secuencia correcta)[.:!]?\s*/i, '').trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
        function rankInfo(r) {
            r = Math.max(0, Math.min(r | 0, LAST_RANK)); const x = RANKS[r];
            return { idx: r, lvl: r + 1, short: x.n, title: x.n, mult: x.m, disc: x.d, next: RANKS[r + 1] || null };
        }
        const artCost = a => Math.round(a.tokensCost * (1 - rankInfo(currentUser ? currentUser.rank : 0).disc / 100));
        function renderRanks() {
            const g = document.getElementById('ranks-grid'); if (!g) return;
            const cur = currentUser ? currentUser.rank : 0;
            g.innerHTML = RANKS.map((r, i) => {
                const owned = i <= cur, can = i === cur + 1 && currentUser;
                const perks = [`Multiplicador x${r.m} de Tokens`, r.d ? `${r.d}% de descuento al desbloquear artículos` : 'Acceso a artículos gratuitos', i >= 2 ? (i >= 3 ? 'Artículos Tier 2, 3 y 4' : 'Artículos Tier 2 y 3') : null, i === LAST_RANK ? 'Desbloquea el estudio de creación en Comunidad' : null].filter(Boolean);
                const btn = owned ? `<div class="w-full py-2 rounded-xl text-center text-xs font-bold bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">${i === cur ? '✓ Rango actual' : '✓ Comprado'}</div>`
                    : can ? `<button onclick="buyRank(${i})" class="w-full py-2 rounded-xl text-xs font-bold bg-amber-500/10 hover:bg-amber-500 hover:text-space-950 text-amber-400 border border-amber-500/30 transition-all"><i class="fa-solid fa-coins mr-1"></i>Comprar por ${r.c} Tokens</button>`
                    : `<div class="w-full py-2 rounded-xl text-center text-[11px] font-semibold bg-space-950 text-gray-500 border border-gray-800"><i class="fa-solid fa-lock mr-1"></i>${r.c} Tokens · compra antes el anterior</div>`;
                return `<div class="glass-card rounded-3xl p-5 border space-y-4 flex flex-col justify-between ${i === cur ? 'shadow-lg' : ''}" style="border-color:${r.h}${owned ? '99' : '33'}">
                    <div class="space-y-3">
                        <div class="flex items-center gap-3"><div class="w-11 h-11 rounded-2xl flex items-center justify-center text-lg" style="background:${r.h}22;color:${r.h}"><i class="fa-solid ${r.i}"></i></div>
                        <div><span class="text-[10px] font-bold uppercase tracking-widest" style="color:${r.h}">Rango ${i + 1} · Nivel ${i + 1}</span><h3 class="text-base font-extrabold text-white leading-tight">${r.n}</h3></div></div>
                        <ul class="space-y-1.5 text-xs text-gray-300">${perks.map(p => `<li class="flex items-start gap-2"><i class="fa-solid fa-check mt-0.5" style="color:${r.h}"></i>${p}</li>`).join('')}</ul>
                    </div>${btn}</div>`;
            }).join('');

        }
        async function buyRank(i) {
            if (!currentUser) { openAuthModal('login'); return; }
            if (!Number.isInteger(i) || i < 1 || i >= RANKS.length) { showToast('El rango seleccionado no es válido.', 'error'); return; }
            const r = RANKS[i];
            if (!r || i !== currentUser.rank + 1) { showToast('Debes comprar los rangos en orden.', 'error'); return; }
            if (currentUser.tokens < r.c) { showToast(`Te faltan ${r.c - currentUser.tokens} Tokens para ${r.n}.`, 'error'); return; }
            if (window.pendingRank !== i) { window.pendingRank = i; setTimeout(() => { window.pendingRank = null; }, 4000); showToast(`Pulsa de nuevo para confirmar: ${r.n} (${r.c} Tokens)`, 'success'); return; }
            window.pendingRank = null;
            if (window.NexusBackend && NexusBackend.isReady()) {
                try {
                    const { data, error } = await NexusBackend.client.rpc('buy_nexus_rank', { p_target_rank: i });
                    if (error || !data || !data.success) {
                        showToast('No se pudo completar la compra del rango en Supabase.', 'error');
                        return;
                    }
                    await NexusBackend.hydrateCurrentUser();
                    await NexusBackend.refreshLeaderboard();
                    updateUI();
                    showPopup({ kicker: '¡Subiste de rango!', title: r.n, text: `Nivel ${i + 1} · multiplicador x${r.m}`, icon: 'fa-arrow-up-right-dots', border: 'border-violet-500/50', glow: 'shadow-violet-500/30', iconBg: 'bg-violet-500/20 text-violet-300', kc: 'text-violet-400' });
                    NexusBackend.showNewAchievements(data.new_achievements);
                } catch (err) {
                    console.error('NEXUS buy_nexus_rank error:', err);
                    showToast('Error al comprar el rango.', 'error');
                }
                return;
            }
            currentUser.tokens -= r.c; currentUser.spent = (currentUser.spent || 0) + r.c; currentUser.rank = i;
            notify('rank', '¡Subiste de rango!', `Ahora eres ${r.n} (multiplicador x${r.m}).`);
            showPopup({ kicker: '¡Subiste de rango!', title: r.n, text: `Nivel ${i + 1} · multiplicador x${r.m}`, icon: 'fa-arrow-up-right-dots', border: 'border-violet-500/50', glow: 'shadow-violet-500/30', iconBg: 'bg-violet-500/20 text-violet-300', kc: 'text-violet-400' });
            saveUserToStorage(); updateUI(); checkAchievements({});
        }
        /* ---- Creador de quizzes (solo rango máximo, solo ciencia) ---- */
        const SCI_RX = /cienc|cient[ií]f|f[ií]sic|qu[ií]mic|biolog|astronom|neuro|cerebr|c[eé]lula|gen[eé]tic|\badn\b|\barn\b|prote[ií]n|mol[eé]cul|[aá]tomo|electr[oó]n|prot[oó]n|neutr[oó]n|energ[ií]a|gravedad|gravitac|\bluz\b|\bonda|fot[oó]n|cu[aá]ntic|relatividad|galaxia|estrella|planeta|\bsol\b|\bluna\b|agujero negro|universo|cosmos|evoluci[oó]n|especie|ecosistema|fotos[ií]ntesis|bacteria|\bvirus\b|neurona|sinapsis|hormona|\bfuerza|\bmasa\b|velocidad|aceleraci|temperatura|presi[oó]n|densidad|reacci[oó]n|[aá]cido|ox[ií]geno|hidr[oó]geno|carbono|clima|atm[oó]sfera|volc[aá]n|tect[oó]nic|sismo|\broca|mineral|f[oó]sil|org[aá]nic|tejido|[oó]rgano|experimento|hip[oó]tesis|teor[ií]a|magn[eé]t|radiaci|part[ií]cula|\bcalor\b|el[eé]ctric|[oó]rbita|inmun|vacuna|enzima|metabol|respiraci|digesti|ecolog|geolog|\bagua\b|vapor|n[uú]cleo/gi;
        const SIM_BY_CAT = { 'Astronomía': 'galaxy', 'Física': 'wave', 'Biología': 'dna', 'Neurociencia': 'neural', 'Ciencia Cotidiana': 'solar' };
        function openCreator() {
            if (!currentUser || currentUser.rank < LAST_RANK) { showToast('Solo el rango máximo puede crear quizzes.', 'error'); return; }
            document.getElementById('modal-creator').classList.remove('hidden');
        }
        async function submitCustomQuiz() {
            if (!currentUser || currentUser.rank < LAST_RANK) { showToast('Solo el rango máximo puede crear quizzes.', 'error'); return; }
            const err = document.getElementById('cq-error');
            const v = id => String(document.getElementById(id)?.value || '').trim();
            const bad = message => { if (err) { err.textContent = message; err.classList.remove('hidden'); } else showToast(message, 'error'); };
            const title = v('cq-title'), cat = v('cq-cat'), content = v('cq-content');
            const statement = v('cq-tf'), question = v('cq-q2'), sequenceTitle = v('cq-s3t');
            const options2 = [v('cq-o2a'), v('cq-o2b'), v('cq-o2c')];
            const options3 = [v('cq-o3a'), v('cq-o3b'), v('cq-o3c')];
            const explanation = v('cq-tf-e');

            if (!NEXUS_COMMUNITY_CATEGORIES.includes(cat)) return bad('Selecciona una categoría válida.');
            if (title.length < 8 || title.length > 100 || content.length < 80 || content.length > 5000 ||
                statement.length < 10 || statement.length > 500 || question.length < 8 || question.length > 300 ||
                sequenceTitle.length < 5 || sequenceTitle.length > 200 || options2.some(x => !x || x.length > 500) ||
                options3.some(x => !x || x.length > 500) || explanation.length > 1000) {
                return bad('Revisa los campos: hay textos vacíos o que superan los límites permitidos.');
            }
            const all = [title, content, statement, question, sequenceTitle, ...options2, ...options3].join(' ');
            const hits = new Set((all.match(SCI_RX) || []).map(x => x.toLowerCase()));
            if (hits.size < 3) return bad('Este contenido no parece de ciencia. Solo se pueden agregar quizzes científicos.');
            if (articles.some(article => String(article.title || '').toLowerCase() === title.toLowerCase())) return bad('Ya existe un artículo con ese título.');
            const correct2 = Number(v('cq-c2')), correct3 = Number(v('cq-c3'));
            if (![0, 1, 2].includes(correct2) || ![0, 1, 2].includes(correct3)) return bad('Selecciona respuestas correctas válidas para los niveles 2 y 3.');

            const stage1 = { type: 'true_false', reward: 5, statement, correctAnswer: v('cq-tf-a') === 'true', explanation };
            const stage2 = { type: 'image_select', reward: 10, question, options: options2.map((text, id) => ({ id, title: text, icon: 'fa-flask', desc: '' })), correct: correct2, explanation: '' };
            const stage3 = { type: 'lab_sequence', reward: 20, title: sequenceTitle, instructions: 'Selecciona la secuencia correcta:', options: options3.map((label, id) => ({ id, label })), correct: correct3, explanation: '' };

            if (window.NexusBackend && NexusBackend.isReady()) {
                try {
                    const { data, error } = await NexusBackend.client.rpc('create_community_quiz', {
                        p_title: title,
                        p_category: cat,
                        p_content: content,
                        p_stage1: stage1,
                        p_stage2: stage2,
                        p_stage3: stage3
                    });
                    if (error || !data || !data.success) {
                        return bad((error && error.message) || 'No se pudo publicar el quiz en Supabase.');
                    }
                    await NexusBackend.refreshCommunity();
                    if (err) err.classList.add('hidden');
                    closeModal('modal-creator'); updateUI(); setCommunityView('browse');
                    showToast('¡Quiz publicado en Supabase para toda la comunidad!', 'success');
                } catch (e) {
                    console.error('NEXUS create_community_quiz error:', e);
                    return bad('No se pudo conectar con Supabase para publicar el quiz.');
                }
                return;
            }

            const uniquePart = window.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
            const quizId = 'art-usr-' + uniquePart;
            const quiz = {
                id: quizId, createdAt: Date.now(), isActive: true,
                title, category: cat, author: String(currentUser.name || 'Investigador').slice(0, 40),
                creator: String(currentUser.email || '').toLowerCase(), readTime: '2 min', tokensCost: 0,
                minEarned: 0, minRank: 0, icon: 'fa-flask', grad: 'from-cyan-500 to-violet-800', content,
                image: resolveMissingArticleImage({ id: quizId, title, content, category: cat }, usedCommunityCoverImages),
                simType: SIM_BY_CAT[cat] || 'solar', unlockedBy: [],
                stages: { stage1, stage2, stage3 }
            };
            if (!isValidCommunityQuiz(quiz)) return bad('El quiz no pasó la validación de estructura. Revisa sus campos e inténtalo de nuevo.');

            try {
                const list = readCustomQuizzes();
                if (list.length >= 300) return bad('Has alcanzado el máximo local de 300 quizzes. Conecta la base de datos para ampliar este límite.');
                list.push(quiz);
                store.setItem('nexus_custom_quizzes', JSON.stringify(list));
            } catch (error) {
                console.error('NEXUS: no se pudo guardar el quiz local:', error);
                return bad('No se pudo guardar el quiz. Comprueba el espacio disponible en el navegador.');
            }
            articles.push(quiz);
            if (quiz.image) usedCommunityCoverImages.add(imageKey(quiz.image));
            if (err) err.classList.add('hidden');
            closeModal('modal-creator'); updateUI(); setCommunityView('browse');
            showToast('¡Quiz publicado localmente! La publicación pública requiere el servidor.', 'success');
        }
        function normalizeUserRank(u) { u.rank = Math.max(0, Math.min(u.rank | 0, LAST_RANK)); return u; }
        function loadUserFromStorage() {
            try {
                const raw = store.getItem('nexus_user_v2');
                if (!raw || raw.length > 256_000) return;
                const session = JSON.parse(raw);
                if (!session || typeof session !== 'object' || typeof session.email !== 'string') return;
                const users = getUsers();
                const saved = users[String(session.email).toLowerCase()] || {};
                // Los archivos y el hash se hidratan desde el registro local una sola vez;
                // la instantánea de sesión es pequeña y no duplica Base64.
                currentUser = normalizeUser({ ...saved, ...session,
                    profilePhoto: session.profilePhoto ?? saved.profilePhoto ?? '',
                    profileCover: session.profileCover ?? saved.profileCover ?? '',
                    pass: saved.pass || ''
                });
                applyFounderProgress(currentUser);
                saveUserToStorage();
            } catch (error) { console.warn('NEXUS: no se pudo restaurar la sesión local.'); }
        }
        function saveUserToStorage() {
            if (!currentUser) return;
            const us = getUsers();
            const savedUser = us[currentUser.email];
            if (savedUser && Array.isArray(savedUser.notifs)) {
                const merged = new Map();
                [...savedUser.notifs, ...(Array.isArray(currentUser.notifs) ? currentUser.notifs : [])].forEach((n, i) => merged.set(notificationId(n, i), n));
                currentUser.notifs = Array.from(merged.values()).sort((a, b) => Number(b.t || 0) - Number(a.t || 0)).slice(0, 60);
            }
            if (savedUser && Number.isSafeInteger(Number(savedUser.creationNumber)) && Number(savedUser.creationNumber) >= 2) {
                currentUser.creationNumber = Number(savedUser.creationNumber);
            } else if (!Number.isSafeInteger(Number(currentUser.creationNumber)) || Number(currentUser.creationNumber) < 2) {
                currentUser.creationNumber = reserveCreationNumber(us);
            }
            currentUser.createdAt = currentUser.createdAt || (savedUser && savedUser.createdAt) || Date.now();
            // Se conserva el hash solo en el almacén local de registros (demo), no en la
            // instantánea de sesión. La sesión local NO sustituye una cookie/token del servidor.
            const registryRecord = { ...(savedUser || {}), ...currentUser };
            if (!currentUser.pass && savedUser && savedUser.pass) registryRecord.pass = savedUser.pass;
            us[currentUser.email] = registryRecord;
            const sessionSnapshot = { ...currentUser };
            delete sessionSnapshot.pass;
            delete sessionSnapshot.profilePhoto;
            delete sessionSnapshot.profileCover;
            store.setItem('nexus_user_v2', JSON.stringify(sessionSnapshot));
            store.setItem('nexus_users', JSON.stringify(us));
        }

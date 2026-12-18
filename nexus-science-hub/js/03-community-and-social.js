/* Comunidad, quizzes, chat y red social. Archivo clásico compartido con el resto de js/*.js; respeta el orden del index.html. */
function setCommunityView(view) {
            communityView = ['create', 'global'].includes(view) ? view : 'browse';
            const browse = document.getElementById('community-browse-panel');
            const create = document.getElementById('community-create-panel');
            const globalChat = document.getElementById('community-global-chat-panel');
            const browseTab = document.getElementById('community-tab-browse');
            const createTab = document.getElementById('community-tab-create');
            const globalTab = document.getElementById('community-tab-global-chat');
            if (browse) browse.classList.toggle('hidden', communityView !== 'browse');
            if (create) create.classList.toggle('hidden', communityView !== 'create');
            if (globalChat) globalChat.classList.toggle('hidden', communityView !== 'global');
            if (browseTab) browseTab.className = communityView === 'browse'
                ? 'px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-500 text-space-950 transition-all'
                : 'px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-space-800 text-gray-300 border border-gray-700 hover:border-emerald-400 transition-all';
            if (createTab) createTab.className = communityView === 'create'
                ? 'px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-amber-400 text-space-950 transition-all'
                : 'px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-space-800 text-gray-300 border border-gray-700 hover:border-amber-400 transition-all';
            if (globalTab) globalTab.className = communityView === 'global'
                ? 'px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-cyan-400 text-space-950 transition-all'
                : 'px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-space-800 text-gray-300 border border-gray-700 hover:border-cyan-400 transition-all';
            renderCommunityCreator();
            if (communityView === 'global') renderGlobalChat();
        }

        function setCommunityScope(scope) {
            communityScope = scope === 'mine' ? 'mine' : 'all';
            const all = document.getElementById('community-scope-all');
            const mine = document.getElementById('community-scope-mine');
            if (all) all.className = communityScope === 'all'
                ? 'px-3 py-2 rounded-xl text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'px-3 py-2 rounded-xl text-xs font-bold bg-space-800 text-gray-400 border border-gray-700';
            if (mine) mine.className = communityScope === 'mine'
                ? 'px-3 py-2 rounded-xl text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'px-3 py-2 rounded-xl text-xs font-bold bg-space-800 text-gray-400 border border-gray-700';
            renderCommunityQuizzes();
        }

        function renderCommunityQuizzes() {
            const grid = document.getElementById('community-grid');
            if (!grid) return;
            const search = (document.getElementById('community-search')?.value || '').trim().toLowerCase();
            const category = document.getElementById('community-category')?.value || 'all';
            const mineOnly = communityScope === 'mine';
            const useRemote = Boolean(window.NexusBackend && NexusBackend.isReady());
            const list = getCommunityQuizzes().filter(quiz => {
                const isMine = !!(currentUser && (useRemote && quiz.creatorId ? quiz.creatorId === currentUser.id : normalizeEmailKey(quiz.creator) === normalizeEmailKey(currentUser.email)));
                const matchesMine = !mineOnly || isMine;
                const isActive = quiz.isActive !== false;
                // Los quizzes deshabilitados solo se muestran en "Mis creaciones" al propietario.
                const visibilityAllowed = isActive || (mineOnly && isMine);
                const matchesCategory = category === 'all' || quiz.category === category;
                const searchable = [quiz.title, quiz.content, quiz.author, quiz.category].join(' ').toLowerCase();
                return matchesMine && visibilityAllowed && matchesCategory && (!search || searchable.includes(search));
            }).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

            const count = document.getElementById('community-count');
            if (count) count.textContent = `${list.length} ${list.length === 1 ? 'nivel' : 'niveles'}`;
            if (!list.length) {
                const msg = mineOnly && !currentUser
                    ? 'Inicia sesión para consultar tus creaciones.'
                    : mineOnly ? 'Todavía no has publicado quizzes. Cuando crees uno, aparecerá aquí.'
                    : 'Aún no hay quizzes comunitarios con estos filtros. ¡Anímate a publicar el primero!';
                grid.innerHTML = `<div class="col-span-full glass-card rounded-2xl border border-dashed border-gray-700 p-10 text-center"><i class="fa-solid fa-planet-ringed text-3xl text-emerald-400 mb-3"></i><p class="text-sm font-bold text-white">No hay niveles para mostrar</p><p class="text-xs text-gray-400 mt-2">${msg}</p><button onclick="setCommunityView('create')" class="mt-4 px-4 py-2 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-bold">Ir al estudio de creación</button></div>`;
                return;
            }

            grid.innerHTML = list.map(quiz => {
                const rewards = [5, 10, 20];
                const stageCount = Object.keys(quiz.stages || {}).length;
                const feedback = useRemote
                    ? ((NexusBackend.state.quizFeedback && NexusBackend.state.quizFeedback[quiz.id]) || { votes: {}, comments: [] })
                    : getQuizFeedback(quiz.id);
                const votes = Object.values(feedback.votes || {});
                const likes = votes.filter(v => Number(v) === 1).length;
                const dislikes = votes.filter(v => Number(v) === -1).length;
                const voteKey = currentUser ? (useRemote ? currentUser.id : currentUser.email) : null;
                const myVote = voteKey ? Number(feedback.votes[voteKey] || 0) : 0;
                const commentCount = (feedback.comments || []).length;
                const isOwn = !!(currentUser && (useRemote && quiz.creatorId ? quiz.creatorId === currentUser.id : normalizeEmailKey(quiz.creator) === normalizeEmailKey(currentUser.email)));
                const isActive = quiz.isActive !== false;
                const quizArg = inlineSafeArg(quiz.id);
                const recentComments = (feedback.comments || []).slice(-4).reverse();
                const commentsMarkup = recentComments.length ? recentComments.map(comment => `<div class="rounded-xl bg-space-950/70 border border-gray-800 px-3 py-2"><div class="flex items-center justify-between gap-2"><span class="text-[11px] font-bold text-cyan-300">${esc(comment.name || 'Investigador')} <span class="text-gray-600 font-normal">· #${esc(comment.creationNumber || '?')}</span></span><span class="text-[9px] text-gray-600">${comment.createdAt ? new Date(comment.createdAt).toLocaleDateString('es-ES') : ''}</span></div><p class="text-xs text-gray-300 mt-1 whitespace-pre-wrap break-words">${esc(comment.text || '')}</p></div>`).join('') : '<p class="text-[11px] text-gray-500">Todavía no hay comentarios. ¡Sé el primero!</p>';
                return `<article class="glass-card rounded-2xl overflow-hidden border border-gray-800 flex flex-col">
                    <div class="relative h-36 overflow-hidden bg-space-950">
                        ${artInline(quiz.title)}
                        ${quiz.image ? photoTag(quiz.image, quiz.title) : ''}
                        <div class="absolute inset-0 bg-gradient-to-t from-space-950/90 via-transparent to-transparent"></div>
                        <div class="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-space-950/80 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">${esc(quiz.category || '')}</div>
                        <div class="absolute top-3 right-3 px-2 py-1 rounded-lg bg-space-950/80 text-[10px] font-bold ${isActive ? 'text-amber-300' : 'text-rose-300'}"><i class="fa-solid ${isActive ? 'fa-users' : 'fa-eye-slash'} mr-1"></i>${isActive ? 'COMUNIDAD' : 'DESHABILITADO'}</div>
                        <div class="absolute bottom-3 left-4 right-4"><p class="text-[10px] uppercase tracking-widest text-gray-400">Nivel de jugador</p><h3 class="text-lg font-extrabold text-white leading-tight">${esc(quiz.title || '')}</h3></div>
                    </div>
                    <div class="p-4 flex flex-col flex-1 gap-3">
                        <p class="text-xs text-gray-400 leading-relaxed line-clamp-3">${esc(quiz.content || '')}</p>
                        <div class="flex flex-wrap items-center justify-between gap-2 mt-auto pt-2 border-t border-gray-800/80 text-[10px] text-gray-400">
                            <span><i class="fa-solid fa-user-pen text-emerald-400 mr-1"></i>${esc(quiz.author || 'Investigador')}</span>
                            <span><i class="fa-regular fa-clock mr-1"></i>${esc(quiz.readTime || '2 min')}</span>
                        </div>
                        <div class="flex items-center justify-between gap-2">
                            <span class="text-[10px] text-amber-300"><i class="fa-solid fa-coins mr-1"></i>${rewards.slice(0, stageCount).join(' / ')} Tks</span>
                            <button onclick="openArticle(decodeURIComponent('${quizArg}'))" class="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-space-950 text-xs font-extrabold transition-all"><i class="fa-solid fa-play mr-1"></i>${isActive ? 'Jugar nivel' : 'Vista previa'}</button>
                        </div>
                        ${isOwn ? `<div class="rounded-xl border ${isActive ? 'border-amber-500/25 bg-amber-500/5' : 'border-rose-500/25 bg-rose-500/5'} p-3 space-y-2"><div class="flex items-center justify-between gap-2"><span class="text-[10px] font-extrabold uppercase tracking-wider ${isActive ? 'text-amber-300' : 'text-rose-300'}"><i class="fa-solid fa-sliders mr-1"></i>Administrar mi nivel</span><span class="text-[9px] ${isActive ? 'text-emerald-300' : 'text-rose-300'}">${isActive ? 'Visible para todos' : 'Oculto al público'}</span></div><div class="flex flex-wrap gap-2"><button onclick="setCommunityQuizActive(decodeURIComponent('${quizArg}'),${!isActive})" class="flex-1 min-w-[120px] px-3 py-2 rounded-lg ${isActive ? 'bg-amber-500/10 border border-amber-500/30 text-amber-300 hover:bg-amber-500/20' : 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'} text-[10px] font-extrabold"><i class="fa-solid ${isActive ? 'fa-eye-slash' : 'fa-eye'} mr-1"></i>${isActive ? 'Deshabilitar' : 'Habilitar'}</button><button onclick="deleteCommunityQuiz(decodeURIComponent('${quizArg}'))" class="px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 hover:bg-rose-500/20 text-[10px] font-extrabold"><i class="fa-solid fa-trash mr-1"></i>Borrar nivel</button></div></div>` : ''}
                        <div class="pt-3 border-t border-gray-800/80 space-y-3">
                            <div class="flex flex-wrap items-center gap-2">
                                <button onclick="setQuizReaction(decodeURIComponent('${quizArg}'),1)" ${isOwn ? 'disabled title="No puedes calificar tu propio quiz"' : ''} class="px-3 py-2 rounded-xl border text-[11px] font-bold transition-all ${myVote === 1 ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300' : 'bg-space-950 border-gray-700 text-gray-300 hover:border-emerald-400'} disabled:opacity-40"><i class="fa-solid fa-thumbs-up mr-1"></i>Me gusta <span class="ml-1 tabular-nums">${likes}</span></button>
                                <button onclick="setQuizReaction(decodeURIComponent('${quizArg}'),-1)" ${isOwn ? 'disabled title="No puedes calificar tu propio quiz"' : ''} class="px-3 py-2 rounded-xl border text-[11px] font-bold transition-all ${myVote === -1 ? 'bg-rose-500/20 border-rose-400/50 text-rose-300' : 'bg-space-950 border-gray-700 text-gray-300 hover:border-rose-400'} disabled:opacity-40"><i class="fa-solid fa-thumbs-down mr-1"></i>No me gusta <span class="ml-1 tabular-nums">${dislikes}</span></button>
                                <span class="ml-auto text-[10px] text-gray-500"><i class="fa-regular fa-comment mr-1"></i>${commentCount} comentarios</span>
                            </div>
                            <details class="group rounded-xl bg-space-950/45 border border-gray-800 p-3">
                                <summary class="cursor-pointer list-none flex items-center justify-between gap-2 text-xs font-bold text-cyan-300"><span><i class="fa-regular fa-comments mr-2"></i>Ver comentarios y comentar</span><i class="fa-solid fa-chevron-down text-[10px] text-gray-500 transition-transform group-open:rotate-180"></i></summary>
                                <div class="mt-3 space-y-2">${commentsMarkup}</div>
                                <div class="mt-3 space-y-2">
                                    <textarea id="quiz-comment-${quizArg}" rows="2" maxlength="500" placeholder="Escribe un comentario (máx. 500 caracteres)..." class="w-full resize-y bg-space-900 border border-gray-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-cyan-400"></textarea>
                                    <button onclick="submitQuizComment(decodeURIComponent('${quizArg}'))" class="w-full py-2.5 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-xs font-bold"><i class="fa-solid fa-paper-plane mr-1"></i>Publicar comentario</button>
                                </div>
                            </details>
                        </div>
                    </div>
                </article>`;
            }).join('');
        }

        // El autor puede ocultar/reactivar un quiz o eliminarlo definitivamente.
        // Los quizzes deshabilitados permanecen en "Mis creaciones" para que puedan reactivarse.
        function readCustomQuizzes() {
            try {
                const raw = store.getItem('nexus_custom_quizzes') || '[]';
                if (raw.length > 5_000_000) return [];
                const list = JSON.parse(raw);
                return Array.isArray(list) ? list.slice(-300).filter(isValidCommunityQuiz) : [];
            } catch (e) { return []; }
        }
        function writeCustomQuizzes(list) {
            const safeList = Array.isArray(list) ? list.slice(-300).filter(isValidCommunityQuiz) : [];
            store.setItem('nexus_custom_quizzes', JSON.stringify(safeList));
        }
        function canManageCommunityQuiz(quiz) {
            if (!currentUser || !quiz) return false;
            if (window.NexusBackend && NexusBackend.isReady() && quiz.creatorId) return quiz.creatorId === currentUser.id;
            return normalizeEmailKey(quiz.creator) === normalizeEmailKey(currentUser.email);
        }
        async function setCommunityQuizActive(quizId, active) {
            if (!currentUser) { openAuthModal('login'); return; }
            const quiz = getCommunityQuizzes().find(item => String(item.id) === String(quizId));
            if (!canManageCommunityQuiz(quiz)) { showToast('Solo el creador puede administrar este nivel.', 'error'); return; }
            if (window.NexusBackend && NexusBackend.isReady() && quiz.fromSupabase) {
                try {
                    const { error } = await NexusBackend.client.from('community_quizzes').update({ is_active: !!active }).eq('id', quizId);
                    if (error) { showToast('No se pudo actualizar el estado del quiz.', 'error'); return; }
                    await NexusBackend.refreshCommunity();
                    renderCommunityQuizzes();
                    showToast(active ? 'Tu quiz volvió a estar visible en la Comunidad.' : 'Tu quiz quedó oculto. Puedes reactivarlo desde "Mis creaciones".', 'success');
                } catch (err) {
                    console.error('NEXUS setCommunityQuizActive error:', err);
                    showToast('No se pudo actualizar el estado del quiz. Comprueba tu conexión.', 'error');
                }
                return;
            }
            const list = readCustomQuizzes();
            const saved = list.find(item => String(item.id) === String(quizId));
            if (saved) saved.isActive = !!active;
            else { quiz.isActive = !!active; list.push(quiz); }
            quiz.isActive = !!active;
            writeCustomQuizzes(list);
            renderCommunityQuizzes();
            showToast(active ? 'Tu quiz volvió a estar visible en la Comunidad.' : 'Tu quiz quedó oculto. Puedes reactivarlo desde "Mis creaciones".', 'success');
        }
        async function deleteCommunityQuiz(quizId) {
            if (!currentUser) { openAuthModal('login'); return; }
            const quiz = getCommunityQuizzes().find(item => String(item.id) === String(quizId));
            if (!canManageCommunityQuiz(quiz)) { showToast('Solo el creador puede borrar este nivel.', 'error'); return; }
            if (!window.confirm('¿Borrar este quiz permanentemente? Se eliminará de la Comunidad y no podrás recuperarlo.')) return;
            if (window.NexusBackend && NexusBackend.isReady() && quiz.fromSupabase) {
                try {
                    const { error } = await NexusBackend.client.from('community_quizzes').delete().eq('id', quizId);
                    if (error) { showToast('No se pudo eliminar el quiz en Supabase.', 'error'); return; }
                    await NexusBackend.refreshCommunity();
                    renderCommunityQuizzes();
                    showToast('El quiz fue eliminado.', 'success');
                } catch (err) {
                    console.error('NEXUS deleteCommunityQuiz error:', err);
                    showToast('No se pudo eliminar el quiz. Comprueba tu conexión e inténtalo de nuevo.', 'error');
                }
                return;
            }
            writeCustomQuizzes(readCustomQuizzes().filter(item => String(item.id) !== String(quizId)));
            articles = articles.filter(item => String(item.id) !== String(quizId));
            const feedback = getQuizFeedbackStore(); delete feedback[String(quizId)];
            store.setItem(QUIZ_FEEDBACK_KEY, JSON.stringify(feedback));
            renderCommunityQuizzes();
            showToast('El quiz fue eliminado.', 'success');
        }

        // Chat global: con Supabase se muestra solo lo posterior a esta carga/inicio de sesión
        // y se sincroniza por Realtime. Sin backend, la sala vive en memoria y se reinicia al recargar.
        const GLOBAL_CHAT_KEY = 'nexus_global_chat_v1';
        let localGlobalChatSession = [];
        let globalChatSending = false;
        try { store.removeItem(GLOBAL_CHAT_KEY); } catch (_) {}

        // Devuelve la posición real del usuario en el ranking general por puntos acumulados.
        // Solo los tres primeros reciben una etiqueta TOP en el chat global.
        function getGlobalChatTopPosition(identifier) {
            if (window.NexusBackend && NexusBackend.isReady()) {
                const board = (NexusBackend.state.leaderboard || []).slice().sort((a, b) => b.score - a.score || b.levels - a.levels || (a.creationNumber || 0) - (b.creationNumber || 0));
                const idx = board.findIndex(row => row.userId === identifier) + 1;
                return idx >= 1 && idx <= 3 ? idx : 0;
            }
            const key = normalizeEmailKey(identifier);
            if (!key) return 0;
            const accounts = Object.entries(getUsers()).map(([accountEmail, saved]) => {
                if (!saved || typeof saved !== 'object') return null;
                const user = normalizeUser({ ...saved, email: saved.email || accountEmail });
                return {
                    email: normalizeEmailKey(user.email || accountEmail),
                    score: Math.max(0, Number(user.earned ?? user.tokens ?? 0) || 0),
                    levels: Object.keys(user.done || {}).length,
                    creationNumber: Number(user.creationNumber) || Number.MAX_SAFE_INTEGER
                };
            }).filter(Boolean);
            accounts.sort((a, b) => b.score - a.score || b.levels - a.levels || a.creationNumber - b.creationNumber);
            const position = accounts.findIndex(account => account.email === key) + 1;
            return position >= 1 && position <= 3 ? position : 0;
        }

        // La etiqueta FUNDADOR tiene prioridad; los demás miembros del podio muestran TOP 1/2/3.
        function getGlobalChatIdentityBadge(identifier) {
            const useRemote = Boolean(window.NexusBackend && NexusBackend.isReady());
            if (!useRemote) {
                const key = normalizeEmailKey(identifier);
                if (currentUser && key === normalizeEmailKey(currentUser.email) && isFounderAccount(currentUser)) return { label: 'FUNDADOR', className: 'bg-amber-400/15 text-amber-300 border-amber-400/40' };
            }
            const position = getGlobalChatTopPosition(identifier);
            return position ? { label: `TOP ${position}`, className: 'bg-violet-500/15 text-violet-300 border-violet-400/35' } : null;
        }

        function getGlobalChatMessages() {
            if (window.NexusBackend && NexusBackend.isReady()) {
                const backendState = NexusBackend.state || {};
                const remote = Array.isArray(backendState.globalChat) ? backendState.globalChat : [];
                const floor = Number(backendState.globalChatFloorId || 0);
                return remote.filter(message => message && (Number.isFinite(Number(message.id)) ? Number(message.id) > floor : true));
            }
            return localGlobalChatSession.slice(-500);
        }

        async function resetGlobalChatSession() {
            localGlobalChatSession = [];
            try { store.removeItem(GLOBAL_CHAT_KEY); } catch (_) {}
            if (window.NexusBackend && NexusBackend.isReady() && typeof NexusBackend.resetGlobalChatSession === 'function') {
                try { await NexusBackend.resetGlobalChatSession(); } catch (_) {}
            }
            if (communityView === 'global') renderGlobalChat();
        }

        async function openGlobalChatProfile(identifier) {
            const raw = String(identifier || '').trim();
            if (!raw) { showToast('No se pudo identificar este perfil.', 'error'); return; }
            const useRemote = Boolean(window.NexusBackend && NexusBackend.isReady());
            if (useRemote) {
                if (currentUser && raw === currentUser.id) { openProfileModal(); return; }
                let profile = NexusBackend.state.profilesById.get(raw);
                if (!profile) {
                    await NexusBackend.refreshGlobalChat();
                    profile = NexusBackend.state.profilesById.get(raw);
                }
                const number = Number(profile && profile.creationNumber);
                if (!Number.isSafeInteger(number) || number < 1) {
                    showToast('No se encontró el perfil de este investigador.', 'error');
                    return;
                }
                await openPublicProfile(number);
                return;
            }
            if (currentUser && normalizeEmailKey(raw) === normalizeEmailKey(currentUser.email)) { openProfileModal(); return; }
            const account = getPublicAccount(raw);
            const number = Number(account && account.creationNumber);
            if (!Number.isSafeInteger(number) || number < 1) {
                showToast('No se encontró el perfil de este investigador.', 'error');
                return;
            }
            await openPublicProfile(number);
        }

        function renderGlobalChat() {
            const box = document.getElementById('global-chat-messages');
            const count = document.getElementById('global-chat-count');
            const hint = document.getElementById('global-chat-login-hint');
            if (!box) return;
            const useRemote = Boolean(window.NexusBackend && NexusBackend.isReady());
            const messages = getGlobalChatMessages();
            if (count) count.textContent = `${messages.length} ${messages.length === 1 ? 'mensaje' : 'mensajes'}`;
            const currentBadge = currentUser ? getGlobalChatIdentityBadge(useRemote ? currentUser.id : currentUser.email) : null;
            if (hint) hint.textContent = currentUser ? `Conectado como ${currentUser.name}${currentBadge ? ' · ' + currentBadge.label : ''} · ID #${currentUser.creationNumber || '?'}` : 'Debes iniciar sesión para participar en el chat.';
            const previousTop = box.scrollTop;
            const hadRendered = box.dataset.rendered === '1';
            const wasNearBottom = box.scrollHeight - previousTop - box.clientHeight < 110;
            const lastMessage = messages.length ? messages[messages.length - 1] : null;
            const lastIsOwn = !!(lastMessage && currentUser && (useRemote ? lastMessage.senderId === currentUser.id : normalizeEmailKey(lastMessage.email) === normalizeEmailKey(currentUser.email)));
            box.innerHTML = messages.length ? messages.map(message => {
                const own = useRemote
                    ? !!(currentUser && message.senderId === currentUser.id)
                    : !!(currentUser && normalizeEmailKey(message.email) === normalizeEmailKey(currentUser.email));
                const timestamp = message.createdAt ? new Date(message.createdAt).toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
                const name = esc(message.name || 'Investigador');
                const identityBadge = getGlobalChatIdentityBadge(useRemote ? message.senderId : message.email);
                const badgeMarkup = identityBadge ? `<span class="inline-flex items-center whitespace-nowrap px-1.5 py-0.5 rounded-md border text-[8px] font-black tracking-wider ${identityBadge.className}">${identityBadge.label}</span>` : '';
                const authorAccount = !useRemote && message.email ? getPublicAccount(message.email) : null;
                const avatarSrc = useRemote
                    ? (isValidProfileImageData(message.photo) ? message.photo : '')
                    : (authorAccount && isValidProfileImageData(authorAccount.profilePhoto) ? authorAccount.profilePhoto : '');
                const avatarInner = avatarSrc
                    ? `<img src="${esc(avatarSrc)}" alt="" class="w-8 h-8 rounded-full object-cover">`
                    : `<span class="w-8 h-8 rounded-full bg-cyan-500/15 border border-cyan-500/25 text-cyan-200 flex items-center justify-center text-xs font-black">${esc((message.name || 'I').charAt(0).toUpperCase())}</span>`;
                const profileId = useRemote ? message.senderId : message.email;
                const profileArg = inlineSafeArg(profileId || '');
                const profileAttrs = profileId
                    ? `type="button" onclick="openGlobalChatProfile(decodeURIComponent('${profileArg}'))" title="Ver perfil de ${name}"`
                    : 'type="button" disabled';
                const avatarButton = `<button ${profileAttrs} class="w-8 h-8 shrink-0 rounded-full overflow-hidden bg-space-800 border border-gray-700 hover:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/60 transition-colors" aria-label="Ver perfil de ${name}">${avatarInner}</button>`;
                const nameButton = `<button ${profileAttrs} class="text-[10px] font-extrabold ${own ? 'text-cyan-300' : 'text-emerald-200'} hover:underline decoration-dotted underline-offset-2 focus:outline-none focus:ring-2 focus:ring-cyan-400/60 rounded">${name}</button>`;
                return `<div class="flex ${own ? 'justify-end' : 'justify-start'} gap-2 items-end">${own ? '' : `<div class="shrink-0">${avatarButton}</div>`}<div class="max-w-[88%] min-w-0"><div class="flex flex-wrap items-center gap-x-2 gap-y-1 mb-1 ${own ? 'justify-end' : ''}">${nameButton}${badgeMarkup}<span class="text-[9px] text-gray-600">#${esc(message.creationNumber || '?')} · ${timestamp}</span></div><div class="rounded-2xl px-3 py-2.5 ${own ? 'bg-cyan-500/15 border border-cyan-500/25 text-cyan-50 rounded-br-sm' : 'bg-space-800 border border-gray-700 text-gray-200 rounded-bl-sm'}"><p class="text-xs whitespace-pre-wrap break-words">${esc(message.text || '')}</p></div></div>${own ? `<div class="shrink-0">${avatarButton}</div>` : ''}</div>`;
            }).join('') : '<div class="h-full min-h-[250px] flex flex-col items-center justify-center text-center"><div class="w-14 h-14 rounded-2xl bg-space-800 border border-gray-700 flex items-center justify-center text-2xl text-cyan-300"><i class="fa-regular fa-comments"></i></div><p class="text-sm font-bold text-white mt-3">La sala está tranquila</p><p class="text-xs text-gray-500 mt-1">Sé el primero en enviar un mensaje.</p></div>';
            if (!hadRendered || wasNearBottom || lastIsOwn) box.scrollTop = box.scrollHeight;
            else box.scrollTop = previousTop;
            box.dataset.rendered = '1';
        }

        async function sendGlobalChatMessage() {
            if (!currentUser) { openAuthModal('login'); showToast('Inicia sesión para escribir en el chat global.', 'info'); return; }
            if (globalChatSending) return;
            const input = document.getElementById('global-chat-input');
            const text = String(input && input.value || '').trim();
            if (!text) return;
            if (text.length > 500) { showToast('El mensaje no puede superar 500 caracteres.', 'error'); return; }
            globalChatSending = true;
            try {
                if (window.NexusBackend && NexusBackend.isReady() && currentUser.id) {
                    const { data: inserted, error } = await NexusBackend.client
                        .from('global_chat')
                        .insert({ sender_id: currentUser.id, body: text })
                        .select('id, sender_id, body, created_at')
                        .single();
                    if (error || !inserted) {
                        showToast(/rate limit/i.test((error && error.message) || '') ? 'Estás enviando mensajes muy rápido. Espera un momento.' : 'No se pudo enviar el mensaje.', 'error');
                        return;
                    }
                    if (input) input.value = '';
                    await NexusBackend.ingestGlobalChatRow(inserted);
                    return;
                }
                localGlobalChatSession.push({
                    id: 'global-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
                    email: normalizeEmailKey(currentUser.email),
                    name: String(currentUser.name || 'Investigador'),
                    creationNumber: currentUser.creationNumber || '?',
                    text,
                    createdAt: Date.now()
                });
                if (localGlobalChatSession.length > 500) localGlobalChatSession = localGlobalChatSession.slice(-500);
                if (input) input.value = '';
                renderGlobalChat();
            } catch (err) {
                console.error('NEXUS sendGlobalChatMessage error:', err);
                showToast('No se pudo enviar el mensaje. Comprueba tu conexión e inténtalo de nuevo.', 'error');
            } finally {
                globalChatSending = false;
            }
        }
        window.addEventListener('storage', event => {
            // Actualiza posiciones TOP si otra pestaña modifica las cuentas locales.
            if (event.key === 'nexus_users' && communityView === 'global') renderGlobalChat();
        });

        // Reacciones y comentarios de los quizzes comunitarios.
        // Se guardan aparte del contenido del quiz para no alterar las preguntas ni sus recompensas.
        const QUIZ_FEEDBACK_KEY = 'nexus_quiz_feedback_v1';
        function getQuizFeedbackStore() {
            try {
                const raw = store.getItem(QUIZ_FEEDBACK_KEY) || '{}';
                if (raw.length > 2_000_000) return {};
                const data = JSON.parse(raw);
                return data && typeof data === 'object' && !Array.isArray(data)
                    ? Object.fromEntries(Object.entries(data).slice(-300)) : {};
            } catch (e) { return {}; }
        }
        function getQuizFeedback(quizId) {
            const all = getQuizFeedbackStore();
            const item = all[String(quizId)] && typeof all[String(quizId)] === 'object' ? all[String(quizId)] : {};
            return { votes: item.votes && typeof item.votes === 'object' ? item.votes : {}, comments: Array.isArray(item.comments) ? item.comments : [] };
        }
        function saveQuizFeedback(quizId, feedback) {
            const all = getQuizFeedbackStore();
            all[String(quizId)] = { votes: feedback.votes || {}, comments: Array.isArray(feedback.comments) ? feedback.comments.slice(-100) : [] };
            store.setItem(QUIZ_FEEDBACK_KEY, JSON.stringify(all));
        }
        async function setQuizReaction(quizId, value) {
            if (!currentUser) { openAuthModal('login'); showToast('Inicia sesión para calificar este quiz.', 'info'); return; }
            const quiz = getCommunityQuizzes().find(item => item.id === quizId);
            if (!quiz) return;
            if (window.NexusBackend && NexusBackend.isReady() && quiz.fromSupabase) {
                if (quiz.creatorId === currentUser.id) { showToast('No puedes calificar tu propio quiz.', 'error'); return; }
                try {
                    const fb = (NexusBackend.state.quizFeedback && NexusBackend.state.quizFeedback[quizId]) || { votes: {} };
                    const prev = Number(fb.votes[currentUser.id] || 0);
                    if (prev === Number(value)) {
                        const { error } = await NexusBackend.client.from('quiz_votes').delete().eq('quiz_id', quizId).eq('voter_id', currentUser.id);
                        if (error) { showToast('No se pudo quitar tu reacción. Inténtalo de nuevo.', 'error'); return; }
                    } else {
                        const { error } = await NexusBackend.client.from('quiz_votes').upsert({ quiz_id: quizId, voter_id: currentUser.id, vote: Number(value) === 1 ? 1 : -1 }, { onConflict: 'quiz_id,voter_id' });
                        if (error) { showToast('No se pudo guardar tu reacción. Inténtalo de nuevo.', 'error'); return; }
                    }
                    await NexusBackend.refreshCommunity();
                    renderCommunityQuizzes();
                } catch (err) {
                    console.error('NEXUS setQuizReaction error:', err);
                    showToast('No se pudo guardar tu reacción. Comprueba tu conexión e inténtalo de nuevo.', 'error');
                }
                return;
            }
            if (String(quiz.creator || '').toLowerCase() === String(currentUser.email || '').toLowerCase()) {
                showToast('No puedes calificar tu propio quiz.', 'error'); return;
            }
            const feedback = getQuizFeedback(quizId);
            const previous = Number(feedback.votes[currentUser.email] || 0);
            if (previous === Number(value)) delete feedback.votes[currentUser.email];
            else feedback.votes[currentUser.email] = Number(value) === 1 ? 1 : -1;
            saveQuizFeedback(quizId, feedback);
            renderCommunityQuizzes();
        }
        async function submitQuizComment(quizId) {
            if (!currentUser) { openAuthModal('login'); showToast('Inicia sesión para comentar.', 'info'); return; }
            const fieldId = 'quiz-comment-' + encodeURIComponent(quizId).replace(/'/g, '%27');
            const field = document.getElementById(fieldId);
            const text = String(field && field.value || '').trim();
            if (!text) { showToast('Escribe un comentario antes de publicarlo.', 'error'); return; }
            if (text.length > 500) { showToast('El comentario no puede superar 500 caracteres.', 'error'); return; }
            if (window.NexusBackend && NexusBackend.isReady() && NexusBackend.isUuid(quizId)) {
                try {
                    const { error } = await NexusBackend.client.from('quiz_comments').insert({ quiz_id: quizId, author_id: currentUser.id, body: text });
                    if (error) {
                        showToast(/rate limit/i.test(error.message || '') ? 'Espera un momento antes de comentar otra vez.' : 'No se pudo publicar el comentario.', 'error');
                        return;
                    }
                    await NexusBackend.refreshCommunity();
                    renderCommunityQuizzes();
                    showToast('Comentario publicado.', 'success');
                } catch (err) {
                    console.error('NEXUS submitQuizComment error:', err);
                    showToast('No se pudo publicar el comentario. Comprueba tu conexión e inténtalo de nuevo.', 'error');
                }
                return;
            }
            const feedback = getQuizFeedback(quizId);
            feedback.comments.push({ id: 'comment-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7), email: currentUser.email, name: currentUser.name, creationNumber: currentUser.creationNumber || '?', text, createdAt: Date.now() });
            saveQuizFeedback(quizId, feedback);
            renderCommunityQuizzes();
            showToast('Comentario publicado.', 'success');
        }

        // Red social local: las solicitudes y amistades se comparten entre las cuentas
        // almacenadas en este navegador. Un backend es necesario para sincronización online.
        const SOCIAL_GRAPH_KEY = 'nexus_social_graph_v1';
        const PRIVATE_MESSAGES_KEY = 'nexus_private_messages_v1';
        let activeChatEmail = null;
        let socialLookupEmail = null;
        const normalizeEmailKey = email => String(email || '').trim().toLowerCase();
        const inlineSafeArg = value => encodeURIComponent(String(value)).replace(/'/g, '%27');
        function getSocialGraph() {
            try {
                const raw = store.getItem(SOCIAL_GRAPH_KEY) || '{}';
                if (raw.length > 1_000_000) return { requests: [], friendships: [] };
                const graph = JSON.parse(raw);
                const requests = Array.isArray(graph.requests) ? graph.requests.slice(-1000).filter(item => item && typeof item.from === 'string' && typeof item.to === 'string') : [];
                const friendships = Array.isArray(graph.friendships) ? graph.friendships.slice(-1000).filter(pair => pair && typeof pair.a === 'string' && typeof pair.b === 'string') : [];
                return { requests, friendships };
            } catch (e) { return { requests: [], friendships: [] }; }
        }
        function saveSocialGraph(graph) {
            store.setItem(SOCIAL_GRAPH_KEY, JSON.stringify({ requests: graph.requests || [], friendships: graph.friendships || [] }));
        }
        function areFriends(emailA, emailB, graph = getSocialGraph()) {
            const a = normalizeEmailKey(emailA), b = normalizeEmailKey(emailB);
            return !!a && !!b && graph.friendships.some(pair => (normalizeEmailKey(pair.a) === a && normalizeEmailKey(pair.b) === b) || (normalizeEmailKey(pair.a) === b && normalizeEmailKey(pair.b) === a));
        }
        function readUsersSnapshot() {
            try {
                const data = JSON.parse(store.getItem('nexus_users') || '{}');
                return data && typeof data === 'object' ? data : {};
            } catch (e) { return {}; }
        }
        function getPublicAccount(email) {
            const key = normalizeEmailKey(email), users = getUsers(), saved = users[key];
            if (!saved) return null;
            const u = normalizeUser({ ...saved, email: saved.email || key });
            return { email: key, name: String(u.name || 'Investigador'), creationNumber: Number(u.creationNumber) || null, profilePhoto: u.profilePhoto || '', profileCover: u.profileCover || '', rank: Number(u.rank) || 0 };
        }
        // Guarda avisos directamente en la cuenta destinataria. Así quedan pendientes
        // aunque el destinatario no tenga abierta la página y se muestran al volver a entrar.
        function notifyAccount(email, type, title, text, meta = {}) {
            const key = normalizeEmailKey(email);
            if (!key) return null;
            const users = readUsersSnapshot(), saved = users[key];
            if (!saved) return null;
            const target = normalizeUser({ ...saved, email: saved.email || key });
            target.notifs = Array.isArray(target.notifs) ? target.notifs : [];
            const notification = {
                id: 'nexus-notif-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9),
                type, title: String(title || 'Nueva notificación'), text: String(text || ''),
                t: Date.now(), read: false, meta: { ...meta }
            };
            target.notifs.unshift(notification);
            target.notifs = target.notifs.slice(0, 60);
            users[key] = target;
            store.setItem('nexus_users', JSON.stringify(users));
            if (currentUser && normalizeEmailKey(currentUser.email) === key) {
                currentUser.notifs = target.notifs;
                store.setItem('nexus_user_v2', JSON.stringify(currentUser));
                renderNotifs();
            }
            return notification;
        }
        function getRemoteProfileObj(userId) {
            if (!window.NexusBackend) return null;
            const p = NexusBackend.state.profilesById.get(userId);
            if (!p) return null;
            return {
                id: p.userId,
                email: p.userId,
                name: p.name || 'Investigador',
                creationNumber: p.creationNumber || null,
                profilePhoto: p.photo || '',
                profileCover: p.cover || '',
                rank: Number(p.rank) || 0
            };
        }
        function isRemoteFriend(userId) {
            if (!window.NexusBackend || !currentUser) return false;
            return (NexusBackend.state.friendships || []).some(f =>
                (f.user_low === currentUser.id && f.user_high === userId) ||
                (f.user_high === currentUser.id && f.user_low === userId)
            );
        }
        function unreadPrivateMessageCount(emailA, emailB) {
            if (window.NexusBackend && NexusBackend.isReady() && currentUser) {
                return (NexusBackend.state.privateMessages || []).filter(m => m.recipient_id === currentUser.id && m.sender_id === emailB && !m.read_at).length;
            }
            const messages = getPrivateMessagesStore()[privateChatKey(emailA, emailB)] || [];
            const me = normalizeEmailKey(emailA), other = normalizeEmailKey(emailB);
            return messages.filter(m => normalizeEmailKey(m.to) === me && normalizeEmailKey(m.from) === other && !m.read).length;
        }
        function socialUserCard(user, subtitle = '') {
            const arg = inlineSafeArg(user.id || user.email);
            const avatar = profileAvatarHTML(user, 'w-full h-full');
            const unread = currentUser ? unreadPrivateMessageCount(currentUser.id || currentUser.email, user.id || user.email) : 0;
            const unreadBadge = unread ? `<span class="ml-1 inline-flex min-w-[18px] h-[18px] px-1 items-center justify-center rounded-full bg-rose-500 text-white text-[9px] font-black">${unread > 9 ? '9+' : unread}</span>` : '';
            return `<div class="flex items-center gap-3 rounded-xl bg-space-950/65 border border-gray-800 px-3 py-3"><div class="w-10 h-10 shrink-0 rounded-full overflow-hidden bg-space-800 border border-gray-700">${avatar}</div><div class="min-w-0 flex-1"><p class="text-xs font-extrabold text-white truncate">${esc(user.name)}${unreadBadge}</p><p class="text-[10px] text-gray-500 truncate">ID #${esc(user.creationNumber || '?')}${subtitle ? ' · ' + esc(subtitle) : ''}</p></div><button onclick="openPrivateChat(decodeURIComponent('${arg}'))" class="shrink-0 px-3 py-2 rounded-lg bg-cyan-500/10 border border-cyan-500/25 text-cyan-300 hover:bg-cyan-500/20 text-[10px] font-bold"><i class="fa-regular fa-message mr-1"></i>Chat</button></div>`;
        }
        function copyMyAccountId() {
            if (!currentUser) return;
            const value = String(currentUser.creationNumber || '');
            if (!value) return;
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(value).then(() => showToast('Tu ID fue copiado.', 'success')).catch(() => showToast('Tu ID es #' + value, 'info'));
            else showToast('Tu ID es #' + value, 'info');
        }
        let socialLookupCandidate = null;
        async function lookupFriendById() {
            if (!currentUser) { openAuthModal('login'); return; }
            const field = document.getElementById('friend-id-input');
            const id = Number(String(field && field.value || '').trim());
            const result = document.getElementById('friend-lookup-result');
            if (!Number.isSafeInteger(id) || id < 1) {
                socialLookupEmail = null; socialLookupCandidate = null;
                if (result) { result.classList.remove('hidden'); result.innerHTML = '<p class="text-xs text-rose-300">Introduce un ID numérico válido.</p>'; }
                return;
            }
            if (window.NexusBackend && NexusBackend.isReady()) {
                const { data, error } = await NexusBackend.client.rpc('get_public_profile_by_number', { p_creation_number: id });
                const row = Array.isArray(data) ? data[0] : null;
                if (error || !row) {
                    socialLookupCandidate = null;
                    if (result) { result.classList.remove('hidden'); result.innerHTML = '<p class="text-xs text-gray-400">No encontramos una cuenta con el ID #' + id + '.</p>'; }
                    return;
                }
                await NexusBackend.resolveSignedPaths([row.avatar_path, row.cover_path].filter(Boolean));
                socialLookupCandidate = {
                    id: row.user_id,
                    email: row.user_id,
                    name: row.display_name || 'Investigador',
                    creationNumber: Number(row.creation_number) || id,
                    profilePhoto: NexusBackend.mediaUrlFor(row.avatar_path, row.avatar_gif_url),
                    rank: Number(row.rank) || 0
                };
                renderFriendLookupResult();
                return;
            }
            const match = Object.entries(getUsers()).find(([email, user]) => Number(user && user.creationNumber) === id);
            if (!match) {
                socialLookupEmail = null;
                if (result) { result.classList.remove('hidden'); result.innerHTML = '<p class="text-xs text-gray-400">No encontramos una cuenta con el ID #' + id + ' en este navegador.</p>'; }
                return;
            }
            socialLookupEmail = normalizeEmailKey(match[0]);
            renderFriendLookupResult();
        }
        function renderFriendLookupResult() {
            const result = document.getElementById('friend-lookup-result');
            if (!result) return;
            const useRemote = Boolean(window.NexusBackend && NexusBackend.isReady());
            if (useRemote) {
                if (!socialLookupCandidate || !currentUser) { result.classList.add('hidden'); result.innerHTML = ''; return; }
                const candidate = socialLookupCandidate;
                result.classList.remove('hidden');
                const me = currentUser.id, other = candidate.id;
                const isMe = me === other, friend = isRemoteFriend(other);
                const reqs = NexusBackend.state.friendRequests || [];
                const outgoing = reqs.some(r => r.sender_id === me && r.recipient_id === other);
                const incoming = reqs.some(r => r.sender_id === other && r.recipient_id === me);
                let action = '';
                if (isMe) action = '<span class="text-[10px] text-gray-500">Esta es tu propia cuenta.</span>';
                else if (friend) action = `<button onclick="openPrivateChat(decodeURIComponent('${inlineSafeArg(other)}'))" class="px-3 py-2 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[10px] font-bold"><i class="fa-regular fa-message mr-1"></i>Abrir chat</button>`;
                else if (incoming) action = `<button onclick="acceptFriendRequest(decodeURIComponent('${inlineSafeArg(other)}'))" class="px-3 py-2 rounded-lg bg-emerald-500 text-space-950 text-[10px] font-extrabold">Aceptar solicitud</button>`;
                else if (outgoing) action = '<span class="text-[10px] text-amber-300"><i class="fa-solid fa-clock mr-1"></i>Solicitud enviada</span>';
                else action = `<button onclick="sendFriendRequest(decodeURIComponent('${inlineSafeArg(other)}'))" class="px-3 py-2 rounded-lg bg-pink-500 hover:bg-pink-400 text-space-950 text-[10px] font-extrabold"><i class="fa-solid fa-user-plus mr-1"></i>Agregar amigo</button>`;
                result.innerHTML = `<div class="mt-2 rounded-xl border border-pink-500/25 bg-pink-500/5 p-3"><div class="flex items-center gap-3"><div class="w-11 h-11 rounded-full overflow-hidden bg-space-800 border border-gray-700">${profileAvatarHTML(candidate)}</div><div class="min-w-0 flex-1"><p class="text-xs font-extrabold text-white">${esc(candidate.name)}</p><p class="text-[10px] text-gray-500">ID #${candidate.creationNumber || '?'} · ${esc((RANKS[candidate.rank] || RANKS[0]).n)}</p></div>${action}</div></div>`;
                return;
            }
            if (!socialLookupEmail || !currentUser) { result.classList.add('hidden'); result.innerHTML = ''; return; }
            const candidate = getPublicAccount(socialLookupEmail);
            if (!candidate) { result.classList.add('hidden'); return; }
            result.classList.remove('hidden');
            const graph = getSocialGraph(), me = normalizeEmailKey(currentUser.email), other = candidate.email;
            const isMe = me === other, friend = areFriends(me, other, graph);
            const outgoing = graph.requests.some(r => normalizeEmailKey(r.from) === me && normalizeEmailKey(r.to) === other);
            const incoming = graph.requests.some(r => normalizeEmailKey(r.from) === other && normalizeEmailKey(r.to) === me);
            let action = '';
            if (isMe) action = '<span class="text-[10px] text-gray-500">Esta es tu propia cuenta.</span>';
            else if (friend) action = `<button onclick="openPrivateChat(decodeURIComponent('${inlineSafeArg(other)}'))" class="px-3 py-2 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[10px] font-bold"><i class="fa-regular fa-message mr-1"></i>Abrir chat</button>`;
            else if (incoming) action = `<button onclick="acceptFriendRequest(decodeURIComponent('${inlineSafeArg(other)}'))" class="px-3 py-2 rounded-lg bg-emerald-500 text-space-950 text-[10px] font-extrabold">Aceptar solicitud</button>`;
            else if (outgoing) action = '<span class="text-[10px] text-amber-300"><i class="fa-solid fa-clock mr-1"></i>Solicitud enviada</span>';
            else action = `<button onclick="sendFriendRequest(decodeURIComponent('${inlineSafeArg(other)}'))" class="px-3 py-2 rounded-lg bg-pink-500 hover:bg-pink-400 text-space-950 text-[10px] font-extrabold"><i class="fa-solid fa-user-plus mr-1"></i>Agregar amigo</button>`;
            result.innerHTML = `<div class="mt-2 rounded-xl border border-pink-500/25 bg-pink-500/5 p-3"><div class="flex items-center gap-3"><div class="w-11 h-11 rounded-full overflow-hidden bg-space-800 border border-gray-700">${profileAvatarHTML(candidate)}</div><div class="min-w-0 flex-1"><p class="text-xs font-extrabold text-white">${esc(candidate.name)}</p><p class="text-[10px] text-gray-500">ID #${candidate.creationNumber || '?'} · ${esc((RANKS[candidate.rank] || RANKS[0]).n)}</p></div>${action}</div></div>`;
        }
        async function sendFriendRequest(targetIdOrEmail) {
            if (!currentUser) { openAuthModal('login'); return; }
            if (window.NexusBackend && NexusBackend.isReady()) {
                try {
                    const { data, error } = await NexusBackend.client.rpc('send_nexus_friend_request', { p_recipient_id: targetIdOrEmail });
                    if (error || !data || !data.success) {
                        const code = data && data.code;
                        showToast(code === 'already_friends' ? 'Ya son amigos.' : code === 'already_sent' ? 'Ya enviaste una solicitud a esta persona.' : 'No se pudo enviar la solicitud.', code === 'already_friends' || code === 'already_sent' ? 'info' : 'error');
                        return;
                    }
                    await NexusBackend.refreshSocial();
                    showToast(data.auto_accepted ? '¡Ahora son amigos!' : 'Solicitud de amistad enviada.', 'success');
                    renderSocialSection(); renderFriendLookupResult();
                } catch (err) {
                    console.error('NEXUS sendFriendRequest error:', err);
                    showToast('No se pudo enviar la solicitud. Comprueba tu conexión e inténtalo de nuevo.', 'error');
                }
                return;
            }
            const target = normalizeEmailKey(targetIdOrEmail), me = normalizeEmailKey(currentUser.email), graph = getSocialGraph();
            if (!getPublicAccount(target)) { showToast('No encontramos esa cuenta.', 'error'); return; }
            if (target === me) { showToast('No puedes agregarte a ti mismo.', 'error'); return; }
            if (areFriends(me, target, graph)) { showToast('Ya son amigos.', 'info'); return; }
            if (graph.requests.some(r => normalizeEmailKey(r.from) === me && normalizeEmailKey(r.to) === target)) { showToast('Ya enviaste una solicitud a esta persona.', 'info'); return; }
            if (graph.requests.some(r => normalizeEmailKey(r.from) === target && normalizeEmailKey(r.to) === me)) { acceptFriendRequest(target); return; }
            graph.requests.push({ from: me, to: target, createdAt: Date.now() });
            saveSocialGraph(graph);
            notifyAccount(target, 'friendRequest', 'Nueva solicitud de amistad', `${currentUser.name} quiere agregarte como amigo.`, { email: me });
            showToast('Solicitud de amistad enviada.', 'success');
            renderSocialSection(); renderFriendLookupResult();
        }
        async function acceptFriendRequest(senderIdOrEmail) {
            if (!currentUser) { openAuthModal('login'); return; }
            if (window.NexusBackend && NexusBackend.isReady()) {
                try {
                    const { data, error } = await NexusBackend.client.rpc('respond_nexus_friend_request', { p_sender_id: senderIdOrEmail, p_accept: true });
                    if (error || !data || !data.success) { showToast('La solicitud ya no está disponible.', 'error'); return; }
                    await NexusBackend.refreshSocial();
                    showToast('¡Ahora son amigos!', 'success');
                    renderSocialSection();
                } catch (err) {
                    console.error('NEXUS acceptFriendRequest error:', err);
                    showToast('No se pudo aceptar la solicitud. Comprueba tu conexión e inténtalo de nuevo.', 'error');
                }
                return;
            }
            const from = normalizeEmailKey(senderIdOrEmail), me = normalizeEmailKey(currentUser.email), graph = getSocialGraph();
            const index = graph.requests.findIndex(r => normalizeEmailKey(r.from) === from && normalizeEmailKey(r.to) === me);
            if (index < 0) { showToast('La solicitud ya no está disponible.', 'error'); renderSocialSection(); return; }
            graph.requests = graph.requests.filter(r => !((normalizeEmailKey(r.from) === from && normalizeEmailKey(r.to) === me) || (normalizeEmailKey(r.from) === me && normalizeEmailKey(r.to) === from)));
            if (!areFriends(me, from, graph)) graph.friendships.push({ a: me, b: from, createdAt: Date.now() });
            saveSocialGraph(graph);
            notifyAccount(from, 'friendAccepted', 'Solicitud aceptada', `${currentUser.name} aceptó tu solicitud de amistad.`, { email: me });
            showToast('¡Ahora son amigos!', 'success'); renderSocialSection();
        }
        async function declineFriendRequest(senderIdOrEmail) {
            if (window.NexusBackend && NexusBackend.isReady()) {
                try {
                    const { data, error } = await NexusBackend.client.rpc('respond_nexus_friend_request', { p_sender_id: senderIdOrEmail, p_accept: false });
                    if (error || !data || !data.success) { showToast('La solicitud ya no está disponible.', 'error'); await NexusBackend.refreshSocial(); renderSocialSection(); return; }
                    await NexusBackend.refreshSocial();
                    renderSocialSection(); showToast('Solicitud eliminada.', 'info');
                } catch (err) {
                    console.error('NEXUS declineFriendRequest error:', err);
                    showToast('No se pudo rechazar la solicitud. Comprueba tu conexión e inténtalo de nuevo.', 'error');
                }
                return;
            }
            const from = normalizeEmailKey(senderIdOrEmail), me = normalizeEmailKey(currentUser && currentUser.email), graph = getSocialGraph();
            graph.requests = graph.requests.filter(r => !(normalizeEmailKey(r.from) === from && normalizeEmailKey(r.to) === me));
            saveSocialGraph(graph); renderSocialSection(); showToast('Solicitud eliminada.', 'info');
        }
        function renderSocialSection() {
            const loginWall = document.getElementById('social-login-wall'), content = document.getElementById('social-content');
            if (!loginWall || !content) return;
            if (!currentUser) {
                loginWall.classList.remove('hidden'); content.classList.add('hidden'); activeChatEmail = null; return;
            }
            loginWall.classList.add('hidden'); content.classList.remove('hidden');
            const myId = document.getElementById('social-my-id'); if (myId) myId.textContent = '#' + (currentUser.creationNumber || '—');
            const useRemote = Boolean(window.NexusBackend && NexusBackend.isReady());
            let incoming = [], outgoing = [], friends = [];
            if (useRemote) {
                const reqs = NexusBackend.state.friendRequests || [];
                const frs = NexusBackend.state.friendships || [];
                if (activeChatEmail && isRemoteFriend(activeChatEmail)) {
                    markConversationRead(currentUser.id, activeChatEmail);
                }
                incoming = reqs.filter(r => r.recipient_id === currentUser.id).map(r => getRemoteProfileObj(r.sender_id)).filter(Boolean);
                outgoing = reqs.filter(r => r.sender_id === currentUser.id).map(r => getRemoteProfileObj(r.recipient_id)).filter(Boolean);
                friends = frs.map(f => getRemoteProfileObj(f.user_low === currentUser.id ? f.user_high : f.user_low)).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name, 'es'));
            } else {
                const graph = getSocialGraph(), me = normalizeEmailKey(currentUser.email);
                if (activeChatEmail && areFriends(me, activeChatEmail, graph)) {
                    markConversationRead(me, activeChatEmail);
                }
                incoming = graph.requests.filter(r => normalizeEmailKey(r.to) === me).map(r => getPublicAccount(r.from)).filter(Boolean);
                outgoing = graph.requests.filter(r => normalizeEmailKey(r.from) === me).map(r => getPublicAccount(r.to)).filter(Boolean);
                friends = graph.friendships.map(pair => {
                    const a = normalizeEmailKey(pair.a), b = normalizeEmailKey(pair.b);
                    return a === me ? getPublicAccount(b) : b === me ? getPublicAccount(a) : null;
                }).filter(Boolean).sort((a,b) => a.name.localeCompare(b.name, 'es'));
            }
            const inCount = document.getElementById('social-incoming-count'); if (inCount) inCount.textContent = incoming.length;
            const friendCount = document.getElementById('social-friends-count'); if (friendCount) friendCount.textContent = friends.length;
            const incomingBox = document.getElementById('social-incoming-requests');
            if (incomingBox) incomingBox.innerHTML = incoming.length ? incoming.map(user => `<div class="rounded-xl bg-space-950/60 border border-gray-800 p-3"><div class="flex items-center gap-2"><div class="w-9 h-9 rounded-full overflow-hidden bg-space-800">${profileAvatarHTML(user)}</div><div class="min-w-0 flex-1"><p class="text-xs font-bold text-white truncate">${esc(user.name)}</p><p class="text-[10px] text-gray-500">ID #${user.creationNumber || '?'}</p></div></div><div class="flex gap-2 mt-2"><button onclick="acceptFriendRequest(decodeURIComponent('${inlineSafeArg(user.id || user.email)}'))" class="flex-1 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-space-950 text-[10px] font-extrabold">Aceptar</button><button onclick="declineFriendRequest(decodeURIComponent('${inlineSafeArg(user.id || user.email)}'))" class="px-3 py-2 rounded-lg bg-space-800 border border-gray-700 text-gray-400 text-[10px] font-bold">Rechazar</button></div></div>`).join('') : '<p class="text-xs text-gray-500">No tienes solicitudes pendientes.</p>';
            const outgoingBox = document.getElementById('social-outgoing-requests');
            if (outgoingBox) outgoingBox.innerHTML = outgoing.length ? outgoing.map(user => `<div class="flex items-center gap-2 rounded-lg bg-space-950/50 border border-gray-800 px-3 py-2"><div class="w-7 h-7 rounded-full overflow-hidden bg-space-800">${profileAvatarHTML(user)}</div><p class="text-[11px] text-gray-300 flex-1 truncate">${esc(user.name)} · #${user.creationNumber || '?'}</p><span class="text-[9px] text-amber-300"><i class="fa-regular fa-clock"></i> Pendiente</span></div>`).join('') : '<p class="text-xs text-gray-500">No has enviado solicitudes.</p>';
            const friendsBox = document.getElementById('social-friends-list');
            if (friendsBox) friendsBox.innerHTML = friends.length ? friends.map(user => socialUserCard(user, (RANKS[user.rank] || RANKS[0]).n)).join('') : '<p class="text-xs text-gray-500">Todavía no tienes amigos agregados. Busca un ID para empezar.</p>';
            renderFriendLookupResult();
            renderPrivateChat();
        }
        function openPrivateChat(idOrEmail) {
            if (!currentUser) { openAuthModal('login'); return; }
            if (window.NexusBackend && NexusBackend.isReady()) {
                if (!isRemoteFriend(idOrEmail)) { showToast('Solo puedes chatear con usuarios que hayas agregado como amigos.', 'error'); return; }
                activeChatEmail = idOrEmail;
                renderSocialSection();
                const input = document.getElementById('private-chat-input'); if (input) input.focus();
                return;
            }
            const other = normalizeEmailKey(idOrEmail);
            if (!areFriends(currentUser.email, other)) { showToast('Solo puedes chatear con usuarios que hayas agregado como amigos.', 'error'); return; }
            activeChatEmail = other; renderSocialSection();
            const input = document.getElementById('private-chat-input'); if (input) input.focus();
        }
        function closePrivateChat() { activeChatEmail = null; renderPrivateChat(); }
        function getPrivateMessagesStore() {
            try {
                const raw = store.getItem(PRIVATE_MESSAGES_KEY) || '{}';
                if (raw.length > 3_000_000) return {};
                const data = JSON.parse(raw);
                if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
                return Object.fromEntries(Object.entries(data).slice(-200).map(([key, items]) => [key,
                    Array.isArray(items) ? items.slice(-500).filter(message => message && typeof message.text === 'string' &&
                        message.text.length <= 1000 && typeof message.from === 'string' && typeof message.to === 'string') : []]));
            } catch (e) { return {}; }
        }
        function privateChatKey(emailA, emailB) { return [normalizeEmailKey(emailA), normalizeEmailKey(emailB)].sort().join('|'); }
        function markConversationRead(emailA, emailB) {
            if (window.NexusBackend && NexusBackend.isReady() && currentUser) {
                const hasUnread = (NexusBackend.state.privateMessages || []).some(m => m.recipient_id === currentUser.id && m.sender_id === emailB && !m.read_at);
                if (hasUnread) {
                    NexusBackend.state.privateMessages.forEach(m => {
                        if (m.recipient_id === currentUser.id && m.sender_id === emailB && !m.read_at) m.read_at = new Date().toISOString();
                    });
                    NexusBackend.client.rpc('mark_nexus_messages_read', { p_other_user_id: emailB }).catch(() => {});
                }
                return;
            }
            const me = normalizeEmailKey(emailA), other = normalizeEmailKey(emailB);
            if (!me || !other) return;
            const all = getPrivateMessagesStore(), key = privateChatKey(me, other);
            const messages = Array.isArray(all[key]) ? all[key] : [];
            let changed = false;
            messages.forEach(message => {
                if (normalizeEmailKey(message.to) === me && normalizeEmailKey(message.from) === other && !message.read) { message.read = true; changed = true; }
            });
            if (changed) { all[key] = messages; store.setItem(PRIVATE_MESSAGES_KEY, JSON.stringify(all)); }
            const users = readUsersSnapshot(), saved = users[me];
            if (saved && Array.isArray(saved.notifs)) {
                let notifChanged = false;
                saved.notifs.forEach(n => {
                    if (n.type === 'message' && n.meta && normalizeEmailKey(n.meta.email) === other && !n.read) { n.read = true; notifChanged = true; }
                });
                if (notifChanged) {
                    users[me] = saved; store.setItem('nexus_users', JSON.stringify(users));
                    if (currentUser && normalizeEmailKey(currentUser.email) === me) {
                        currentUser.notifs = saved.notifs;
                        store.setItem('nexus_user_v2', JSON.stringify(currentUser));
                        renderNotifs();
                    }
                }
            }
        }
        function renderPrivateChat(forceScroll = false) {
            const empty = document.getElementById('private-chat-empty'), active = document.getElementById('private-chat-active');
            if (!empty || !active) return;
            const useRemote = Boolean(window.NexusBackend && NexusBackend.isReady());
            const other = activeChatEmail && (useRemote ? getRemoteProfileObj(activeChatEmail) : getPublicAccount(activeChatEmail));
            const validFriend = useRemote ? (other && isRemoteFriend(other.id)) : (other && areFriends(currentUser && currentUser.email, other.email));
            const box = document.getElementById('private-chat-messages');
            if (!currentUser || !other || !validFriend) {
                activeChatEmail = null; empty.classList.remove('hidden'); active.classList.add('hidden');
                if (box) { box.innerHTML = ''; delete box.dataset.chatKey; }
                return;
            }
            empty.classList.add('hidden'); active.classList.remove('hidden');
            const name = document.getElementById('private-chat-name'), id = document.getElementById('private-chat-id'), avatar = document.getElementById('private-chat-avatar');
            if (name) name.textContent = other.name;
            if (id) id.textContent = 'ID #' + (other.creationNumber || '?');
            if (avatar) avatar.innerHTML = profileAvatarHTML(other);
            markConversationRead(currentUser.id || currentUser.email, other.id || other.email);
            const messages = useRemote
                ? (NexusBackend.state.privateMessages || []).filter(m =>
                    (m.sender_id === currentUser.id && m.recipient_id === other.id) ||
                    (m.sender_id === other.id && m.recipient_id === currentUser.id)
                  ).map(m => ({ own: m.sender_id === currentUser.id, text: m.body, createdAt: m.created_at ? new Date(m.created_at).getTime() : Date.now(), pending: Boolean(m._pending) }))
                : (getPrivateMessagesStore()[privateChatKey(currentUser.email, other.email)] || []).map(m => ({
                    own: normalizeEmailKey(m.from) === normalizeEmailKey(currentUser.email), text: m.text || '', createdAt: m.createdAt, pending: false
                  }));
            if (!box) return;
            const chatKey = String(other.id || other.email || '');
            const sameChat = box.dataset.chatKey === chatKey;
            const previousTop = box.scrollTop;
            const nearBottom = box.scrollHeight - previousTop - box.clientHeight < 90;
            const lastMessage = messages.length ? messages[messages.length - 1] : null;
            const shouldStick = forceScroll || !sameChat || nearBottom || !!(lastMessage && lastMessage.own);
            box.innerHTML = messages.length ? messages.map(message => {
                const own = message.own;
                return `<div class="flex ${own ? 'justify-end' : 'justify-start'}"><div class="max-w-[85%] rounded-2xl px-3 py-2.5 ${own ? 'bg-cyan-500/15 border border-cyan-500/25 text-cyan-50 rounded-br-sm' : 'bg-space-800 border border-gray-700 text-gray-200 rounded-bl-sm'} ${message.pending ? 'opacity-75' : ''}"><p class="text-xs whitespace-pre-wrap break-words">${esc(message.text || '')}</p><p class="text-[9px] mt-1 text-right ${own ? 'text-cyan-300/60' : 'text-gray-500'}">${message.pending ? 'Enviando… · ' : ''}${message.createdAt ? new Date(message.createdAt).toLocaleString('es-ES', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' }) : ''}</p></div></div>`;
            }).join('') : '<div class="h-full min-h-[250px] flex items-center justify-center text-center text-xs text-gray-500">Todavía no hay mensajes. ¡Saluda a tu amigo!</div>';
            box.dataset.chatKey = chatKey;
            if (shouldStick) box.scrollTop = box.scrollHeight;
            else box.scrollTop = previousTop;
        }
        let privateMessageSending = false;
        async function sendPrivateMessage() {
            if (!currentUser || !activeChatEmail) { showToast('Selecciona primero un amigo.', 'error'); return; }
            if (privateMessageSending) return;
            const useRemote = Boolean(window.NexusBackend && NexusBackend.isReady());
            const input = document.getElementById('private-chat-input');
            const message = String(input && input.value || '').trim();
            if (!message) return;
            if (message.length > 1000) { showToast('El mensaje no puede superar 1000 caracteres.', 'error'); return; }
            const recipient = activeChatEmail;
            if (useRemote) {
                if (!isRemoteFriend(recipient)) { showToast('La conversación ya no está disponible.', 'error'); return; }
                privateMessageSending = true;
                const tempId = 'pending-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
                const optimistic = {
                    id: tempId, _tempId: tempId, _pending: true,
                    sender_id: currentUser.id, recipient_id: recipient, body: message,
                    created_at: new Date().toISOString(), read_at: null
                };
                NexusBackend.state.privateMessages.push(optimistic);
                if (input) input.value = '';
                renderPrivateChat(true);
                try {
                    const { data, error } = await NexusBackend.client.rpc('send_nexus_private_message', { p_recipient_id: recipient, p_body: message });
                    if (error || !data || !data.success) {
                        NexusBackend.state.privateMessages = NexusBackend.state.privateMessages.filter(m => m._tempId !== tempId && m.id !== tempId);
                        if (input && !input.value && activeChatEmail === recipient) input.value = message;
                        if (activeChatEmail === recipient) renderPrivateChat(true);
                        const code = data && data.code;
                        showToast(
                            /rate limit/i.test((error && error.message) || '') ? 'Estás enviando mensajes muy rápido. Espera un momento.'
                                : code === 'not_friends' ? 'Solo puedes chatear con amigos aceptados.'
                                : code === 'invalid_body' ? 'El mensaje no es válido.'
                                : 'No se pudo enviar el mensaje. Inténtalo de nuevo.',
                            'error'
                        );
                        return;
                    }
                    const pendingIndex = NexusBackend.state.privateMessages.findIndex(m => m._tempId === tempId || m.id === tempId);
                    if (pendingIndex >= 0) {
                        const realIndex = data.message_id
                            ? NexusBackend.state.privateMessages.findIndex(m => !m._pending && String(m.id) === String(data.message_id))
                            : -1;
                        if (realIndex >= 0) NexusBackend.state.privateMessages.splice(pendingIndex, 1);
                        else {
                            const pending = NexusBackend.state.privateMessages[pendingIndex];
                            pending.id = data.message_id || tempId;
                            pending._pending = !data.message_id;
                            delete pending._tempId;
                        }
                    }
                    if (activeChatEmail === recipient) renderPrivateChat(true);
                    await NexusBackend.refreshSocial();
                    if (currentUser && typeof renderSocialSection === 'function') renderSocialSection();
                } catch (err) {
                    NexusBackend.state.privateMessages = NexusBackend.state.privateMessages.filter(m => m._tempId !== tempId && m.id !== tempId);
                    if (input && !input.value && activeChatEmail === recipient) input.value = message;
                    if (activeChatEmail === recipient) renderPrivateChat(true);
                    showToast('No se pudo enviar el mensaje. Comprueba tu conexión e inténtalo de nuevo.', 'error');
                } finally {
                    privateMessageSending = false;
                }
                return;
            }
            if (!areFriends(currentUser.email, recipient)) { showToast('La conversación ya no está disponible.', 'error'); return; }
            const all = getPrivateMessagesStore(), key = privateChatKey(currentUser.email, recipient);
            all[key] = Array.isArray(all[key]) ? all[key] : [];
            const messageRecord = { id: 'msg-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7), from: normalizeEmailKey(currentUser.email), to: recipient, text: message, createdAt: Date.now(), read: false };
            all[key].push(messageRecord);
            all[key] = all[key].slice(-500);
            store.setItem(PRIVATE_MESSAGES_KEY, JSON.stringify(all));
            const preview = message.length > 90 ? message.slice(0, 87) + '…' : message;
            notifyAccount(recipient, 'message', 'Nuevo mensaje privado', `${currentUser.name}: ${preview}`, { email: normalizeEmailKey(currentUser.email), messageId: messageRecord.id });
            if (input) input.value = '';
            renderPrivateChat(true);
        }

        function renderCommunityCreator() {
            const panel = document.getElementById('community-create-access');
            if (!panel) return;
            if (!currentUser) {
                panel.innerHTML = `<div class="glass-card rounded-3xl border border-gray-700 p-6 sm:p-8 text-center max-w-3xl mx-auto"><div class="w-16 h-16 mx-auto rounded-2xl bg-space-800 border border-gray-700 flex items-center justify-center text-2xl text-gray-400"><i class="fa-solid fa-user-lock"></i></div><h3 class="text-xl font-extrabold text-white mt-4">Inicia sesión para crear</h3><p class="text-sm text-gray-400 mt-2">El estudio de creación está reservado para usuarios que hayan comprado el rango máximo: <b class="text-amber-300">${RANKS[LAST_RANK].n}</b>.</p><button onclick="openAuthModal('login')" class="mt-5 px-5 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-white text-sm font-bold">Iniciar sesión</button></div>`;
                return;
            }
            if (currentUser.rank >= LAST_RANK) {
                panel.innerHTML = `<div class="relative overflow-hidden glass-card rounded-3xl border border-amber-500/40 p-6 sm:p-9 max-w-4xl mx-auto"><div class="absolute -right-10 -top-14 w-64 h-64 rounded-full bg-amber-500/10 blur-3xl pointer-events-none"></div><div class="relative z-10 flex flex-col md:flex-row md:items-center gap-6"><div class="w-16 h-16 shrink-0 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-3xl text-amber-300"><i class="fa-solid fa-crown"></i></div><div class="flex-1"><span class="text-[10px] font-extrabold uppercase tracking-widest text-amber-300">Estudio desbloqueado</span><h3 class="text-2xl font-extrabold text-white mt-1">Construye tu propio nivel</h3><p class="text-sm text-gray-400 mt-2">Como <b class="text-amber-300">${RANKS[LAST_RANK].n}</b>, puedes publicar retos científicos para que otros miembros de NEXUS los jueguen. Tus quizzes aparecen en la biblioteca de la comunidad.</p></div><button onclick="openCreator()" class="shrink-0 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-space-950 text-sm font-extrabold"><i class="fa-solid fa-plus mr-2"></i>Crear nuevo quiz</button></div><div class="relative z-10 grid grid-cols-3 gap-3 mt-7"><div class="rounded-xl bg-space-950/70 border border-gray-800 p-3 text-center"><p class="text-lg font-black text-emerald-300">5</p><p class="text-[10px] text-gray-500">Tokens · Nivel 1</p></div><div class="rounded-xl bg-space-950/70 border border-gray-800 p-3 text-center"><p class="text-lg font-black text-cyan-300">10</p><p class="text-[10px] text-gray-500">Tokens · Nivel 2</p></div><div class="rounded-xl bg-space-950/70 border border-gray-800 p-3 text-center"><p class="text-lg font-black text-violet-300">20</p><p class="text-[10px] text-gray-500">Tokens · Nivel 3</p></div></div><p class="relative z-10 text-[11px] text-gray-500 mt-4">Los autores no reciben Tokens al jugar sus propios quizzes. Los demás jugadores sí pueden ganar las recompensas indicadas.</p></div>`;
            } else {
                const rank = rankInfo(currentUser.rank);
                panel.innerHTML = `<div class="glass-card rounded-3xl border border-gray-700 p-6 sm:p-8 max-w-3xl mx-auto text-center"><div class="w-16 h-16 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-2xl text-amber-300"><i class="fa-solid fa-lock"></i></div><span class="inline-block mt-4 px-3 py-1 rounded-full bg-space-950 border border-gray-700 text-[10px] font-bold text-gray-400">RANGO ACTUAL · ${rank.short}</span><h3 class="text-xl font-extrabold text-white mt-3">El estudio todavía está bloqueado</h3><p class="text-sm text-gray-400 mt-2">Para publicar tus propios quizzes, primero debes comprar el último rango: <b class="text-amber-300">${RANKS[LAST_RANK].n}</b>. Sigue avanzando por los rangos en orden.</p><button onclick="navigateTo('memberships')" class="mt-5 px-5 py-3 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 text-violet-300 border border-violet-500/30 text-sm font-bold"><i class="fa-solid fa-shield-halved mr-2"></i>Ver rangos y niveles</button></div>`;
            }
        }

        function renderCommunity() {
            renderCommunityQuizzes();
            renderCommunityCreator();
        }

        function handleSearch() {
            renderArticles();
        }

        window.addEventListener('storage', function(event) {
            if (event.key === 'nexus_users' || event.key === 'nexus_user_v2') {
                renderLeaderboard(); renderSocialSection();
                if (currentUser && event.key === 'nexus_users') {
                    const refreshed = readUsersSnapshot()[normalizeEmailKey(currentUser.email)];
                    if (refreshed) currentUser.notifs = Array.isArray(refreshed.notifs) ? refreshed.notifs : [];
                    renderNotifs(); checkIncomingNotifications();
                }
            }
            if (event.key === SOCIAL_GRAPH_KEY || event.key === PRIVATE_MESSAGES_KEY) renderSocialSection();
            if (event.key === QUIZ_FEEDBACK_KEY) renderCommunityQuizzes();
            if (event.key === 'nexus_custom_quizzes') { try { const saved = JSON.parse(store.getItem('nexus_custom_quizzes') || '[]'); saved.forEach(q => { if (!articles.some(a => a.id === q.id)) articles.push(q); }); } catch (e) {} renderCommunityQuizzes(); }
        });

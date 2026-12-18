/* Cliente Supabase y capa de sincronización para NEXUS Science Hub.
 * Script clásico compartido con el resto de js/*.js; cargar después de supabase-config.js.
 */
(function () {
    const cfg = window.NEXUS_SUPABASE_CONFIG || {};
    const hasConfig = Boolean(
        window.supabase &&
        typeof window.supabase.createClient === 'function' &&
        typeof cfg.url === 'string' &&
        /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cfg.url.trim()) &&
        typeof cfg.publishableKey === 'string' &&
        cfg.publishableKey.trim().length > 20 &&
        !cfg.publishableKey.includes('TU_CLAVE')
    );

    const client = hasConfig
        ? window.supabase.createClient(cfg.url.trim(), cfg.publishableKey.trim(), {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true
            }
        })
        : null;

    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const signedUrlCache = new Map();
    let visibilityBound = false;

    const state = {
        authUser: null,
        session: null,
        leaderboard: [],
        globalChat: [],
        communityQuizzes: [],
        quizFeedback: {},
        friendRequests: [],
        friendships: [],
        privateMessages: [],
        profilesById: new Map(),
        recoveryMode: false,
        pollHandle: null,
        globalChatFloorId: null,
        globalChatSessionEpoch: 0,
        realtimeChannel: null,
        realtimeTimers: Object.create(null)
    };

    async function resolveSignedPaths(paths) {
        if (!client || !Array.isArray(paths)) return;
        const missing = [...new Set(paths.filter(p => typeof p === 'string' && p.includes('/') && !signedUrlCache.has(p)))];
        if (!missing.length) return;
        try {
            const chunks = [];
            for (let i = 0; i < missing.length; i += 40) chunks.push(missing.slice(i, i + 40));
            for (const batch of chunks) {
                const { data, error } = await client.functions.invoke('get-profile-media', {
                    body: { paths: batch }
                });
                if (!error && data && data.urls && typeof data.urls === 'object') {
                    Object.entries(data.urls).forEach(([k, v]) => {
                        if (typeof v === 'string' && v) signedUrlCache.set(k, v);
                    });
                }
            }
        } catch (err) {
            console.warn('NEXUS: no se pudieron firmar imágenes de perfil.', err);
        }
    }

    function mediaUrlFor(storagePath, gifUrl) {
        if (gifUrl && typeof gifUrl === 'string') return gifUrl;
        if (storagePath && signedUrlCache.has(storagePath)) return signedUrlCache.get(storagePath);
        return '';
    }

    function showNewAchievements(keys) {
        if (!Array.isArray(keys) || !keys.length || typeof ACH === 'undefined' || typeof showPopup !== 'function') return;
        keys.forEach(key => {
            const def = ACH.find(a => a[0] === key);
            if (!def) return;
            showPopup({
                kicker: '¡Logro desbloqueado!',
                title: def[2],
                text: def[3],
                icon: def[1],
                border: 'border-amber-500/50',
                glow: 'shadow-amber-500/30',
                iconBg: 'bg-amber-500/20 text-amber-300',
                kc: 'text-amber-400'
            });
        });
    }

    function mapNotifications(rows) {
        return (rows || []).map(row => ({
            id: row.id,
            type: row.kind || 'info',
            title: row.title || 'Notificación',
            text: row.body || '',
            t: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
            read: Boolean(row.is_read),
            meta: row.data && typeof row.data === 'object' ? row.data : {}
        }));
    }

    async function hydrateCurrentUser() {
        if (!client) return null;
        const { data: sessionData } = await client.auth.getSession();
        state.session = sessionData ? sessionData.session : null;
        if (!state.session || !state.session.user) {
            state.authUser = null;
            if (typeof currentUser !== 'undefined') currentUser = null;
            return null;
        }
        state.authUser = state.session.user;
        const uid = state.authUser.id;

        const [profRes, progRes, notifRes] = await Promise.all([
            client.from('profiles').select('id, display_name, avatar_path, cover_path, avatar_gif_url, cover_gif_url, creation_number, created_at').eq('id', uid).maybeSingle(),
            client.from('user_progress').select('tokens, earned_tokens, spent_tokens, rank, unlocked_articles, done_stages, achievements, shop_inventory, fails, talks').eq('user_id', uid).maybeSingle(),
            client.from('notifications').select('id, kind, title, body, data, is_read, created_at').eq('recipient_id', uid).order('created_at', { ascending: false }).limit(60)
        ]);

        const prof = profRes.data || {};
        const prog = progRes.data || {};
        const ownPaths = [prof.avatar_path, prof.cover_path].filter(Boolean);
        for (const p of ownPaths) {
            if (!signedUrlCache.has(p)) {
                try {
                    const { data: signed } = await client.storage.from('nexus-profiles').createSignedUrl(p, 3600);
                    if (signed && signed.signedUrl) signedUrlCache.set(p, signed.signedUrl);
                } catch (_) {}
            }
        }

        const userObj = normalizeUser({
            id: uid,
            email: String(state.authUser.email || '').toLowerCase(),
            name: prof.display_name || (state.authUser.user_metadata && state.authUser.user_metadata.display_name) || 'Investigador',
            creationNumber: Number(prof.creation_number) || 0,
            tokens: Number(prog.tokens ?? 20),
            earned: Number(prog.earned_tokens ?? 20),
            spent: Number(prog.spent_tokens ?? 0),
            rank: Number(prog.rank ?? 0),
            unlocked: Array.isArray(prog.unlocked_articles) ? prog.unlocked_articles : [],
            done: prog.done_stages && typeof prog.done_stages === 'object' ? prog.done_stages : {},
            ach: prog.achievements && typeof prog.achievements === 'object' ? prog.achievements : {},
            inv: prog.shop_inventory && typeof prog.shop_inventory === 'object' ? prog.shop_inventory : { m: [], f: [] },
            fails: Number(prog.fails ?? 0),
            talks: Number(prog.talks ?? 0),
            notifs: mapNotifications(notifRes.data),
            avatarPath: prof.avatar_path || '',
            coverPath: prof.cover_path || '',
            profilePhoto: mediaUrlFor(prof.avatar_path, prof.avatar_gif_url),
            profileCover: mediaUrlFor(prof.cover_path, prof.cover_gif_url),
            createdAt: prof.created_at ? new Date(prof.created_at).getTime() : Date.now()
        });
        userObj.id = uid;
        userObj.avatarPath = prof.avatar_path || '';
        userObj.coverPath = prof.cover_path || '';
        currentUser = userObj;
        return currentUser;
    }

    async function refreshLeaderboard() {
        if (!client) return [];
        const { data, error } = await client.rpc('get_public_leaderboard');
        if (error || !Array.isArray(data)) return state.leaderboard;
        const paths = data.flatMap(r => [r.avatar_path, r.cover_path]).filter(Boolean);
        await resolveSignedPaths(paths);
        state.leaderboard = data.map(r => {
            const row = {
                userId: r.user_id,
                creationNumber: Number(r.creation_number) || 0,
                name: r.display_name || 'Investigador',
                photo: mediaUrlFor(r.avatar_path, r.avatar_gif_url),
                cover: mediaUrlFor(r.cover_path, r.cover_gif_url),
                rank: Number(r.rank) || 0,
                score: Number(r.earned_tokens) || 0,
                tokens: Number(r.tokens) || 0,
                levels: Number(r.levels_completed) || 0,
                unlockedCount: Number(r.unlocked_count) || 0,
                ach: r.achievements && typeof r.achievements === 'object' ? r.achievements : {},
                createdAt: r.created_at
            };
            state.profilesById.set(row.userId, row);
            return row;
        });
        return state.leaderboard;
    }

    async function fetchProfilesByIds(ids) {
        if (!client || !Array.isArray(ids) || !ids.length) return;
        const unique = [...new Set(ids.filter(id => UUID_RE.test(String(id)) && !state.profilesById.has(id)))];
        if (!unique.length) return;
        const { data } = await client
            .from('profiles')
            .select('id, display_name, avatar_path, cover_path, avatar_gif_url, cover_gif_url, creation_number, created_at')
            .in('id', unique);
        if (!Array.isArray(data)) return;
        await resolveSignedPaths(data.flatMap(p => [p.avatar_path, p.cover_path]).filter(Boolean));
        data.forEach(p => {
            state.profilesById.set(p.id, {
                userId: p.id,
                creationNumber: Number(p.creation_number) || 0,
                name: p.display_name || 'Investigador',
                photo: mediaUrlFor(p.avatar_path, p.avatar_gif_url),
                cover: mediaUrlFor(p.cover_path, p.cover_gif_url),
                rank: 0,
                createdAt: p.created_at
            });
        });
    }

    async function refreshCommunity() {
        if (!client) return [];
        const { data: quizzes, error } = await client
            .from('community_quizzes')
            .select('id, creator_id, title, category, content, is_active, created_at')
            .order('created_at', { ascending: false })
            .limit(200);
        if (error || !Array.isArray(quizzes)) return state.communityQuizzes;

        const quizIds = quizzes.map(q => q.id);
        const creatorIds = quizzes.map(q => q.creator_id);
        let stagesData = [], commentsData = [], votesData = [];
        if (quizIds.length) {
            const [stRes, cmRes, vtRes] = await Promise.all([
                client.from('quiz_stages').select('quiz_id, stage_number, stage_data').in('quiz_id', quizIds),
                client.from('quiz_comments').select('id, quiz_id, author_id, body, created_at').in('quiz_id', quizIds).order('created_at', { ascending: true }),
                client.from('quiz_votes').select('quiz_id, voter_id, vote').in('quiz_id', quizIds)
            ]);
            stagesData = stRes.data || [];
            commentsData = cmRes.data || [];
            votesData = vtRes.data || [];
        }

        await fetchProfilesByIds([...creatorIds, ...commentsData.map(c => c.author_id)]);

        const stagesByQuiz = new Map();
        stagesData.forEach(s => {
            if (!stagesByQuiz.has(s.quiz_id)) stagesByQuiz.set(s.quiz_id, {});
            stagesByQuiz.get(s.quiz_id)['stage' + s.stage_number] = s.stage_data;
        });

        const feedbackMap = {};
        quizIds.forEach(id => { feedbackMap[id] = { votes: {}, comments: [] }; });
        votesData.forEach(v => {
            if (!feedbackMap[v.quiz_id]) feedbackMap[v.quiz_id] = { votes: {}, comments: [] };
            feedbackMap[v.quiz_id].votes[v.voter_id] = Number(v.vote);
        });
        commentsData.forEach(c => {
            const authorProf = state.profilesById.get(c.author_id) || {};
            if (!feedbackMap[c.quiz_id]) feedbackMap[c.quiz_id] = { votes: {}, comments: [] };
            feedbackMap[c.quiz_id].comments.push({
                id: c.id,
                authorId: c.author_id,
                name: authorProf.name || 'Investigador',
                creationNumber: authorProf.creationNumber || '?',
                text: c.body,
                createdAt: c.created_at ? new Date(c.created_at).getTime() : Date.now()
            });
        });
        state.quizFeedback = feedbackMap;

        const usedCovers = new Set();
        const mapped = quizzes.map(q => {
            const creatorProf = state.profilesById.get(q.creator_id) || {};
            const st = stagesByQuiz.get(q.id) || {};
            const img = typeof resolveMissingArticleImage === 'function'
                ? resolveMissingArticleImage({ id: q.id, title: q.title, content: q.content, category: q.category }, usedCovers)
                : '';
            if (img && typeof imageKey === 'function') usedCovers.add(imageKey(img));
            return {
                id: q.id,
                fromSupabase: true,
                createdAt: q.created_at ? new Date(q.created_at).getTime() : Date.now(),
                isActive: q.is_active !== false,
                title: q.title,
                category: q.category,
                author: creatorProf.name || 'Investigador',
                creatorId: q.creator_id,
                readTime: '2 min',
                tokensCost: 0,
                minEarned: 0,
                minRank: 0,
                icon: 'fa-flask',
                grad: 'from-cyan-500 to-violet-800',
                content: q.content,
                image: img,
                simType: (typeof SIM_BY_CAT !== 'undefined' && SIM_BY_CAT[q.category]) || 'solar',
                unlockedBy: [],
                stages: {
                    stage1: { reward: 5, ...(st.stage1 || {}) },
                    stage2: { reward: 10, ...(st.stage2 || {}) },
                    stage3: { reward: 20, ...(st.stage3 || {}) }
                }
            };
        });

        state.communityQuizzes = mapped;
        if (typeof articles !== 'undefined') {
            const official = articles.filter(a => !a.fromSupabase && !(typeof isCommunityQuiz === 'function' && isCommunityQuiz(a)));
            articles = official.concat(mapped);
        }
        return mapped;
    }

    function mapGlobalChatRow(m) {
        const prof = state.profilesById.get(m.sender_id) || {};
        return {
            id: m.id,
            senderId: m.sender_id,
            name: prof.name || 'Investigador',
            creationNumber: prof.creationNumber || '?',
            photo: prof.photo || '',
            text: m.body,
            createdAt: m.created_at ? new Date(m.created_at).getTime() : Date.now()
        };
    }

    // El chat global visible pertenece solo a esta carga/inicio de sesión.
    // La línea base usa el id (bigint identity) para no depender del reloj del cliente.
    async function resetGlobalChatSession() {
        const epoch = ++state.globalChatSessionEpoch;
        state.globalChat = [];
        state.globalChatFloorId = null;
        if (!client) return null;
        let floor = 0;
        try {
            const { data, error } = await client
                .from('global_chat')
                .select('id')
                .order('id', { ascending: false })
                .limit(1);
            if (!error && Array.isArray(data) && data.length) floor = Number(data[0].id) || 0;
        } catch (err) {
            console.warn('NEXUS: no se pudo establecer la línea base del chat global.', err);
        }
        if (epoch === state.globalChatSessionEpoch) {
            state.globalChatFloorId = floor;
            // Descarta cualquier mensaje anterior al inicio de sesión que haya podido
            // entrar por Realtime mientras se consultaba la línea base.
            state.globalChat = (state.globalChat || []).filter(message =>
                message && (Number(message.id) > floor || !Number.isFinite(Number(message.id)))
            );
        }
        return floor;
    }

    async function ingestGlobalChatRow(row) {
        if (!client || !row || row.id == null) return;
        const floor = Number(state.globalChatFloorId || 0);
        if (floor > 0 && Number(row.id) <= floor) return;
        await fetchProfilesByIds([row.sender_id]);
        const message = mapGlobalChatRow(row);
        const index = state.globalChat.findIndex(m => String(m.id) === String(message.id));
        if (index >= 0) state.globalChat[index] = { ...state.globalChat[index], ...message };
        else state.globalChat.push(message);
        state.globalChat.sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0) || (a.createdAt || 0) - (b.createdAt || 0));
        if (state.globalChat.length > 500) state.globalChat = state.globalChat.slice(-500);
        if (typeof renderGlobalChat === 'function' && typeof communityView !== 'undefined' && communityView === 'global') {
            renderGlobalChat();
        }
    }

    async function refreshGlobalChat() {
        if (!client) return [];
        if (state.globalChatFloorId == null) await resetGlobalChatSession();
        const floor = Number(state.globalChatFloorId || 0);
        const { data, error } = await client
            .from('global_chat')
            .select('id, sender_id, body, created_at')
            .gt('id', floor)
            .order('id', { ascending: false })
            .limit(500);
        if (error || !Array.isArray(data)) return state.globalChat;
        const ordered = data.slice().reverse();
        await fetchProfilesByIds([
            ...ordered.map(m => m.sender_id),
            ...(state.globalChat || []).map(m => m && m.senderId).filter(Boolean)
        ]);
        // Conserva los mensajes que Realtime pudo insertar mientras la consulta estaba en vuelo.
        const byId = new Map(ordered.map(row => {
            const message = mapGlobalChatRow(row);
            return [String(message.id), message];
        }));
        (state.globalChat || []).forEach(message => {
            if (!message || message.id == null) return;
            const key = String(message.id);
            if (!byId.has(key) && (Number(message.id) > floor || !Number.isFinite(Number(message.id)))) byId.set(key, message);
        });
        state.globalChat = Array.from(byId.values())
            .sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0) || (a.createdAt || 0) - (b.createdAt || 0))
            .slice(-500);
        return state.globalChat;
    }

    async function refreshSocial() {
        if (!client || !state.authUser) {
            state.friendRequests = [];
            state.friendships = [];
            state.privateMessages = [];
            return;
        }
        const uid = state.authUser.id;
        const [reqRes, frRes, msgRes] = await Promise.all([
            client.from('friend_requests').select('id, sender_id, recipient_id, status, created_at').eq('status', 'pending').or(`sender_id.eq.${uid},recipient_id.eq.${uid}`),
            client.from('friendships').select('user_low, user_high, created_at').or(`user_low.eq.${uid},user_high.eq.${uid}`),
            // Los 500 mensajes MÁS RECIENTES (antes se pedían los 500 más antiguos y los nuevos desaparecían).
            client.from('messages').select('id, sender_id, recipient_id, body, created_at, read_at').or(`sender_id.eq.${uid},recipient_id.eq.${uid}`).order('created_at', { ascending: false }).limit(500)
        ]);
        // Ante un fallo transitorio de red se conserva lo ya cargado en vez de vaciar la lista.
        if (!reqRes.error && Array.isArray(reqRes.data)) state.friendRequests = reqRes.data;
        if (!frRes.error && Array.isArray(frRes.data)) state.friendships = frRes.data;

        const current = Array.isArray(state.privateMessages) ? state.privateMessages : [];
        const pending = current.filter(m => m && m._pending);
        const existing = current.filter(m => m && !m._pending);
        let rows;
        if (!msgRes.error && Array.isArray(msgRes.data)) {
            const fetched = msgRes.data.slice().reverse();
            const fetchedIds = new Set(fetched.map(r => String(r.id)));
            // Conserva mensajes que Realtime pudo insertar mientras la consulta estaba en vuelo,
            // sin dejar crecer la lista más allá de los 500 más recientes.
            rows = fetched.concat(existing.filter(m => m.id != null && !fetchedIds.has(String(m.id))))
                .sort((a, b) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime())
                .slice(-500);
        } else {
            rows = existing;
        }
        const unmatchedPending = msgRes.error ? pending : pending.filter(p => !rows.some(r =>
            !r._pending && r.sender_id === p.sender_id && r.recipient_id === p.recipient_id && r.body === p.body
        ));
        state.privateMessages = rows.concat(unmatchedPending).sort((a, b) => {
            if (a._pending && !b._pending) return 1;
            if (!a._pending && b._pending) return -1;
            return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
        });
        const peerIds = [
            ...state.friendRequests.flatMap(r => [r.sender_id, r.recipient_id]),
            ...state.friendships.flatMap(f => [f.user_low, f.user_high]),
            ...rows.flatMap(m => [m.sender_id, m.recipient_id])
        ];
        await fetchProfilesByIds(peerIds);
    }

    async function refreshAll(options = {}) {
        if (!client) return;
        if (options.resetGlobalChat) await resetGlobalChatSession();
        await Promise.all([
            hydrateCurrentUser(),
            refreshLeaderboard(),
            refreshCommunity(),
            refreshGlobalChat()
        ]);
        await refreshSocial();
        if (options.render !== false && typeof updateUI === 'function') {
            updateUI();
            if (typeof communityView !== 'undefined' && communityView === 'global' && typeof renderGlobalChat === 'function') {
                renderGlobalChat();
            }
        }
    }

    function scheduleRealtime(key, fn, delay = 140) {
        if (state.realtimeTimers[key]) clearTimeout(state.realtimeTimers[key]);
        state.realtimeTimers[key] = setTimeout(() => {
            delete state.realtimeTimers[key];
            Promise.resolve().then(fn).catch(err => console.warn('NEXUS Realtime (' + key + '):', err));
        }, delay);
    }

    async function handlePrivateMessageRow(row, eventType) {
        if (!row || !state.authUser) return;
        const uid = state.authUser.id;
        if (eventType === 'DELETE') {
            if (row.id == null) return;
            if (row.sender_id && row.sender_id !== uid && row.recipient_id !== uid) return;
            state.privateMessages = (state.privateMessages || []).filter(m => String(m.id) !== String(row.id));
        } else {
            if (!row.sender_id || !row.recipient_id) return;
            if (row.sender_id !== uid && row.recipient_id !== uid) return;
            // Si el mensaje propio llega por Realtime antes de que responda el RPC,
            // retiramos el globo optimista para no duplicarlo.
            if (row.sender_id === uid) {
                state.privateMessages = (state.privateMessages || []).filter(m => !(
                    m._pending && m.sender_id === row.sender_id && m.recipient_id === row.recipient_id && m.body === row.body
                ));
            }
            const index = state.privateMessages.findIndex(m => !m._pending && String(m.id) === String(row.id));
            if (index >= 0) state.privateMessages[index] = { ...state.privateMessages[index], ...row, _pending: false };
            else state.privateMessages.push(row);
            state.privateMessages.sort((a, b) => {
                if (a._pending && !b._pending) return 1;
                if (!a._pending && b._pending) return -1;
                return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
            });
            await fetchProfilesByIds([row.sender_id, row.recipient_id]);
        }
        if (typeof currentUser !== 'undefined' && currentUser) {
            if (typeof renderSocialSection === 'function') renderSocialSection();
            else if (typeof renderPrivateChat === 'function') renderPrivateChat();
        }
    }

    async function handleNotificationRow(row) {
        if (!row || !state.authUser || row.recipient_id !== state.authUser.id) return;
        const previousIds = new Set(
            (typeof currentUser !== 'undefined' && currentUser && Array.isArray(currentUser.notifs) ? currentUser.notifs : [])
                .map(n => String(n.id || ''))
        );
        await hydrateCurrentUser();
        if (typeof renderNotifs === 'function' && typeof currentUser !== 'undefined' && currentUser) renderNotifs();
        const notif = typeof currentUser !== 'undefined' && currentUser && Array.isArray(currentUser.notifs)
            ? currentUser.notifs.find(n => String(n.id) === String(row.id))
            : null;
        if (!notif || notif.read || previousIds.has(String(row.id))) return;
        if (document.visibilityState === 'visible') {
            if (typeof showToast === 'function') showToast(notif.title + (notif.text ? ': ' + notif.text : ''), notif.type === 'message' ? 'info' : 'success');
        } else if (typeof showIncomingBrowserNotification === 'function') {
            showIncomingBrowserNotification(notif);
        }
    }

    async function refreshLiveViews() {
        if (!client) return;
        try {
            await Promise.all([hydrateCurrentUser(), refreshGlobalChat()]);
            await refreshSocial();
            if (typeof currentUser !== 'undefined' && currentUser) {
                if (typeof renderNotifs === 'function') renderNotifs();
                if (typeof renderSocialSection === 'function') renderSocialSection();
            }
            if (typeof renderGlobalChat === 'function' && typeof communityView !== 'undefined' && communityView === 'global') {
                renderGlobalChat();
            }
        } catch (err) {
            console.warn('NEXUS live refresh:', err);
        }
    }

    function setupRealtime() {
        if (!client || state.realtimeChannel) return;
        try {
            const channel = client.channel('nexus-live-sync');
            channel
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'global_chat' }, payload => {
                    ingestGlobalChatRow(payload.new).catch(err => console.warn('NEXUS chat global Realtime:', err));
                })
                .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, payload => {
                    const row = payload.eventType === 'DELETE' ? payload.old : payload.new;
                    handlePrivateMessageRow(row, payload.eventType).catch(err => console.warn('NEXUS mensajes Realtime:', err));
                })
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, payload => {
                    handleNotificationRow(payload.new).catch(err => console.warn('NEXUS notificaciones Realtime:', err));
                })
                .on('postgres_changes', { event: '*', schema: 'public', table: 'friend_requests' }, () => {
                    scheduleRealtime('social', async () => {
                        await refreshSocial();
                        if (typeof currentUser !== 'undefined' && currentUser && typeof renderSocialSection === 'function') renderSocialSection();
                    });
                })
                .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, () => {
                    scheduleRealtime('social', async () => {
                        await refreshSocial();
                        if (typeof currentUser !== 'undefined' && currentUser && typeof renderSocialSection === 'function') renderSocialSection();
                    });
                })
                .on('postgres_changes', { event: '*', schema: 'public', table: 'community_quizzes' }, () => {
                    scheduleRealtime('community', async () => {
                        await refreshCommunity();
                        if (typeof renderCommunity === 'function') renderCommunity();
                        if (typeof renderArticles === 'function') renderArticles();
                    });
                })
                .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_comments' }, () => {
                    scheduleRealtime('community', async () => {
                        await refreshCommunity();
                        if (typeof renderCommunityQuizzes === 'function') renderCommunityQuizzes();
                    });
                })
                .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_votes' }, () => {
                    scheduleRealtime('community', async () => {
                        await refreshCommunity();
                        if (typeof renderCommunityQuizzes === 'function') renderCommunityQuizzes();
                    });
                })
                .subscribe(status => {
                    if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') console.warn('NEXUS Realtime:', status);
                });
            state.realtimeChannel = channel;
        } catch (err) {
            console.warn('NEXUS: no se pudo iniciar Realtime; se usará el sondeo periódico.', err);
        }
    }

    function teardownRealtime() {
        if (!client || !state.realtimeChannel) return;
        const channel = state.realtimeChannel;
        state.realtimeChannel = null;
        try { client.removeChannel(channel); } catch (err) { console.warn('NEXUS Realtime cleanup:', err); }
    }

    async function init() {
        if (!client) return;
        const { error: schemaError } = await client.from('ranks_catalog').select('rank').limit(1);
        if (schemaError) throw schemaError;

        const syncRealtimeAuth = session => {
            if (!client.realtime || typeof client.realtime.setAuth !== 'function') return;
            try { client.realtime.setAuth((session && session.access_token) || null); } catch (err) { console.warn('NEXUS Realtime auth:', err); }
        };

        client.auth.onAuthStateChange((event, session) => {
            if (event === 'SIGNED_OUT') {
                state.session = null;
                state.authUser = null;
                syncRealtimeAuth(null);
                teardownRealtime();
                if (typeof currentUser !== 'undefined') currentUser = null;
                resetGlobalChatSession().then(() => refreshAll()).catch(err => console.warn('NEXUS refresh:', err));
                return;
            }
            if (event === 'SIGNED_IN') {
                state.session = session || null;
                syncRealtimeAuth(session);
                // Re-suscribe con el token nuevo para que Realtime aplique las políticas RLS del usuario actual.
                teardownRealtime();
                setupRealtime();
                resetGlobalChatSession().then(() => refreshAll()).catch(err => console.warn('NEXUS refresh:', err));
                return;
            }
            if (event === 'TOKEN_REFRESHED') {
                state.session = session || null;
                syncRealtimeAuth(session);
                return;
            }
            if (event === 'PASSWORD_RECOVERY') {
                state.recoveryMode = true;
                syncRealtimeAuth(session);
                if (typeof openAuthModal === 'function') openAuthModal('login');
                if (typeof showRecoveryNewPasswordForm === 'function') showRecoveryNewPasswordForm();
            }
        });

        // Asegura el token persistido antes de abrir el canal Realtime.
        try {
            const { data: sessionData } = await client.auth.getSession();
            if (sessionData && sessionData.session) {
                state.session = sessionData.session;
                syncRealtimeAuth(sessionData.session);
            }
        } catch (_) {}
        setupRealtime();
        await resetGlobalChatSession();
        await refreshAll();

        if (!visibilityBound) {
            visibilityBound = true;
            document.addEventListener('visibilitychange', () => {
                if (!document.hidden) refreshLiveViews();
            });
        }
        if (!state.pollHandle) {
            state.pollHandle = window.setInterval(() => {
                if (document.hidden) return;
                refreshLiveViews();
            }, 6000);
        }
    }

    window.NexusBackend = {
        client,
        state,
        isReady: () => Boolean(client),
        isUuid: v => UUID_RE.test(String(v || '')),
        mediaUrlFor,
        resolveSignedPaths,
        showNewAchievements,
        hydrateCurrentUser,
        refreshLeaderboard,
        refreshCommunity,
        refreshGlobalChat,
        resetGlobalChatSession,
        ingestGlobalChatRow,
        refreshSocial,
        refreshAll,
        init
    };
})();

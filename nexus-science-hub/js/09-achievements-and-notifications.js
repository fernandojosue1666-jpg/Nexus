/* Logros y notificaciones. Archivo clásico compartido con el resto de js/*.js; respeta el orden del index.html. */
const ACH = [
            ['first_step', 'fa-flag', 'Primer paso', 'Supera tu primer nivel de quiz.', 0, u => Object.keys(u.done).length >= 1],
            ['explorer', 'fa-unlock', 'Explorador', 'Desbloquea tu primer artículo premium.', 0, u => u.unlocked.length >= 1],
            ['collector', 'fa-gem', 'Coleccionista', 'Desbloquea 3 artículos premium.', 0, u => u.unlocked.length >= 3],
            ['curator', 'fa-landmark', 'Curador del Nexus', 'Desbloquea todos los artículos premium.', 0, u => u.unlocked.length >= articles.filter(a => a.tokensCost > 0).length],
            ['perfect', 'fa-star', 'Perfeccionista', 'Supera los 3 niveles de un mismo artículo.', 0, u => articles.some(a => [1, 2, 3].every(n => u.done[a.id + '_' + n]))],
            ['scholar', 'fa-graduation-cap', 'Erudito', 'Supera 10 niveles en total.', 0, u => Object.keys(u.done).length >= 10],
            ['polymath', 'fa-book-atlas', 'Polímata', 'Supera niveles en las 4 áreas científicas.', 0, u => new Set(Object.keys(u.done).map(k => (articles.find(a => a.id === k.split('_')[0]) || {}).category)).size >= 4],
            ['saver', 'fa-piggy-bank', 'Ahorrador', 'Ten 200 Tokens a la vez.', 0, u => u.tokens >= 200],
            ['senior', 'fa-flask', 'Investigador Senior', 'Alcanza 100 Tokens ganados.', 0, u => u.earned >= 100],
            ['master', 'fa-atom', 'Maestro Cuántico', 'Alcanza 300 Tokens ganados.', 0, u => u.earned >= 300]
        ];

        function checkAchievements(ctx = {}) {
            if (!currentUser) return;
            ACH.forEach(a => {
                if (currentUser.ach[a[0]] || !a[5](currentUser, ctx)) return;
                currentUser.ach[a[0]] = Date.now();
                notify('achievement', a[2], a[3]);
                showPopup({ kicker: '¡Logro desbloqueado!', title: a[2], text: a[3], icon: a[1], border: 'border-amber-500/50', glow: 'shadow-amber-500/30', iconBg: 'bg-amber-500/20 text-amber-300', kc: 'text-amber-400' });
            });
            saveUserToStorage();
        }

        let pokes = 0, pokeT = 0;
        function logoPoke() { const n = Date.now(); pokes = n - pokeT < 1500 ? pokes + 1 : 1; pokeT = n; if (pokes >= 7) { pokes = 0; checkAchievements({ poke: true }); } }

        const NI = {
            achievement: ['fa-trophy', 'text-amber-400'], rank: ['fa-arrow-up-right-dots', 'text-violet-400'],
            unlock: ['fa-unlock', 'text-emerald-400'], info: ['fa-bell', 'text-cyan-400'],
            friendRequest: ['fa-user-plus', 'text-pink-400'], friendAccepted: ['fa-user-check', 'text-emerald-400'],
            message: ['fa-message', 'text-cyan-300']
        };
        const BROWSER_NOTIF_PREF_KEY = 'nexus_browser_notifications_enabled';
        let notificationWatchEmail = null;
        let notificationWatchIds = new Set();
        function notificationId(n, index = 0) { return String(n && (n.id || `${n.type || 'notice'}-${n.t || 0}-${index}-${n.text || ''}`)); }
        function resetNotificationWatch() {
            notificationWatchEmail = currentUser ? normalizeEmailKey(currentUser.email) : null;
            const list = currentUser && Array.isArray(currentUser.notifs) ? currentUser.notifs : [];
            notificationWatchIds = new Set(list.map((n, i) => notificationId(n, i)));
        }
        function notify(type, title, text) {
            if (!currentUser) return;
            currentUser.notifs = Array.isArray(currentUser.notifs) ? currentUser.notifs : [];
            currentUser.notifs.unshift({ id: 'nexus-notif-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9), type, title, text, t: Date.now(), read: false });
            currentUser.notifs = currentUser.notifs.slice(0, 60);
            saveUserToStorage(); renderNotifs();
            if (notificationWatchEmail !== normalizeEmailKey(currentUser.email)) resetNotificationWatch();
            currentUser.notifs.forEach((n, i) => notificationWatchIds.add(notificationId(n, i)));
        }
        function renderNotifs() {
            if (!currentUser) return;
            currentUser.notifs = Array.isArray(currentUser.notifs) ? currentUser.notifs : [];
            const n = currentUser.notifs, un = n.filter(x => !x.read).length, b = document.getElementById('notif-badge');
            if (b) { b.textContent = un > 9 ? '9+' : un; b.classList.toggle('hidden', !un); b.classList.toggle('flex', !!un); }
            const list = document.getElementById('notif-list');
            if (list) list.innerHTML = n.length ? n.map((x, index) => {
                const i = NI[x.type] || NI.info;
                const action = x.type === 'message' && (x.meta && (x.meta.user_id || x.meta.email))
                    ? `<button onclick="openNotificationTarget('message','${inlineSafeArg(x.meta.user_id || x.meta.email)}')" class="mt-1 text-[10px] font-bold text-cyan-300 hover:text-cyan-200">Abrir conversación</button>`
                    : (x.type === 'friendRequest' ? `<button onclick="openNotificationTarget('friend','')" class="mt-1 text-[10px] font-bold text-pink-300 hover:text-pink-200">Ver solicitud</button>` : '');
                return `<div class="flex gap-3 px-4 py-3 border-b border-gray-800/60 ${x.read ? '' : 'bg-cyan-500/5'}"><i class="fa-solid ${i[0]} ${i[1]} mt-1"></i><div class="min-w-0 flex-1"><div class="text-xs font-bold text-white">${esc(x.title)}</div><div class="text-[11px] text-gray-400">${esc(x.text)}</div><div class="text-[10px] text-gray-600 mt-0.5">${new Date(x.t || Date.now()).toLocaleString('es', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</div>${action}</div></div>`;
            }).join('') : '<p class="px-4 py-6 text-center text-xs text-gray-500">No tienes notificaciones.</p>';
            const status = document.getElementById('notif-browser-status'), toggle = document.getElementById('notif-browser-toggle');
            const supported = 'Notification' in window;
            const enabled = supported && Notification.permission === 'granted' && store.getItem(BROWSER_NOTIF_PREF_KEY) === 'on';
            if (status) status.textContent = !supported ? 'Avisos del navegador no disponibles en este contexto' : enabled ? 'Avisos de escritorio activados' : Notification.permission === 'denied' ? 'Permiso bloqueado en el navegador' : 'Avisos del navegador desactivados';
            if (toggle) toggle.textContent = enabled ? 'Desactivar' : 'Activar avisos';
        }
        function toggleBrowserNotifications() {
            if (!('Notification' in window)) { showToast('Este navegador no permite notificaciones de escritorio desde esta página. Usa el aviso dentro de NEXUS.', 'info'); return; }
            const currentlyEnabled = Notification.permission === 'granted' && store.getItem(BROWSER_NOTIF_PREF_KEY) === 'on';
            if (currentlyEnabled) {
                store.setItem(BROWSER_NOTIF_PREF_KEY, 'off');
                showToast('Avisos del navegador desactivados. Seguirás viendo el contador dentro de NEXUS.', 'info');
                renderNotifs(); return;
            }
            if (Notification.permission === 'denied') {
                showToast('El permiso está bloqueado. Cámbialo en los ajustes del sitio de tu navegador.', 'error');
                renderNotifs(); return;
            }
            Notification.requestPermission().then(permission => {
                if (permission === 'granted') {
                    store.setItem(BROWSER_NOTIF_PREF_KEY, 'on');
                    showToast('¡Avisos de escritorio activados!', 'success');
                } else {
                    store.setItem(BROWSER_NOTIF_PREF_KEY, 'off');
                    showToast('No se concedió el permiso de notificaciones.', 'info');
                }
                renderNotifs();
            }).catch(() => showToast('No se pudo solicitar el permiso de notificaciones.', 'error'));
        }
        function openNotificationTarget(kind, encodedEmail) {
            const email = encodedEmail ? decodeURIComponent(encodedEmail) : null;
            const panel = document.getElementById('notif-panel'); if (panel) panel.classList.add('hidden');
            if (currentUser) {
                currentUser.notifs.forEach(n => {
                    if (kind === 'friend' && n.type === 'friendRequest') n.read = true;
                    if (kind === 'message' && n.type === 'message' && n.meta && normalizeEmailKey(n.meta.email) === normalizeEmailKey(email)) n.read = true;
                });
                saveUserToStorage(); renderNotifs();
            }
            navigateTo('social');
            if (kind === 'message' && email) openPrivateChat(email);
        }
        function showIncomingBrowserNotification(n) {
            if (!('Notification' in window) || Notification.permission !== 'granted' || store.getItem(BROWSER_NOTIF_PREF_KEY) !== 'on') return;
            const notice = new Notification(String(n.title || 'NEXUS'), { body: String(n.text || 'Tienes una nueva actividad.'), tag: notificationId(n), renotify: false, icon: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#111827"/><text x="32" y="43" font-size="38" text-anchor="middle" fill="#22d3ee">✦</text></svg>') });
            notice.onclick = () => {
                window.focus();
                if (n.type === 'message' && n.meta && n.meta.email) openNotificationTarget('message', inlineSafeArg(n.meta.email));
                else openNotificationTarget('friend', '');
                notice.close();
            };
        }
        function checkIncomingNotifications() {
            if (!currentUser) { notificationWatchEmail = null; notificationWatchIds = new Set(); return; }
            const email = normalizeEmailKey(currentUser.email);
            const latestUser = readUsersSnapshot()[email];
            if (latestUser && Array.isArray(latestUser.notifs)) currentUser.notifs = latestUser.notifs;
            if (notificationWatchEmail !== email) { resetNotificationWatch(); renderNotifs(); return; }
            const list = Array.isArray(currentUser.notifs) ? currentUser.notifs : [];
            list.forEach((n, i) => {
                const id = notificationId(n, i);
                if (!notificationWatchIds.has(id)) {
                    notificationWatchIds.add(id);
                    if (!n.read && (n.type === 'message' || n.type === 'friendRequest')) {
                        if (document.visibilityState === 'visible') showToast(n.title + ': ' + n.text, n.type === 'message' ? 'info' : 'success');
                        else showIncomingBrowserNotification(n);
                    }
                }
            });
            renderNotifs();
        }
        async function toggleNotifs() {
            const p = document.getElementById('notif-panel'); p.classList.toggle('hidden');
            if (!p.classList.contains('hidden') && currentUser) {
                currentUser.notifs.forEach(x => { x.read = true; });
                if (window.NexusBackend && NexusBackend.isReady() && currentUser.id) {
                    NexusBackend.client.from('notifications').update({ is_read: true }).eq('recipient_id', currentUser.id).eq('is_read', false).then(() => {});
                } else {
                    saveUserToStorage();
                }
                renderNotifs();
            }
        }
        async function clearNotifs() {
            if (!currentUser) return;
            currentUser.notifs = [];
            if (window.NexusBackend && NexusBackend.isReady() && currentUser.id) {
                await NexusBackend.client.from('notifications').delete().eq('recipient_id', currentUser.id);
                renderNotifs();
                return;
            }
            const users = readUsersSnapshot(), email = normalizeEmailKey(currentUser.email);
            if (users[email]) { users[email].notifs = []; store.setItem('nexus_users', JSON.stringify(users)); }
            saveUserToStorage(); resetNotificationWatch(); renderNotifs();
        }
        let notificationPollHandle = null;
        function startNotificationPolling() {
            if (notificationPollHandle) return;
            resetNotificationWatch();
            notificationPollHandle = window.setInterval(checkIncomingNotifications, 2500);
            document.addEventListener('visibilitychange', () => { if (!document.hidden) checkIncomingNotifications(); });
        }
        document.addEventListener('click', e => { const m = document.getElementById('notif-menu'); if (m && !m.contains(e.target)) document.getElementById('notif-panel').classList.add('hidden'); });

        const popQ = []; let popBusy = false;
        function showPopup(o) { popQ.push(o); if (!popBusy) nextPopup(); }
        function nextPopup() {
            const o = popQ.shift(); if (!o) { popBusy = false; return; } popBusy = true;
            const el = document.createElement('div'); el.className = 'fixed top-20 inset-x-0 z-[95] flex justify-center px-4 pointer-events-none';
            el.innerHTML = `<div class="animate-modal w-full max-w-sm rounded-2xl p-4 flex items-center gap-4 border ${o.border} bg-space-900/95 backdrop-blur-xl shadow-2xl ${o.glow}"><div class="w-14 h-14 shrink-0 rounded-xl flex items-center justify-center text-2xl ${o.iconBg}"><i class="fa-solid ${o.icon}"></i></div><div class="min-w-0"><div class="text-[10px] font-extrabold uppercase tracking-widest ${o.kc}">${o.kicker}</div><div class="text-base font-extrabold text-white leading-tight">${esc(o.title)}</div><div class="text-xs text-gray-400">${esc(o.text)}</div></div></div>`;
            document.body.appendChild(el);
            Amb.chime();
            setTimeout(() => { el.style.transition = 'opacity .5s'; el.style.opacity = 0; setTimeout(() => { el.remove(); nextPopup(); }, 500); }, 3800);
        }

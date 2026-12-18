/* Tienda, NEXI y vistas de perfil. Archivo clásico compartido con el resto de js/*.js; respeta el orden del index.html. */
// ===== TIENDA DE NEXI =====
        const SHOP_MODELS = [
            { id: 'm-axo', name: 'Ajolote', price: 90, haggle: true, sim: 'axolotl', icon: 'fa-fish', desc: 'Anfibio mexicano que conserva sus branquias externas toda la vida y puede regenerar extremidades, corazón e incluso partes del cerebro.', fun: 'En estado salvaje solo vive en los canales de Xochimilco y está en peligro crítico.' },
            { id: 'm-jelly', name: 'Medusa luna', price: 110, haggle: true, sim: 'jellyfish', icon: 'fa-jar', desc: 'No tiene cerebro, corazón ni huesos: su cuerpo es casi todo agua y se propulsa con pulsos de su campana.', fun: 'Las medusas existen desde hace más de 500 millones de años.' },
            { id: 'm-tardi', name: 'Tardígrado', price: 70, haggle: false, sim: 'tardigrade', icon: 'fa-bug', desc: 'Microanimal de medio milímetro que resiste vacío, radiación y temperaturas extremas entrando en un estado de suspensión llamado criptobiosis.', fun: 'Algunos tardígrados han sobrevivido a exposiciones al espacio exterior en experimentos.' },
            { id: 'm-naut', name: 'Nautilo', price: 100, haggle: true, sim: 'nautilus', icon: 'fa-shell', desc: 'Molusco cefalópodo cuya concha es una espiral logarítmica dividida en cámaras con gas que regulan su flotación.', fun: 'Es un "fósil viviente": su linaje es muy antiguo y casi no ha cambiado.' },
            { id: 'm-crys', name: 'Cristal de cuarzo', price: 60, haggle: false, sim: 'crystal', icon: 'fa-gem', desc: 'Mineral de silicio y oxígeno con estructura hexagonal. Es piezoeléctrico: genera electricidad al deformarse, por eso afina relojes.', fun: 'Un reloj de cuarzo vibra 32.768 veces por segundo.' }
        ];
        const SHOP_FACTS = [['El corazón de una ballena azul pesa cerca de 180 kg.', 10], ['Un día en Venus dura más que su año.', 10], ['Compartes cerca del 99,9% de tu ADN con cualquier otra persona.', 10], ['Los pulpos tienen tres corazones y sangre azul.', 15], ['La luz del Sol tarda unos 8 minutos en llegar a la Tierra.', 15], ['Los plátanos son levemente radiactivos por su potasio-40.', 15], ['Se estima que hay más estrellas en el universo que granos de arena en todas las playas de la Tierra.', 20], ['Tu cerebro consume cerca del 20% de la energía de tu cuerpo.', 20], ['El agua caliente a veces se congela antes que la fría: el efecto Mpemba aún se debate.', 25], ['Las abejas pueden aprender a reconocer rostros humanos.', 25]];
        const SHOP_ITEMS = SHOP_MODELS.map(m => ({ ...m, type: 'm' })).concat(SHOP_FACTS.map((f, i) => ({ id: 'f' + i, type: 'f', name: 'Dato curioso #' + (i + 1), text: f[0], price: f[1], haggle: i % 3 === 0 })));
        const ADVICE = ['Haz una pregunta por cada cosa que leas: la ciencia empieza con curiosidad, no con respuestas.', 'Si un experimento falla, anota por qué. Un fallo bien documentado vale más que un acierto por suerte.', 'Explica un tema con tus palabras a otra persona; si no puedes, aún no lo entiendes del todo.', 'Duerme bien antes de un examen: el sueño consolida lo que aprendiste.', 'Duda de las afirmaciones extraordinarias y pide pruebas extraordinarias.', 'Repasa a intervalos: al día siguiente, a los 3 días y a la semana. La memoria se refuerza al recordar.', 'Correlación no es causalidad: dos cosas pueden ir juntas sin que una cause la otra.', 'Cambia una sola variable a la vez; si no, nunca sabrás qué produjo el resultado.'];
        const WISE = ['El universo no tiene prisa; la curiosidad tampoco debería tenerla.', 'Un científico no teme decir "no lo sé": ahí empieza el descubrimiento.', 'Somos polvo de estrellas que aprendió a hacerse preguntas.', 'Cada gran teoría fue alguna vez una duda que alguien se atrevió a medir.', 'La naturaleza no guarda secretos, solo espera mejores preguntas.', 'Equivocarse con método es avanzar.', 'Mira lo cotidiano como si fuera la primera vez: ahí viven las mejores preguntas.', 'La ciencia es una conversación de siglos, y tú también puedes hablar.'];
        const pick = a => a[Math.random() * a.length | 0];
        ACH.push(['shopper', 'fa-bag-shopping', 'Cliente curioso', 'Compra algo en la tienda de NEXI.', 0, u => u.inv.m.length + u.inv.f.length >= 1],
            ['zoo', 'fa-paw', 'Zoológico de bolsillo', 'Consigue 3 modelos 3D.', 0, u => u.inv.m.length >= 3],
            ['haggler', 'fa-handshake', 'Maestro del regateo', 'Logra un descuento de 25% o más con NEXI.', 1, (u, c) => c.disc >= 0.25],
            ['friend', 'fa-robot', 'Amigo de NEXI', 'Pídele 10 consejos o palabras sabias.', 1, u => u.talks >= 10]);

        // Activa la edición completa solo para la cuenta indicada; los demás usuarios
        // conservan su progreso normal y sus propios datos locales.
        function applyFounderProgress(u) {
            // Los privilegios de fundador se asignarán únicamente desde el backend
            // después de verificar la identidad. Nunca se conceden por el correo
            // escrito en un formulario ni por datos manipulables del navegador.
            return u;
        }

        const MOODS = {
            neutral: { ry: 12, bl: 0, br: 0, m: 'M88 100 Q100 108 112 100', c: 0, col: '#22d3ee' },
            happy: { ry: 7, bl: -8, br: 8, m: 'M84 98 Q100 118 116 98', c: 0.9, col: '#34d399' },
            love: { ry: 8, bl: -10, br: 10, m: 'M84 98 Q100 120 116 98', c: 1, col: '#f472b6' },
            wink: { ry: 11, bl: -6, br: 8, m: 'M86 99 Q100 114 114 99', c: 0.6, col: '#fbbf24' },
            surprised: { ry: 15, bl: -14, br: 14, m: 'M95 100 Q100 94 105 100 Q100 112 95 100', c: 0, col: '#a78bfa' },
            thinking: { ry: 10, bl: -12, br: 4, m: 'M90 103 L112 98', c: 0, col: '#38bdf8' },
            angry: { ry: 8, bl: 16, br: -16, m: 'M88 107 Q100 96 112 107', c: 0, col: '#f87171' },
            sad: { ry: 11, bl: -12, br: 12, m: 'M88 107 Q100 98 112 107', c: 0, col: '#93c5fd' }
        };
        let moodT, sayT;
        function mood(m, ms = 2600) {
            const k = MOODS[m] || MOODS.neutral, $ = i => document.getElementById(i); if (!$('nx-eL')) return;
            ['eL', 'eR'].forEach(i => { $('nx-' + i).setAttribute('ry', k.ry); $('nx-' + i).setAttribute('fill', k.col); });
            if (m === 'wink') $('nx-eR').setAttribute('ry', 2);
            $('nx-bL').setAttribute('transform', `rotate(${k.bl} 80 64)`); $('nx-bR').setAttribute('transform', `rotate(${k.br} 120 64)`);
            ['bL', 'bR', 'm'].forEach(i => $('nx-' + i).setAttribute('stroke', k.col)); $('nx-m').setAttribute('d', k.m);
            ['cL', 'cR'].forEach(i => $('nx-' + i).setAttribute('opacity', k.c)); $('nx-ant').setAttribute('fill', k.col); $('nx-core').setAttribute('fill', k.col);
            clearTimeout(moodT); if (ms) moodT = setTimeout(() => mood('neutral', 0), ms);
        }
        function say(txt, m = 'happy') {
            const el = document.getElementById('nx-say'); if (!el) return; mood(m, Math.max(2600, txt.length * 45));
            if (m === 'angry') Sfx.angry();
            clearInterval(sayT); let i = 0; el.textContent = ''; sayT = setInterval(() => { el.textContent = txt.slice(0, ++i); if (i >= txt.length) clearInterval(sayT); }, 20);
            const arm = document.getElementById('nx-armR'); arm.classList.remove('nx-wave'); void arm.getBoundingClientRect(); arm.classList.add('nx-wave');
        }
        setInterval(() => { const L = document.getElementById('nx-eL'), R = document.getElementById('nx-eR'); if (!L) return; const a = L.getAttribute('ry'), b = R.getAttribute('ry'); L.setAttribute('ry', 1); R.setAttribute('ry', 1); setTimeout(() => { L.setAttribute('ry', a); R.setAttribute('ry', b); }, 130); }, 3600);
        document.addEventListener('pointermove', e => {
            const s = document.getElementById('nexi'); if (!s) return; const r = s.getBoundingClientRect(); if (!r.width) return;
            const x = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / r.width * 2)) * 3.5, y = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height * 0.4) / r.height * 2)) * 3;
            ['pL', 'pR'].forEach(i => document.getElementById('nx-' + i).setAttribute('transform', `translate(${x} ${y})`));
        });
        function shopEnter() { renderShop(); say(currentUser ? `¡Hola, ${currentUser.name}! Soy NEXI. ¿Qué te llevas hoy? Algunas cosas se pueden regatear...` : 'Soy NEXI. Inicia sesión y te muestro mis tesoros.', currentUser ? 'happy' : 'wink'); }
        function talk(arr, m) {
            say(pick(arr), m);
            if (!currentUser) return;
            if (window.NexusBackend && NexusBackend.isReady()) {
                NexusBackend.client.rpc('record_nexus_client_event', { p_event: 'talk' }).then(async res => {
                    if (res && res.data && res.data.new_achievements) NexusBackend.showNewAchievements(res.data.new_achievements);
                    await NexusBackend.hydrateCurrentUser();
                }).catch(() => {});
                return;
            }
            currentUser.talks = (currentUser.talks || 0) + 1; saveUserToStorage(); checkAchievements({});
        }
        const nexiAdvice = () => { Sfx.advice(); talk(ADVICE, 'thinking'); }, nexiWise = () => { Sfx.wise(); talk(WISE, 'love'); };

        let shopTab = 'm'; const HG = {};
        function setShopTab(t) { shopTab = t; renderShop(); }
        function renderShop() {
            const g = document.getElementById('shop-grid'); if (!g) return; const u = currentUser, own = it => u && u.inv[it.type].includes(it.id);
            ['m', 'f', 'o'].forEach(k => { document.getElementById('stab-' + k).className = 'px-4 py-2 rounded-xl text-xs font-bold ' + (k === shopTab ? 'bg-amber-500 text-space-950' : 'bg-space-800 text-gray-400 hover:text-white'); });
            const list = shopTab === 'o' ? SHOP_ITEMS.filter(own) : SHOP_ITEMS.filter(i => i.type === shopTab);
            g.innerHTML = list.length ? list.map(it => { const o = own(it);
                return `<div class="glass-card rounded-2xl p-4 border border-gray-800 flex flex-col gap-2"><div class="flex items-center gap-3"><div class="w-12 h-12 rounded-xl ${it.type === 'm' ? 'bg-gradient-to-br from-violet-600/40 to-cyan-600/40 text-cyan-300' : 'bg-amber-500/15 text-amber-300'} flex items-center justify-center text-xl"><i class="fa-solid ${it.type === 'm' ? it.icon : 'fa-lightbulb'}"></i></div><div class="min-w-0"><div class="text-sm font-bold text-white">${esc(it.name)}</div><div class="text-[11px] text-amber-400 font-bold">${it.haggle ? '<i class="fa-solid fa-handshake mr-1"></i>Regateable · ' : ''}${it.price} Tokens</div></div></div>
                <p class="text-xs text-gray-400 flex-1">${it.type === 'm' ? esc(it.desc) : (o ? esc(it.text) : 'Contenido secreto. Cómpralo para descubrirlo.')}</p>
                ${o ? (it.type === 'm' ? `<button onclick="openModel('${it.id}')" class="py-2 rounded-xl bg-cyan-500/20 text-cyan-300 text-xs font-bold border border-cyan-500/30"><i class="fa-solid fa-cube mr-1"></i>Ver en 3D</button>` : '<div class="text-[11px] text-emerald-400 font-bold"><i class="fa-solid fa-check mr-1"></i>En tu colección</div>')
                : `<div class="grid ${it.haggle ? 'grid-cols-2' : 'grid-cols-1'} gap-2"><button onclick="buyShop('${it.id}',${it.price})" class="py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-space-950 text-xs font-extrabold">Comprar</button>${it.haggle ? `<button onclick="openHaggle('${it.id}')" class="py-2 rounded-xl bg-space-800 text-amber-300 text-xs font-bold border border-amber-500/30">Regatear</button>` : ''}</div>`}</div>`; }).join('')
                : '<p class="col-span-full text-center text-sm text-gray-500 py-8">Aún no tienes nada. ¡NEXI tiene cosas geniales!</p>';
        }
        function openModel(id) {
            const it = SHOP_ITEMS.find(x => x.id === id);
            document.getElementById('mm-title').textContent = it.name; document.getElementById('mm-desc').textContent = it.desc; document.getElementById('mm-fun').textContent = '💡 ' + it.fun;
            document.getElementById('modal-model').classList.remove('hidden'); setTimeout(() => init3DSimulation({ simType: it.sim }, 'model-3d'), 80);
        }
        // En pantallas estrechas (<1024px) NEXI queda arriba y la lista abajo: avisamos con un toast y llevamos la vista al robot al regatear.
        const isNarrow = () => window.matchMedia('(max-width: 1023px)').matches;
        function setShopFeedback(message) {
            const feedback = document.getElementById('shop-feedback');
            if (!feedback) return;
            feedback.textContent = message;
            feedback.classList.toggle('hidden', !message);
        }
        let shopPurchasePending = false;
        async function buyShop(id, price) {
            if (!currentUser) { openAuthModal('login'); say('Necesitas iniciar sesión para comprar.', 'sad'); return; }
            if (shopPurchasePending) return;
            const it = SHOP_ITEMS.find(x => x.id === id);
            if (!it) return;
            setShopFeedback('');
            if (!currentUser.inv || typeof currentUser.inv !== 'object') currentUser.inv = { m: [], f: [] };
            if (!Array.isArray(currentUser.inv[it.type])) currentUser.inv[it.type] = [];
            const inv = currentUser.inv[it.type]; if (inv.includes(id)) return;
            if (currentUser.tokens < price) {
                const missing = price - currentUser.tokens;
                setShopFeedback(`Te faltan ${missing} tokens para comprar ${it.name}.`);
                say(`Te faltan ${missing} tokens. Vuelve cuando tengas más.`, 'sad');
                showToast(`Te faltan ${missing} tokens para comprar ${it.name}.`, 'error');
                return;
            }
            if (window.NexusBackend && NexusBackend.isReady()) {
                shopPurchasePending = true;
                try {
                    // Los artículos no regateables no admiten oferta: se envía null para que el
                    // servidor aplique su precio base (antes enviar el precio causaba invalid_price).
                    const offerPrice = it.haggle ? price : null;
                    const { data, error } = await NexusBackend.client.rpc('buy_nexus_shop_item', { p_item_id: id, p_offer_price: offerPrice });
                    if (error || !data || !data.success) {
                        console.error('NEXUS buy_nexus_shop_item error:', error || data);
                        const code = data && data.code;
                        const message = code === 'insufficient_tokens'
                            ? `Te faltan ${Math.max(0, Number(data.missing) || 0)} tokens para comprar ${it.name}.`
                            : code === 'invalid_price'
                                ? 'El precio de la oferta ya no es válido. Abre la tienda e inténtalo de nuevo.'
                                : code === 'item_not_found'
                                    ? 'Este artículo ya no está disponible en la tienda.'
                                    : error
                                        ? 'No se pudo conectar con la tienda. Revisa tu conexión e inténtalo de nuevo.'
                                        : 'No se pudo completar la compra en Supabase. Inténtalo de nuevo.';
                        setShopFeedback(message);
                        showToast(message, 'error');
                        return;
                    }
                    setShopFeedback('');
                    closeHaggle();
                    if (data.already_owned) {
                        await NexusBackend.hydrateCurrentUser();
                        await NexusBackend.refreshLeaderboard();
                        updateUI();
                        showToast('Ya tienes ese artículo en tu colección.', 'info');
                        return;
                    }
                    Sfx.buy();
                    await NexusBackend.hydrateCurrentUser();
                    await NexusBackend.refreshLeaderboard();
                    updateUI();
                    NexusBackend.showNewAchievements(data.new_achievements);
                    showToast(`¡Comprado: ${it.name}!`, 'success');
                    say(it.type === 'f' ? it.text : '¡Excelente elección! Ya puedes verlo en 3D desde tu colección.', 'love');
                } catch (err) {
                    console.error('NEXUS buyShop error:', err);
                    const message = 'No se pudo conectar con la tienda. Revisa tu conexión e inténtalo de nuevo.';
                    setShopFeedback(message);
                    showToast(message, 'error');
                } finally {
                    shopPurchasePending = false;
                }
                return;
            }
            if (isNarrow()) showToast(`¡Comprado: ${it.name}!`, 'success');
            currentUser.tokens -= price; currentUser.spent = (currentUser.spent || 0) + price; inv.push(id);
            const disc = 1 - price / it.price; closeHaggle(); Sfx.buy();
            notify('unlock', 'Compra en la tienda', it.name + (disc > 0 ? ` (−${Math.round(disc * 100)}%)` : ''));
            saveUserToStorage(); updateUI(); checkAchievements({ shop: true, disc });
            say(it.type === 'f' ? it.text : '¡Excelente elección! Ya puedes verlo en 3D desde tu colección.', 'love');
        }
        function openHaggle(id) {
            if (!currentUser) { openAuthModal('login'); return; } const it = SHOP_ITEMS.find(x => x.id === id);
            HG.cur = id; HG[id] = HG[id] || { tries: 3, floor: Math.round(it.price * (0.62 + Math.random() * 0.16)), counter: null };
            renderHaggle(); say('Hmm... ¿cuánto ofreces? No me ofendas.', 'thinking');
            if (isNarrow()) document.getElementById('nexi-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        function closeHaggle() { HG.cur = null; renderHaggle(); }
        function renderHaggle() {
            const p = document.getElementById('haggle-panel'), it = SHOP_ITEMS.find(x => x.id === HG.cur); if (!it) { p.classList.add('hidden'); return; }
            const h = HG[it.id]; p.classList.remove('hidden');
            p.innerHTML = `<div class="text-xs font-bold text-amber-300">Regateando: ${esc(it.name)} (precio ${it.price})</div><div class="text-[11px] text-gray-400">Intentos restantes: ${h.tries}</div>
                <div class="flex gap-2"><input id="hg-offer" type="number" min="1" max="${it.price}" placeholder="Tu oferta" class="flex-1 min-w-0 bg-space-950 border border-gray-700 rounded-lg px-2 py-1.5 text-xs text-white"><button onclick="offerHaggle()" class="px-3 rounded-lg bg-amber-500 text-space-950 text-xs font-extrabold">Ofrecer</button></div>
                ${h.counter ? `<button onclick="buyShop('${it.id}',${h.counter})" class="w-full py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30">Aceptar contraoferta: ${h.counter} Tokens</button>` : ''}
                <button onclick="closeHaggle()" class="text-[11px] text-gray-500 hover:text-gray-300">Cancelar</button>`;
        }
        function offerHaggle() {
            const it = SHOP_ITEMS.find(x => x.id === HG.cur), h = it && HG[it.id]; if (!h) return;
            const o = Math.floor(+document.getElementById('hg-offer').value);
            if (!o || o < 1) { say('Dime un número, humano.', 'thinking'); return; }
            if (h.tries <= 0) { say('Mi paciencia se agotó. Compra al precio normal.', 'angry'); return; }
            h.tries--;
            if (o >= it.price) { buyShop(it.id, it.price); return; }
            if (o >= h.floor) { say(`¡Trato! Te lo dejo en ${o} tokens.`, 'wink'); buyShop(it.id, o); return; }
            if (o >= h.floor * 0.82) { h.counter = h.floor + Math.ceil((it.price - h.floor) * 0.25); say(`Casi... mi contraoferta: ${h.counter} tokens.`, 'wink'); }
            else { h.counter = null; say(h.tries ? '¡¿Ese precio?! Mis circuitos se ofenden.' : '¡Se acabó! Nada de rebajas.', 'angry'); }
            renderHaggle();
        }

        function toggleMobileMenu() { document.getElementById('mobile-menu').classList.toggle('hidden'); }
        document.addEventListener('click', e => {
            const m = document.getElementById('user-profile-menu');
            if (m && !m.contains(e.target)) document.getElementById('profile-dropdown').classList.add('hidden');
        });

        function toggleProfileDropdown() {
            document.getElementById('profile-dropdown').classList.toggle('hidden');
        }

        // Abre una ficha pública de solo lectura desde la tabla de clasificación.
        // Se busca por el ID de creación y se excluyen expresamente correo y otros datos privados.
        async function openPublicProfile(creationNumber) {
            const requestedId = Number(creationNumber);
            if (!Number.isSafeInteger(requestedId) || requestedId < 1) {
                showToast('No se pudo identificar esta cuenta.', 'error');
                return;
            }

            let u;
            if (window.NexusBackend && NexusBackend.isReady()) {
                try {
                    const { data, error } = await NexusBackend.client.rpc('get_public_profile_by_number', { p_creation_number: requestedId });
                    const row = Array.isArray(data) ? data[0] : null;
                    if (error || !row) {
                        showToast('No se encontró el perfil de ese investigador.', 'error');
                        return;
                    }
                    await NexusBackend.resolveSignedPaths([row.avatar_path, row.cover_path].filter(Boolean));
                    u = normalizeUser({
                        name: row.display_name || 'Investigador',
                        creationNumber: Number(row.creation_number) || requestedId,
                        rank: Number(row.rank) || 0,
                        earned: Number(row.earned_tokens) || 0,
                        tokens: Number(row.tokens) || 0,
                        ach: row.achievements || {},
                        profilePhoto: NexusBackend.mediaUrlFor(row.avatar_path, row.avatar_gif_url),
                        profileCover: NexusBackend.mediaUrlFor(row.cover_path, row.cover_gif_url),
                        createdAt: row.created_at
                    });
                    u._levelsCount = Number(row.levels_completed) || 0;
                    u._unlockedCount = Number(row.unlocked_count) || 0;
                } catch (err) {
                    console.error('NEXUS openPublicProfile error:', err);
                    showToast('No se pudo cargar el perfil. Comprueba tu conexión e inténtalo de nuevo.', 'error');
                    return;
                }
            } else {
                const users = getUsers();
                const entry = Object.entries(users).find(([email, saved]) => {
                    if (!saved || typeof saved !== 'object') return false;
                    const account = normalizeUser({ ...saved, email: saved.email || email });
                    const id = isFounderAccount(account) ? 1 : Number(account.creationNumber);
                    return id === requestedId;
                });
                if (!entry) {
                    showToast('No se encontró el perfil de ese investigador.', 'error');
                    return;
                }
                const [email, saved] = entry;
                u = normalizeUser({ ...saved, email: saved.email || email });
            }
            const rankIndex = Math.max(0, Math.min(Number(u.rank) || 0, LAST_RANK));
            const rank = RANKS[rankIndex] || RANKS[0];
            const rankDetails = rankInfo(rankIndex);
            const id = Math.max(1, Number(u.creationNumber) || requestedId);
            const score = Math.max(0, Number(u.earned ?? u.tokens ?? 0) || 0);
            const tokens = Math.max(0, Number(u.tokens) || 0);
            const levels = u._levelsCount !== undefined ? u._levelsCount : Object.keys(u.done || {}).length;
            const achievements = ACH.filter(a => u.ach && u.ach[a[0]]);
            const unlockedCount = u._unlockedCount !== undefined ? u._unlockedCount : (Array.isArray(u.unlocked) ? u.unlocked.length : 0);
            const memberDate = u.createdAt && Number.isFinite(new Date(u.createdAt).getTime())
                ? new Date(u.createdAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
                : 'Investigador registrado';
            const founderBadge = isFounderAccount(u)
                ? '<span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30 text-[11px] font-extrabold"><i class="fa-solid fa-crown"></i>Cuenta fundadora</span>'
                : '';
            const nextRank = rankDetails.next;
            const progress = nextRank ? Math.min(100, Math.round(tokens / nextRank.c * 100)) : 100;

            document.getElementById('public-profile-body').innerHTML = `
                <div class="space-y-5">
                    <div class="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] font-extrabold text-cyan-300"><i class="fa-solid fa-id-card"></i>Perfil público del investigador</div>
                    <section class="rounded-2xl border border-cyan-400/20 bg-gradient-to-br from-cyan-500/[0.08] via-space-900/80 to-violet-500/[0.07] overflow-hidden">
                        <div class="relative grid grid-cols-1 sm:grid-cols-[132px_minmax(0,1fr)] overflow-hidden">
                            <div class="flex items-center justify-center p-4 sm:p-5 bg-space-950/45 border-b sm:border-b-0 sm:border-r border-white/[0.07]">
                                <div class="w-28 h-28 sm:w-28 sm:h-28 rounded-2xl overflow-hidden flex-none border border-cyan-300/30 bg-space-950 shadow-lg flex items-center justify-center">${profileAvatarHTML(u)}</div>
                            </div>
                            <div class="min-w-0 bg-[#0b1220]">
                                <div class="profile-cover-top relative isolate min-w-0 overflow-hidden min-h-[300px] p-4 sm:p-6 flex flex-col justify-center">
                                    ${isValidProfileImageData(u.profileCover) ? `<img src="${esc(u.profileCover)}" alt="" aria-hidden="true" class="absolute inset-0 w-full h-full object-cover opacity-[0.42] pointer-events-none">` : '<div class="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_25%,rgba(6,182,212,.20),transparent 55%),radial-gradient(ellipse_at_85%_75%,rgba(139,92,246,.18),transparent 55%)]"></div>'}
                                    <div class="absolute inset-0 bg-gradient-to-br from-[#0b1220]/62 via-[#0b1220]/68 to-[#0b1220]/72 pointer-events-none"></div>
                                    <div class="absolute top-3 right-4 z-10 text-[9px] uppercase tracking-[0.2em] font-extrabold text-white/45">Portada del perfil</div>
                                    <div class="relative z-10 min-w-0 text-center sm:text-left">
                                        <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-2">
                                            <span class="px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/25 text-cyan-200 text-[11px] font-extrabold">NEXUS ID #${id}</span>
                                            ${founderBadge}
                                        </div>
                                        <h3 id="public-profile-name" class="text-2xl sm:text-3xl font-extrabold text-white break-words">${esc(u.name || 'Investigador')}</h3>
                                        <div class="inline-flex items-center gap-2 mt-3 px-3 py-2 rounded-xl bg-space-950/70 border border-white/[0.08] text-xs font-bold" style="color:${rank.h}"><i class="fa-solid ${rank.i}"></i>${esc(rank.n)}</div>
                                    </div>
                                </div>
                                <div class="min-h-[72px] px-4 sm:px-6 py-4 bg-[#0b1220] border-t border-white/[0.08] flex items-center">
                                    <p class="text-[11px] text-gray-400"><i class="fa-regular fa-calendar mr-1"></i>Miembro desde ${esc(memberDate)}</p>
                                </div>
                            </div>
                        </div>
                    </section>

                    <section class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div class="rounded-2xl bg-[#0c1320] border border-amber-400/15 p-4"><div class="flex items-center gap-2 text-amber-300 text-[10px] uppercase tracking-wider font-extrabold"><i class="fa-solid fa-trophy"></i>Puntuación</div><div class="text-2xl font-extrabold text-amber-300 tabular-nums mt-2">${score.toLocaleString('es-ES')}</div><div class="text-[10px] text-gray-500">puntos acumulados</div></div>
                        <div class="rounded-2xl bg-[#0c1320] border border-cyan-400/15 p-4"><div class="flex items-center gap-2 text-cyan-300 text-[10px] uppercase tracking-wider font-extrabold"><i class="fa-solid fa-coins"></i>Tokens</div><div class="text-2xl font-extrabold text-cyan-300 tabular-nums mt-2">${tokens.toLocaleString('es-ES')}</div><div class="text-[10px] text-gray-500">saldo disponible</div></div>
                        <div class="rounded-2xl bg-[#0c1320] border border-emerald-400/15 p-4"><div class="flex items-center gap-2 text-emerald-300 text-[10px] uppercase tracking-wider font-extrabold"><i class="fa-solid fa-flask"></i>Niveles</div><div class="text-2xl font-extrabold text-emerald-300 tabular-nums mt-2">${levels.toLocaleString('es-ES')}</div><div class="text-[10px] text-gray-500">niveles superados</div></div>
                    </section>

                    <section class="rounded-2xl bg-[#0c1320] border border-white/[0.07] p-4 sm:p-5">
                        <div class="flex items-center justify-between gap-2 mb-3"><div><div class="text-[10px] uppercase tracking-[0.18em] text-gray-500 font-extrabold">Progresión de rango</div><div class="text-sm font-bold text-white mt-1">${nextRank ? 'Siguiente rango: ' + esc(nextRank.n) : 'Rango máximo alcanzado'}</div></div><div class="text-xs font-mono text-gray-400">${tokens.toLocaleString('es-ES')}${nextRank ? ' / ' + nextRank.c.toLocaleString('es-ES') : ''}</div></div>
                        <div class="w-full bg-black/40 h-2.5 rounded-full overflow-hidden border border-white/[0.04]"><div class="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500" style="width:${progress}%"></div></div>
                        <div class="flex justify-between mt-2 text-[10px] text-gray-500"><span>Artículos desbloqueados: ${unlockedCount}</span><span>${progress}%</span></div>
                    </section>

                    <section class="rounded-2xl bg-[#0c1320] border border-white/[0.07] p-4 sm:p-5">
                        <div class="flex items-center justify-between gap-2 mb-3"><h4 class="text-xs font-extrabold uppercase tracking-[0.16em] text-cyan-300">Logros conseguidos</h4><span class="text-[10px] font-mono text-gray-500">${achievements.length}/${ACH.length}</span></div>
                        <div class="flex flex-wrap gap-2">${achievements.length ? achievements.map(a => `<span class="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/[0.07] border border-amber-400/20 text-amber-100 text-[11px] font-bold"><i class="fa-solid ${a[1]} text-amber-300"></i>${esc(a[2])}</span>`).join('') : '<p class="text-xs text-gray-500">Todavía no ha conseguido logros.</p>'}</div>
                    </section>
                    <div class="flex justify-end"><button type="button" onclick="closeModal('modal-public-profile')" class="px-4 py-2.5 rounded-xl bg-space-800 hover:bg-space-700 border border-gray-700 text-gray-200 text-xs font-bold"><i class="fa-solid fa-arrow-left mr-1.5"></i>Volver al ranking</button></div>
                </div>`;
            document.getElementById('modal-public-profile').classList.remove('hidden');
        }

        function openProfileModal() {
            document.getElementById('profile-dropdown').classList.add('hidden');
            if (!currentUser) { openAuthModal('login'); return; }
            const u = currentUser, r = rankInfo(u.rank), levels = Object.keys(u.done).length;
            const creationNumber = Math.max(1, Number(u.creationNumber) || 1);
            const founderBadge = `<span class="inline-flex items-center px-3 py-1.5 rounded-full text-xs font-extrabold bg-cyan-400/10 text-cyan-200 border border-cyan-400/25">Número de cuenta&nbsp; #${creationNumber}</span>`;
            const pct = r.next ? Math.min(100, Math.round(u.tokens / r.next.c * 100)) : 100;
            const got = ACH.filter(a => u.ach[a[0]]).length;
            const unl = articles.filter(a => u.unlocked.includes(a.id));
            document.getElementById('profile-body').innerHTML = `
                <div class="space-y-4 sm:space-y-5">
                    <section class="relative overflow-hidden rounded-[1.5rem] border border-cyan-400/20 bg-[#0b1220]">
                        <div class="absolute -top-24 -right-12 w-72 h-72 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none"></div>
                        <div class="absolute -bottom-28 left-1/3 w-72 h-72 rounded-full bg-violet-500/10 blur-3xl pointer-events-none"></div>
                        <div class="relative grid grid-cols-1 md:grid-cols-[245px_minmax(0,1fr)]">
                            <aside class="p-5 sm:p-6 bg-gradient-to-br from-white/[0.045] to-transparent border-b md:border-b-0 md:border-r border-white/[0.07]">
                                <div class="flex items-center justify-between md:block mb-4">
                                    <span class="text-[10px] font-extrabold uppercase tracking-[0.2em] text-cyan-300">Ficha de investigador</span>
                                    <span class="md:hidden text-[10px] text-gray-500 font-mono">NEXUS ID</span>
                                </div>
                                <div class="profile-photo-frame relative mx-auto md:mx-0 w-36 h-36 sm:w-44 sm:h-44 rounded-[1.35rem] overflow-hidden border border-cyan-300/25 bg-[#050914] shadow-[0_15px_45px_rgba(6,182,212,.12)]">
                                    <div class="absolute inset-0 opacity-40 pointer-events-none" style="background:radial-gradient(circle at 50% 10%,rgba(34,211,238,.18),transparent 65%)"></div>
                                    <div class="relative z-10 w-full h-full flex items-center justify-center">${profileAvatarHTML(u)}</div>
                                </div>
                                <div class="mt-4 flex flex-col gap-2">
                                    <button type="button" onclick="openProfilePhotoPicker()" class="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-200 border border-cyan-400/25 text-xs font-bold transition-colors">
                                        <i class="fa-solid fa-camera"></i>${u.profilePhoto ? 'Cambiar fotografía' : 'Agregar fotografía'}
                                    </button>
                                    <input id="profile-photo-input" type="file" accept="image/jpeg,image/png,image/webp" class="hidden" onchange="handleProfilePhotoUpload(this)">
                                    ${u.profilePhoto ? '<button type="button" onclick="removeProfilePhoto()" class="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-rose-500/5 hover:bg-rose-500/15 text-rose-300 border border-rose-400/20 text-xs font-bold transition-colors"><i class="fa-solid fa-trash-can"></i>Quitar fotografía</button>' : ''}
                                </div>
                                <div class="mt-3 flex flex-col gap-2">
                                    <button type="button" onclick="openProfilePhotoPicker('profileCover')" class="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-violet-400/10 hover:bg-violet-400/20 text-violet-200 border border-violet-400/25 text-xs font-bold transition-colors"><i class="fa-regular fa-images"></i>${u.profileCover ? 'Cambiar foto de portada' : 'Agregar foto de portada'}</button>
                                    <input id="profile-cover-input" type="file" accept="image/jpeg,image/png,image/webp" class="hidden" onchange="handleProfileImageUpload(this,'profileCover')">
                                    ${u.profileCover ? '<button type="button" onclick="removeProfileCover()" class="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-rose-500/5 hover:bg-rose-500/15 text-rose-300 border border-rose-400/20 text-xs font-bold transition-colors"><i class="fa-solid fa-trash-can"></i>Quitar portada</button>' : ''}
                                </div>
                                <p class="mt-3 text-[10px] leading-relaxed text-gray-500 text-center md:text-left">Fotos: JPG, PNG o WEBP desde tu dispositivo. GIF: pega un enlace HTTPS directo terminado en .gif. Los GIF se cargan desde Internet y necesitan conexión.</p>
                            </aside>
                            <div class="min-w-0 bg-[#0b1220]">
                                <div class="profile-cover-top relative isolate min-w-0 overflow-hidden min-h-[350px] p-5 sm:p-7 lg:p-8 flex flex-col justify-center">
                                    ${isValidProfileImageData(u.profileCover) ? `<img src="${esc(u.profileCover)}" alt="" aria-hidden="true" class="absolute inset-0 w-full h-full object-cover opacity-[0.42] pointer-events-none">` : '<div class="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_25%,rgba(6,182,212,.20),transparent_55%),radial-gradient(ellipse_at_85%_75%,rgba(139,92,246,.18),transparent_55%)]"></div>'}
                                    <div class="absolute inset-0 bg-gradient-to-br from-[#0b1220]/62 via-[#0b1220]/68 to-[#0b1220]/72 pointer-events-none"></div>
                                    <div class="absolute top-4 right-5 z-10 text-[9px] uppercase tracking-[0.2em] font-extrabold text-white/45">Portada del perfil</div>
                                    <div class="relative z-10">
                                        <div class="text-[10px] uppercase tracking-[0.2em] text-gray-300/75 font-bold mb-2">Perfil de usuario</div>
                                        <h3 class="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white leading-tight break-words">${esc(u.name)}</h3>
                                        <p class="text-sm text-gray-200/80 break-all mt-1.5">${esc(u.email)}</p>
                                        <div class="flex flex-wrap gap-2 mt-4">${founderBadge}</div>
                                        <div class="mt-5 flex flex-wrap items-center gap-2">
                                            <span class="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-violet-500/10 text-violet-100 border border-violet-400/25 text-xs font-bold"><i class="fa-solid fa-award text-violet-300"></i>${r.title}</span>
                                            <span class="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-space-900/80 text-gray-100 border border-white/[0.08] text-xs font-bold"><i class="fa-solid fa-bolt text-amber-300"></i>Multiplicador x${r.mult}</span>
                                        </div>
                                    </div>
                                </div>
                                <div class="min-h-[82px] px-5 sm:px-7 lg:px-8 py-5 bg-[#0b1220] border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                                    <div><div class="text-[10px] uppercase tracking-widest text-gray-500 font-bold">Miembro de Nexus</div><div class="text-xs text-gray-300 mt-1">${u.createdAt ? new Date(u.createdAt).toLocaleDateString('es-ES', {day:'numeric', month:'long', year:'numeric'}) : 'Investigador registrado'}</div></div>
                                    <div class="hidden md:flex items-center gap-2 text-[10px] font-mono text-gray-500"><i class="fa-solid fa-atom text-cyan-400"></i>NEXUS SCIENCE HUB</div>
                                </div>
                            </div>
                        </div>
                    </section>

                    <section class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div class="rounded-2xl bg-[#0c1320] border border-amber-400/15 p-4 sm:p-5 flex sm:block items-center justify-between gap-3"><div class="flex items-center gap-2 text-amber-300 text-[10px] uppercase tracking-wider font-extrabold"><i class="fa-solid fa-coins text-sm"></i>Tokens</div><div class="text-2xl sm:text-3xl font-extrabold text-amber-300 tabular-nums mt-1">${u.tokens.toLocaleString('es-ES')}</div></div>
                        <div class="rounded-2xl bg-[#0c1320] border border-cyan-400/15 p-4 sm:p-5 flex sm:block items-center justify-between gap-3"><div class="flex items-center gap-2 text-cyan-300 text-[10px] uppercase tracking-wider font-extrabold"><i class="fa-solid fa-flask text-sm"></i>Niveles superados</div><div class="text-2xl sm:text-3xl font-extrabold text-cyan-300 tabular-nums mt-1">${levels}</div></div>
                        <div class="rounded-2xl bg-[#0c1320] border border-emerald-400/15 p-4 sm:p-5 flex sm:block items-center justify-between gap-3"><div class="flex items-center gap-2 text-emerald-300 text-[10px] uppercase tracking-wider font-extrabold"><i class="fa-solid fa-unlock-keyhole text-sm"></i>Desbloqueados</div><div class="text-2xl sm:text-3xl font-extrabold text-emerald-300 tabular-nums mt-1">${u.unlocked.length}</div></div>
                    </section>

                    <section class="rounded-2xl bg-[#0c1320] border border-white/[0.07] p-4 sm:p-5">
                        <div class="flex flex-wrap items-center justify-between gap-2 mb-3"><div><div class="text-[10px] uppercase tracking-[0.18em] text-gray-500 font-extrabold">Progresión</div><div class="text-sm font-bold text-white mt-1">${r.next ? 'Siguiente rango: ' + r.next.n : 'Has alcanzado el rango máximo'}</div></div><div class="text-xs font-mono text-gray-400">${u.tokens.toLocaleString('es-ES')}${r.next ? ' / ' + r.next.c.toLocaleString('es-ES') : ''} Tokens</div></div>
                        <div class="w-full bg-black/40 h-2.5 rounded-full overflow-hidden border border-white/[0.04]"><div class="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 transition-all" style="width:${pct}%"></div></div>
                        <div class="flex justify-between mt-2 text-[10px] text-gray-500"><span>${r.next ? 'Avance hacia el próximo rango' : 'Progresión completada'}</span><span>${pct}%</span></div>
                    </section>

                    <section class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div class="rounded-2xl bg-[#0c1320] border border-white/[0.07] p-4 sm:p-5">
                            <div class="flex items-center justify-between gap-2 mb-3"><h4 class="text-xs font-extrabold uppercase tracking-[0.16em] text-cyan-300">Logros</h4><span class="text-[10px] font-mono text-gray-500">${got}/${ACH.length}</span></div>
                            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2">${ACH.map(a => { const ok = u.ach[a[0]]; return `<div class="flex items-start gap-2.5 p-3 rounded-xl border text-xs min-w-0 ${ok ? 'bg-amber-500/[0.07] border-amber-400/20 text-amber-100' : 'bg-black/15 border-white/[0.05] text-gray-500'}"><i class="fa-solid ${ok ? a[1] : 'fa-lock'} mt-0.5 ${ok ? 'text-amber-300' : ''}"></i><div class="min-w-0"><div class="font-bold leading-snug">${a[2]}</div><div class="text-[10px] opacity-70 leading-relaxed mt-1">${a[3]}</div></div></div>`; }).join('')}</div>
                        </div>
                        <div class="rounded-2xl bg-[#0c1320] border border-white/[0.07] p-4 sm:p-5">
                            <div class="flex items-center justify-between gap-2 mb-3"><h4 class="text-xs font-extrabold uppercase tracking-[0.16em] text-cyan-300">Artículos desbloqueados</h4><span class="text-[10px] font-mono text-gray-500">${unl.length}</span></div>
                            <div class="space-y-2 max-h-80 overflow-y-auto custom-scrollbar pr-1">${unl.length ? unl.map(a => `<div class="flex items-start gap-2.5 p-3 rounded-xl bg-black/15 border border-white/[0.05] text-xs text-gray-300"><i class="fa-solid fa-book-open text-emerald-400 mt-0.5"></i><span class="leading-relaxed">${esc(a.title)}</span></div>`).join('') : '<p class="text-xs text-gray-500 p-3 rounded-xl bg-black/15 border border-white/[0.05]">Todavía no has desbloqueado artículos premium.</p>'}</div>
                        </div>
                    </section>
                </div>`;
            document.getElementById('modal-profile').classList.remove('hidden');
        }

        function closeModal(id) { document.getElementById(id).classList.add('hidden'); }
        function showToast(msg, type = 'info') {
            const container = document.getElementById('toast-container');
            if (!container) return;
            const style = type === 'success'
                ? { icon: 'fa-circle-check', iconClass: 'text-emerald-300', textClass: 'text-emerald-100', border: 'border-emerald-500/35' }
                : type === 'error'
                    ? { icon: 'fa-circle-exclamation', iconClass: 'text-rose-300', textClass: 'text-rose-100', border: 'border-rose-500/40' }
                    : { icon: 'fa-circle-info', iconClass: 'text-cyan-300', textClass: 'text-cyan-50', border: 'border-cyan-500/35' };
            const toast = document.createElement('div');
            toast.className = `pointer-events-auto flex items-start gap-2.5 w-full sm:w-auto sm:max-w-sm rounded-xl glass-panel px-3.5 py-3 text-xs font-semibold shadow-2xl border ${style.border} ${style.textClass}`;
            toast.style.background = 'rgba(11, 18, 32, 0.96)';
            toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
            toast.innerHTML = `<i class="fa-solid ${style.icon} mt-0.5 shrink-0 ${style.iconClass}"></i><span class="min-w-0 flex-1 break-words leading-relaxed"></span><button type="button" aria-label="Cerrar aviso" class="shrink-0 -mr-1 -mt-1 p-1 rounded-lg text-gray-500 hover:text-white hover:bg-white/10"><i class="fa-solid fa-xmark"></i></button>`;
            toast.querySelector('span').textContent = String(msg);
            let timeoutId;
            const remove = () => { clearTimeout(timeoutId); toast.remove(); };
            toast.querySelector('button').addEventListener('click', remove);
            container.appendChild(toast);
            while (container.children.length > 4) container.firstElementChild.remove();
            timeoutId = setTimeout(remove, type === 'error' ? 7000 : 4500);
        }

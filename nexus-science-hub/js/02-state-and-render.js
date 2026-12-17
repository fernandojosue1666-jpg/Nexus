/* Estado global, utilidades y renderizado de artículos. Archivo clásico compartido con el resto de js/*.js; respeta el orden del index.html. */
let communityView = 'browse';
        let communityScope = 'all';
        let currentFilter = 'all';
        let activeArticle = null;
        let currentQuizStage = 1;
        const stageTimerIntervals = {};
        let activeThreeAnimation = null;

        // Almacenamiento local SOLO para demostración. No es una frontera de seguridad:
        // cualquier usuario puede modificarlo desde las herramientas del navegador.
        const store = (() => {
            const memory = Object.create(null);
            try {
                const local = window.localStorage;
                const probe = '__nexus_storage_probe__';
                local.setItem(probe, '1'); local.removeItem(probe);
                return Object.freeze({
                    persistent: true,
                    getItem: key => local.getItem(key),
                    setItem: (key, value) => local.setItem(key, String(value)),
                    removeItem: key => local.removeItem(key)
                });
            } catch (error) {
                return Object.freeze({
                    persistent: false,
                    getItem: key => Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null,
                    setItem: (key, value) => { memory[key] = String(value); },
                    removeItem: key => { delete memory[key]; }
                });
            }
        })();

        const shuffle = a => a.slice().sort(() => Math.random() - .5);
        const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
        const safeImageSource = value => {
            if (typeof value !== 'string' || !value || value.length > 12000000) return '';
            if (/^data:image\/(?:jpeg|png|webp|gif);base64,[a-z0-9+/]+=*$/i.test(value)) return value;
            try {
                const url = new URL(value, window.location.href);
                const localHttp = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
                if ((url.protocol === 'https:' || localHttp) && !url.username && !url.password && url.href.length <= 2048) return url.href;
            } catch (_) {}
            return '';
        };

        function artInline(seed) {
            let h = 0; for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
            const r = n => { h = (h * 1664525 + 1013904223) >>> 0; return h / 4294967296 * n; }, id = 'a' + Math.random().toString(36).substr(2, 5), hue = r(360) | 0;
            let d = ''; for (let i = 0; i < 40; i++) d += `<circle cx="${r(400) | 0}" cy="${r(240) | 0}" r="${(r(2) + 0.5).toFixed(1)}" fill="#fff" opacity="${(r(0.7) + 0.2).toFixed(2)}"/>`;
            return `<svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" class="absolute inset-0 w-full h-full"><defs><linearGradient id="g${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},80%,45%)"/><stop offset="1" stop-color="hsl(${(hue + 70) % 360},70%,25%)"/></linearGradient><radialGradient id="o${id}"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="400" height="240" fill="#060913"/><rect width="400" height="240" fill="url(#g${id})" opacity=".6"/>${d}<circle cx="${120 + r(160) | 0}" cy="${70 + r(100) | 0}" r="${50 + r(30) | 0}" fill="url(#o${id})"/></svg>`;
        }
        const photoTag = (src, alt) => {
            const safeSrc = safeImageSource(src);
            if (!safeSrc) return '';
            return `<img src="${esc(safeSrc)}" alt="${esc(alt)}" style="opacity:0;transition:opacity .4s" onload="this.style.opacity=1" onerror="this.remove()" loading="lazy" decoding="async" referrerpolicy="no-referrer" class="absolute inset-0 w-full h-full object-cover">`;
        };
        const imgBox = (src, seed, cls) => `<div class="relative overflow-hidden ${cls}">${artInline(seed)}${photoTag(src, seed)}</div>`;
        const avatarInline = n => `<svg viewBox="0 0 64 64" class="w-full h-full"><defs><linearGradient id="av${n.length}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#06b6d4"/><stop offset="1" stop-color="#8b5cf6"/></linearGradient></defs><rect width="64" height="64" fill="url(#av${n.length})"/><text x="32" y="43" font-size="30" font-family="sans-serif" font-weight="700" fill="#fff" text-anchor="middle">${esc((n || '?')[0].toUpperCase())}</text></svg>`;
        // Acepta imágenes locales embebidas y enlaces HTTPS directos a archivos GIF.
        // Los enlaces externos se limitan a HTTPS y extensión GIF para evitar URLs ejecutables o páginas HTML.
        const isValidProfileImageData = value => {
            if (typeof value !== 'string' || value.length > 12000000) return false;
            if (/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/]+=*$/i.test(value)) return true;
            try {
                const url = new URL(value);
                if (url.protocol !== 'https:' || url.username || url.password || url.href.length > 2048) return false;
                if (url.hostname.endsWith('.supabase.co') && url.pathname.startsWith('/storage/v1/object/sign/nexus-profiles/')) return true;
                return url.pathname.toLowerCase().endsWith('.gif');
            } catch (_) { return false; }
        };
        const profileAvatarHTML = (u, cls = 'w-full h-full') => {
            const photo = u && isValidProfileImageData(u.profilePhoto) ? u.profilePhoto : null;
            // La imagen puede ser local o un GIF remoto. object-contain conserva la fotografía completa.
            return photo ? `<img src="${esc(photo)}" alt="Foto de perfil" class="${cls} object-contain" style="display:block;max-width:100%;max-height:100%" loading="lazy" referrerpolicy="no-referrer">` : avatarInline(u && u.name ? u.name : '?');
        };

        // La identidad/rol de fundador NO se concede por comparar un correo en el navegador.
        // Se habilitará cuando el backend verifique la cuenta y aplique el rol en servidor.
        // Un booleano o rol guardado en localStorage tampoco sería una prueba de identidad.
        // Los roles privilegiados solo llegarán como claims verificados del backend.
        const isFounderAccount = () => false;
        let currentUser = null;

        function renderArticles() {
            const grid = document.getElementById('articles-grid');
            if (!grid) return;
            grid.innerHTML = '';
            const searchTerm = (document.getElementById('search-input')?.value || '').toLowerCase().trim();

            const filtered = articles.filter(art => {
                if (isCommunityQuiz(art)) return false;
                const matchesCat = (currentFilter === 'all') || (art.category.toLowerCase() === currentFilter.toLowerCase());
                const matchesSearch = searchTerm === '' || 
                    art.title.toLowerCase().includes(searchTerm) || 
                    (!isLocked(art) && art.content.toLowerCase().includes(searchTerm)) || 
                    art.author.toLowerCase().includes(searchTerm) ||
                    art.category.toLowerCase().includes(searchTerm);
                return matchesCat && matchesSearch;
            });

            if (filtered.length === 0) {
                grid.innerHTML = `<div class="col-span-full py-12 text-center text-gray-400 text-sm">No se encontraron artículos que coincidan con la búsqueda.</div>`;
                return;
            }

            // Evita reutilizar una misma fotografía en dos tarjetas visibles.
            // Se compara la ruta sin parámetros para detectar la misma imagen aunque
            // la URL tenga distintos tamaños o ajustes de calidad.
            const usedCoverImages = new Set();
            filtered.forEach(art => {
                const cardArt = { ...art };
                const coverKey = String(art.image || '').split(/[?#]/)[0].toLowerCase();
                if (coverKey && usedCoverImages.has(coverKey)) {
                    cardArt.image = '';
                } else if (coverKey) {
                    usedCoverImages.add(coverKey);
                }
                const locked = isLocked(art);
                const artArg = typeof inlineSafeArg === 'function' ? inlineSafeArg(art.id) : encodeURIComponent(String(art.id));
                const card = document.createElement('div');
                card.className = 'glass-card rounded-2xl overflow-hidden flex flex-col justify-between relative border border-gray-800';
                card.innerHTML = `
                    <div>
                        <div class="relative h-48 overflow-hidden bg-space-950">
                            ${coverHTML(cardArt, locked)}
                            <span class="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-space-950/80 text-cyan-300 border border-cyan-500/30">
                                ${esc(art.category)}
                            </span>
                        </div>
                        <div class="p-5 space-y-2">
                            <div class="flex items-center justify-between text-[11px] text-gray-400">
                                <span><i class="fa-regular fa-clock mr-1"></i>${esc(art.readTime)}</span>
                                <span><i class="fa-solid fa-user-pen mr-1"></i>${esc(art.author)}</span>
                            </div>
                            <h3 class="font-bold text-white text-lg leading-snug hover:text-cyan-400 transition-colors cursor-pointer" onclick="openArticle(decodeURIComponent('${artArg}'))">
                                ${locked ? '<i class="fa-solid fa-lock text-amber-400 text-sm mr-1"></i>' : ''}${esc(art.title)}
                            </h3>
                            <p class="text-gray-400 text-xs line-clamp-3 leading-relaxed">
                                ${locked ? 'Contenido bloqueado. Desbloquéalo con tokens para leer el artículo, ver la simulación 3D y resolver los quizzes.' : esc(art.content)}
                            </p>
                        </div>
                    </div>
                    <div class="px-5 pb-5 pt-2 border-t border-gray-800/60">
                        ${locked ? `<button onclick="unlockArticle(decodeURIComponent('${artArg}'))" class="w-full py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500 hover:text-space-950 text-amber-400 font-bold text-xs transition-all flex items-center justify-center gap-2 border border-amber-500/30"><i class="fa-solid fa-lock"></i> ${needRank(art) ? 'Requiere rango ' + RANKS[art.minRank].n : 'Desbloquear por ' + artCost(art) + ' Tokens'}</button>` : `<button onclick="openArticle(decodeURIComponent('${artArg}'))" class="w-full py-2.5 rounded-xl bg-space-800 hover:bg-cyan-500 hover:text-white text-cyan-400 font-semibold text-xs transition-all flex items-center justify-center gap-2 border border-cyan-500/20"><i class="fa-solid fa-book-open"></i> Leer Artículo y Simulación 3D</button>`}
                    </div>
                `;
                grid.appendChild(card);
            });
        }

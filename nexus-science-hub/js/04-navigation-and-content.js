/* Inicio, navegación y contenido de artículos. Archivo clásico compartido con el resto de js/*.js; respeta el orden del index.html. */
function setBackendNotice(status) {
    const notice = document.getElementById('nexus-local-security-notice');
    const title = document.getElementById('nexus-storage-status-title');
    const detail = document.getElementById('nexus-storage-status-detail');
    if (!notice || !title || !detail) return;

    if (status === 'connected') {
        notice.className = 'mb-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs leading-relaxed text-emerald-100';
        title.textContent = 'Base de datos Supabase conectada:';
        detail.textContent = 'las cuentas, el progreso y las funciones de comunidad usan el backend configurado. No compartas contraseñas ni datos sensibles.';
        return;
    }
    if (status === 'unavailable') {
        notice.className = 'mb-6 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs leading-relaxed text-rose-100';
        title.textContent = 'No se pudo verificar Supabase:';
        detail.textContent = 'el inicio de sesión y la sincronización pueden fallar. Comprueba la conexión y las migraciones 001–003; no uses el modo local para cuentas reales.';
        return;
    }
    if (status === 'local') {
        notice.className = 'mb-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-100';
        title.textContent = 'Modo local de demostración:';
        detail.textContent = 'las cuentas, tokens, rangos y chats se guardan en este navegador y pueden modificarse. No uses datos sensibles ni contraseñas reutilizadas.';
    }
}

window.onload = async function() {
            if (window.NexusBackend && NexusBackend.isReady()) {
                renderArticles();
                updateUI();
                try {
                    await NexusBackend.init();
                    setBackendNotice('connected');
                } catch (err) {
                    console.warn('NEXUS: error al inicializar Supabase:', err);
                    setBackendNotice('unavailable');
                    showToast('No se pudo conectar con Supabase en este momento.', 'error');
                }
                return;
            }
            setBackendNotice('local');
            loadUserFromStorage();
            renderArticles();
            updateUI();
            startNotificationPolling();
            if (!store.persistent) showToast('El almacenamiento persistente no está disponible. Los datos pueden perderse al cerrar o recargar esta página.', 'error');
        };

        function filterArticles(category) {
            currentFilter = category;
            document.querySelectorAll('.cat-btn').forEach(btn => {
                if (btn.dataset.category === category) {
                    btn.className = 'cat-btn active px-4 py-2 rounded-xl text-xs sm:text-sm font-medium bg-cyan-500 text-white shadow-lg shadow-cyan-500/20 whitespace-nowrap transition-all';
                } else {
                    btn.className = 'cat-btn px-4 py-2 rounded-xl text-xs sm:text-sm font-medium bg-space-800 text-gray-400 hover:text-white hover:bg-space-700 whitespace-nowrap transition-all';
                }
            });
            renderArticles();
        }

        function openArticle(articleId) {
            const article = articles.find(a => a.id === articleId);
            if (!article) return;
            if (isCommunityQuiz(article) && !isValidCommunityQuiz(article)) {
                showToast('Este quiz contiene datos incompletos o no válidos y no se puede abrir.', 'error');
                return;
            }
            if (isCommunityQuiz(article) && article.isActive === false && !canManageCommunityQuiz(article)) {
                showToast('Este nivel está temporalmente deshabilitado por su creador.', 'info');
                return;
            }
            if (isLocked(article)) { unlockArticle(articleId); return; }
            activeArticle = article;

            const overlay = document.getElementById('quiz-title-overlay');
            const overlayTitle = document.getElementById('quiz-overlay-title-text');
            if (overlay && overlayTitle) {
                overlayTitle.innerText = article.title;
                overlay.classList.remove('hidden');
                overlay.classList.add('animate-quiz-title-overlay');
                setTimeout(() => {
                    overlay.classList.add('hidden');
                    overlay.classList.remove('animate-quiz-title-overlay');
                }, 2000);
            }

            document.getElementById('art-detail-title').innerText = article.title;
            document.getElementById('art-detail-category').innerText = article.category;
            document.getElementById('art-detail-author').innerHTML = `<i class="fa-regular fa-user"></i> ${esc(article.author || '')}`;
            document.getElementById('art-detail-read-time').innerHTML = `<i class="fa-regular fa-clock"></i> ${esc(article.readTime || '')}`;
            document.getElementById('art-detail-art').innerHTML = artInline(article.title) + (article.image ? photoTag(article.image, article.title) : '');
            document.getElementById('art-detail-content').innerText = article.content;

            navigateTo('article-detail');
            renderQuizStage(article, 1);
        }

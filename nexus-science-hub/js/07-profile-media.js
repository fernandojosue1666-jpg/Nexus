/* Fotografías, portadas y GIF de perfil. Archivo clásico compartido con el resto de js/*.js; respeta el orden del index.html. */
// Selector de medios: fotos locales y GIF mediante enlace directo HTTPS.
        let profileMediaTarget = 'profilePhoto';
        let profileMediaOperationId = 0;
        function cancelProfileMediaOperations() { profileMediaOperationId += 1; }
        const profileMediaSessionIsCurrent = (user, operationId) => currentUser === user && operationId === profileMediaOperationId;
        function openProfilePhotoPicker(target = 'profilePhoto') {
            if (!currentUser) { openAuthModal('login'); return; }
            profileMediaTarget = target === 'profileCover' ? 'profileCover' : 'profilePhoto';
            const title = document.getElementById('profile-media-picker-title');
            const input = document.getElementById('profile-gif-url');
            if (title) title.textContent = profileMediaTarget === 'profileCover' ? 'Seleccionar portada del perfil' : 'Seleccionar imagen de perfil';
            if (input) input.value = '';
            const picker = document.getElementById('profile-media-picker');
            if (picker) picker.classList.remove('hidden');
        }
        function closeProfilePhotoPicker() {
            const picker = document.getElementById('profile-media-picker');
            if (picker) picker.classList.add('hidden');
        }
        function selectProfilePhotoSource(source) {
            if (source !== 'photo') return;
            const inputId = profileMediaTarget === 'profileCover' ? 'profile-cover-input' : 'profile-photo-input';
            const fileInput = document.getElementById(inputId);
            closeProfilePhotoPicker();
            if (fileInput) fileInput.click();
        }

        function applyProfileGifUrl() {
            if (!currentUser) { closeProfilePhotoPicker(); openAuthModal('login'); return; }
            const input = document.getElementById('profile-gif-url');
            const raw = String(input && input.value || '').trim();
            let url;
            try { url = new URL(raw); } catch (_) { showToast('Pega un enlace válido y directo a un GIF.', 'error'); return; }
            if (url.protocol !== 'https:' || url.username || url.password || !url.pathname.toLowerCase().endsWith('.gif') || url.href.length > 2048) {
                showToast('Usa un enlace HTTPS directo a un archivo .gif, no el enlace de una página web.', 'error'); return;
            }
            const target = profileMediaTarget === 'profileCover' ? 'profileCover' : 'profilePhoto';
            const targetUser = currentUser;
            const operationId = ++profileMediaOperationId;
            const previous = targetUser[target] || '';
            const oldCurrent = store.getItem('nexus_user_v2');
            const oldUsers = store.getItem('nexus_users');
            const probe = new Image();
            probe.referrerPolicy = 'no-referrer';
            probe.onload = async () => {
                if (!profileMediaSessionIsCurrent(targetUser, operationId)) return;
                if (!probe.naturalWidth || !probe.naturalHeight || probe.naturalWidth * probe.naturalHeight > 16000000) {
                    showToast('El GIF tiene dimensiones demasiado grandes.', 'error'); return;
                }
                if (window.NexusBackend && NexusBackend.isReady() && targetUser.id) {
                    const patch = target === 'profileCover'
                        ? { cover_gif_url: url.href, cover_path: null }
                        : { avatar_gif_url: url.href, avatar_path: null };
                    const { error } = await NexusBackend.client.from('profiles').update(patch).eq('id', targetUser.id);
                    if (error) { showToast('No se pudo guardar el enlace del GIF en Supabase.', 'error'); return; }
                    await NexusBackend.hydrateCurrentUser();
                    await NexusBackend.refreshLeaderboard();
                    closeProfilePhotoPicker(); updateUI(); openProfileModal();
                    showToast(target === 'profileCover' ? 'GIF de portada actualizado.' : 'GIF de perfil actualizado.', 'success');
                    return;
                }
                try {
                    targetUser[target] = url.href;
                    saveUserToStorage();
                    closeProfilePhotoPicker(); updateUI(); openProfileModal();
                    showToast(target === 'profileCover' ? 'GIF de portada actualizado.' : 'GIF de perfil actualizado.', 'success');
                } catch (error) {
                    targetUser[target] = previous;
                    try {
                        if (oldCurrent === null) store.removeItem('nexus_user_v2'); else store.setItem('nexus_user_v2', oldCurrent);
                        if (oldUsers === null) store.removeItem('nexus_users'); else store.setItem('nexus_users', oldUsers);
                    } catch (_) {}
                    showToast('No se pudo guardar el enlace del GIF.', 'error');
                }
            };
            probe.onerror = () => {
                if (profileMediaSessionIsCurrent(targetUser, operationId)) showToast('No se pudo cargar ese GIF. Comprueba que el enlace sea público y directo.', 'error');
            };
            probe.src = url.href;
        }

        // Las fotos normales se eligen del dispositivo. Los GIF se añaden mediante URL.
        function handleProfileImageUpload(input, field = 'profilePhoto') {
            const file = input && input.files && input.files[0];
            if (!file || !currentUser) return;
            field = field === 'profileCover' ? 'profileCover' : 'profilePhoto';
            const targetUser = currentUser;
            const operationId = ++profileMediaOperationId;
            const allowed = ['image/jpeg', 'image/png', 'image/webp'];
            if (!allowed.includes(file.type)) {
                showToast('Para imágenes locales, elige JPG, PNG o WEBP.', 'error'); input.value = ''; return;
            }
            const maxBytes = 6 * 1024 * 1024;
            if (file.size <= 0 || file.size > maxBytes) {
                showToast('El archivo debe pesar entre 1 byte y 6 MB.', 'error'); input.value = ''; return;
            }
            const previous = targetUser[field] || '';
            const oldCurrent = store.getItem('nexus_user_v2');
            const oldUsers = store.getItem('nexus_users');
            const reader = new FileReader();
            reader.onerror = () => {
                if (profileMediaSessionIsCurrent(targetUser, operationId)) showToast('No se pudo leer la imagen.', 'error');
                input.value = '';
            };
            reader.onload = () => {
                if (!profileMediaSessionIsCurrent(targetUser, operationId)) { input.value = ''; return; }
                const dataUrl = String(reader.result || '');
                if (!/^data:image\/(?:jpeg|png|webp);base64,/i.test(dataUrl) || dataUrl.length > 9000000) {
                    showToast('El archivo no tiene un formato de imagen permitido.', 'error'); input.value = ''; return;
                }
                const image = new Image();
                image.onerror = () => { if (profileMediaSessionIsCurrent(targetUser, operationId)) showToast('El archivo no contiene una imagen válida.', 'error'); input.value = ''; };
                image.onload = () => {
                    if (!profileMediaSessionIsCurrent(targetUser, operationId)) { input.value = ''; return; }
                    const sourcePixels = image.naturalWidth * image.naturalHeight;
                    const maxSourcePixels = field === 'profileCover' ? 20000000 : 12000000;
                    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth > 10000 || image.naturalHeight > 10000 || sourcePixels > maxSourcePixels) {
                        showToast('La imagen tiene dimensiones demasiado grandes. Reduce su resolución e inténtalo de nuevo.', 'error'); input.value = ''; return;
                    }
                    const maxSide = field === 'profileCover' ? 1600 : 512;
                    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
                    const width = Math.max(1, Math.round(image.naturalWidth * scale));
                    const height = Math.max(1, Math.round(image.naturalHeight * scale));
                    const canvas = document.createElement('canvas');
                    canvas.width = width; canvas.height = height;
                    const context = canvas.getContext('2d', { alpha: false });
                    if (!context) { showToast('No se pudo procesar la imagen.', 'error'); input.value = ''; return; }
                    try {
                        context.drawImage(image, 0, 0, width, height);
                        if (window.NexusBackend && NexusBackend.isReady() && targetUser.id) {
                            canvas.toBlob(async blob => {
                                if (!blob || !profileMediaSessionIsCurrent(targetUser, operationId)) { input.value = ''; return; }
                                const storagePath = `${targetUser.id}/${field === 'profileCover' ? 'cover' : 'avatar'}_${Date.now()}.jpg`;
                                const { error: upErr } = await NexusBackend.client.storage.from('nexus-profiles').upload(storagePath, blob, { contentType: 'image/jpeg', upsert: false });
                                if (upErr) {
                                    showToast('No se pudo subir la imagen a Supabase Storage.', 'error');
                                    input.value = '';
                                    return;
                                }
                                const oldPath = field === 'profileCover' ? targetUser.coverPath : targetUser.avatarPath;
                                const patch = field === 'profileCover'
                                    ? { cover_path: storagePath, cover_gif_url: null }
                                    : { avatar_path: storagePath, avatar_gif_url: null };
                                const { error: profErr } = await NexusBackend.client.from('profiles').update(patch).eq('id', targetUser.id);
                                if (profErr) {
                                    showToast('No se pudo actualizar tu perfil en Supabase.', 'error');
                                    input.value = '';
                                    return;
                                }
                                if (oldPath && oldPath !== storagePath) {
                                    NexusBackend.client.storage.from('nexus-profiles').remove([oldPath]).catch(() => {});
                                }
                                await NexusBackend.hydrateCurrentUser();
                                await NexusBackend.refreshLeaderboard();
                                updateUI(); openProfileModal();
                                showToast(field === 'profileCover' ? 'Foto de portada actualizada.' : 'Foto de perfil actualizada.', 'success');
                                input.value = '';
                            }, 'image/jpeg', field === 'profileCover' ? 0.78 : 0.82);
                            return;
                        }
                        const imageData = canvas.toDataURL('image/jpeg', field === 'profileCover' ? 0.78 : 0.82);
                        if (!profileMediaSessionIsCurrent(targetUser, operationId)) { input.value = ''; return; }
                        targetUser[field] = imageData;
                        saveUserToStorage(); updateUI(); openProfileModal();
                        showToast(field === 'profileCover' ? 'Foto de portada actualizada.' : 'Foto de perfil actualizada.', 'success');
                    } catch (error) {
                        targetUser[field] = previous;
                        try {
                            if (oldCurrent === null) store.removeItem('nexus_user_v2'); else store.setItem('nexus_user_v2', oldCurrent);
                            if (oldUsers === null) store.removeItem('nexus_users'); else store.setItem('nexus_users', oldUsers);
                        } catch (_) {}
                        showToast('No hay espacio suficiente para guardar la imagen. Prueba con un archivo más pequeño.', 'error');
                    } finally {
                        canvas.width = 1; canvas.height = 1;
                        input.value = '';
                    }
                };
                image.src = dataUrl;
            };
            reader.readAsDataURL(file);
        }

        // Compatibilidad con cualquier llamada anterior a este manejador.
        function handleProfilePhotoUpload(input) { handleProfileImageUpload(input, 'profilePhoto'); }

        async function removeProfilePhoto() {
            if (!currentUser || !currentUser.profilePhoto) return;
            if (window.NexusBackend && NexusBackend.isReady() && currentUser.id) {
                const oldPath = currentUser.avatarPath;
                const { error } = await NexusBackend.client.from('profiles').update({ avatar_path: null, avatar_gif_url: null }).eq('id', currentUser.id);
                if (error) { showToast('No se pudo actualizar tu perfil.', 'error'); return; }
                if (oldPath) NexusBackend.client.storage.from('nexus-profiles').remove([oldPath]).catch(() => {});
                await NexusBackend.hydrateCurrentUser();
                await NexusBackend.refreshLeaderboard();
                updateUI(); openProfileModal();
                showToast('Foto de perfil eliminada.', 'success');
                return;
            }
            const previousPhoto = currentUser.profilePhoto;
            currentUser.profilePhoto = '';
            try {
                saveUserToStorage();
                updateUI();
                openProfileModal();
                showToast('Foto de perfil eliminada.', 'success');
            } catch (error) {
                currentUser.profilePhoto = previousPhoto;
                showToast('No se pudo actualizar tu perfil.', 'error');
            }
        }

        async function removeProfileCover() {
            if (!currentUser || !currentUser.profileCover) return;
            if (window.NexusBackend && NexusBackend.isReady() && currentUser.id) {
                const oldPath = currentUser.coverPath;
                const { error } = await NexusBackend.client.from('profiles').update({ cover_path: null, cover_gif_url: null }).eq('id', currentUser.id);
                if (error) { showToast('No se pudo actualizar tu portada.', 'error'); return; }
                if (oldPath) NexusBackend.client.storage.from('nexus-profiles').remove([oldPath]).catch(() => {});
                await NexusBackend.hydrateCurrentUser();
                await NexusBackend.refreshLeaderboard();
                updateUI(); openProfileModal();
                showToast('Foto de portada eliminada.', 'success');
                return;
            }
            const previousCover = currentUser.profileCover;
            currentUser.profileCover = '';
            try {
                saveUserToStorage();
                updateUI();
                openProfileModal();
                showToast('Foto de portada eliminada.', 'success');
            } catch (error) {
                currentUser.profileCover = previousCover;
                showToast('No se pudo actualizar tu portada.', 'error');
            }
        }

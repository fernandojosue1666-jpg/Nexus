# Seguridad de NEXUS Science Hub

## Estado real: cliente conectado, pendiente de verificación para producción

Este proyecto configura un cliente Supabase para Auth y datos remotos. La página verifica que el
catálogo requerido esté accesible y muestra el estado de conexión. La seguridad efectiva depende
de aplicar las migraciones 001–003, mantener RLS y desplegar las Edge Functions en el proyecto
correcto. **No consideres la configuración lista para producción hasta validar esos requisitos.**

Cuando Supabase no está configurado, la interfaz conserva un modo local de demostración. `localStorage`,
el JavaScript y los valores visibles en el navegador pueden modificarse; PBKDF2 no convierte ese
modo en un sistema seguro de identidad ni de pagos. No uses el modo local para cuentas reales,
datos privados ni como ranking oficial.

## Cambios aplicados en esta entrega

- Contraseñas locales nuevas: PBKDF2-HMAC-SHA-256, sal aleatoria y 310.000 iteraciones.
  Los hashes antiguos solo se migran después de verificar la contraseña antigua. Las cuentas
  sin un hash verificable ya no permiten entrar con una contraseña arbitraria.
- La instantánea de sesión local no incluye el hash de contraseña ni duplica las fotografías;
  las imágenes locales se recuperan desde el registro local al restaurar la sesión.
- Los privilegios automáticos por escribir el correo fundador están desactivados. El número
  local reservado `#1` no se asigna por correo ni concede permisos. El rol fundador debe asignarse
  en servidor después de verificar la identidad por un canal independiente.
- La recuperación local de contraseña está desactivada. La recuperación debe hacerse mediante
  Supabase Auth y un enlace de un solo uso enviado por correo.
- Datos de quizzes comunitarios validados, texto almacenado sin pre-escapar y escapado al
  renderizar. Los mensajes, comentarios y campos visibles se insertan como texto seguro.
- Límites de tamaño, dimensiones y formato para imágenes; verificación de sesión al terminar
  operaciones asíncronas; cancelación de cargas pendientes al cerrar sesión.
- La lista local de quizzes, chat, amistades y mensajes tiene límites defensivos de tamaño.
- Las simulaciones Three.js liberan renderer, geometrías, materiales, texturas, listeners y
  animaciones; los temporizadores de quiz se detienen al salir de la pantalla.
- `_headers` incorpora CSP de transición, HSTS, anti-iframe, `nosniff`, política de referrer,
  Permissions Policy y cabeceras adicionales de defensa en profundidad.
- SQL para Supabase (migraciones 001–003): RLS, privilegios mínimos, perfiles, progreso no editable por el cliente,
  quizzes, etapas validadas, mensajería, amistades, comentarios, votos, notificaciones,
  límites de escritura y recompensas calculadas en servidor.
- Edge Function `award-community-stage`: autentica el token, limita el origen CORS y delega
  el premio a una función SQL que solo ejecuta `service_role`. La clave secreta no está en el
  navegador ni en el repositorio.

## Verificaciones pendientes antes de producción

El frontend ya utiliza Supabase Auth, tablas y RPCs. La conexión visible en la página confirma el
acceso al catálogo de rangos, pero no verifica por sí sola el despliegue de funciones, los ajustes
de Auth ni todas las políticas RLS. En particular:

- La configuración apunta a Supabase, pero se debe confirmar que ambas Edge Functions están
  desplegadas y que las URL de Auth y `NEXUS_ALLOWED_ORIGINS` corresponden al dominio publicado.
- El modo local permanece como fallback si no se carga una configuración válida; no lo uses como
  alternativa para cuentas reales ni operaciones sensibles.
- Los identificadores `art-usr-*` de la demo son locales; al migrar quizzes se deben usar los
  UUID que devuelve `community_quizzes`.
- El bucket `nexus-profiles` es privado. La función `get-profile-media` emite URLs firmadas breves;
  confirma que esté desplegada antes de depender de fotos de otros usuarios.
- Los datos antiguos de `localStorage` no se migran automáticamente. La migración de cuentas
  debe verificar la propiedad de la cuenta; no importes hashes locales como credenciales válidas.

## Configuración de Supabase

1. Crea un proyecto en Supabase y activa confirmación de correo en Auth.
2. Ejecuta en SQL Editor, en este orden:
   - `supabase/001_security_foundation.sql`
   - `supabase/002_social_and_rewards.sql`
   - `supabase/003_complete_backend_sync.sql`
3. Revisa las políticas RLS. En `profiles`, el usuario solo puede modificar su nombre y rutas
   de imagen; no puede escribir `role`. `user_progress` y `token_transactions` no permiten
   escrituras desde `anon` o `authenticated`.
4. El bucket `nexus-profiles` se crea privado, con límite de 6 MB y tipos de imagen permitidos.
5. Instala Supabase CLI, enlaza el proyecto y despliega la Edge Function:

   ```bash
   supabase login
   supabase link --project-ref TU_PROJECT_REF
   supabase secrets set NEXUS_ALLOWED_ORIGINS=https://tu-dominio.com,http://localhost:5500
   supabase functions deploy award-community-stage
   supabase functions deploy get-profile-media
   ```

   Mantén `verify_jwt = true` en `supabase/config.toml`. Supabase proporciona las variables
   `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` al entorno de la función.
   No copies la clave `service_role` a archivos `js/`, HTML, GitHub ni al navegador.
6. La Edge Function espera `quizId` como UUID de base de datos, `stageNumber` 1–3 y la respuesta
   tipada. Verifica el resultado en el servidor antes de actualizar la interfaz.
7. El frontend actual carga `js/supabase-config.js` y usa Supabase. Confirma que la URL y la clave
   *publishable* correspondan al proyecto enlazado; el archivo `js/supabase-config.example.js`
   es solo una plantilla.
8. Asigna roles administrativos usando una operación protegida desde backend después de
   verificar la cuenta fundadora. Nunca concedas el rol por comparar el email del formulario.

## Reglas que no se deben debilitar

- No concedas al cliente permisos `UPDATE` sobre `role`, `tokens`, `earned_tokens`, `rank`,
  historial de recompensas ni finalización de niveles.
- Usa Edge Functions o RPCs con permisos explícitos para compras, desbloqueos, IDs globales,
  recompensas y roles. Calcula los importes en el servidor; nunca aceptes el multiplicador o
  la cantidad de tokens que envíe el navegador.
- Mantén RLS activo en todas las tablas accesibles desde el cliente. No expongas el esquema
  `private` en la configuración de esquemas de la API de Supabase: contiene claves correctas
  de quizzes y debe seguir siendo accesible solo por funciones de servidor autorizadas.
- Verifica siempre propietario del quiz, participantes de cada chat y relación de amistad.
- Configura MFA para administradores, recuperación de cuenta segura, límites anti-spam,
  moderación, alertas, copias de seguridad y procedimiento de respuesta a incidentes.
- Prueba las políticas con dos cuentas diferentes, `anon` y `authenticated`; comprueba que
  A no puede leer mensajes privados de B ni modificar su perfil, puntos, rango o archivos.
- Revisa la región, cuotas y política de retención de datos antes de invitar usuarios reales.

## CSP y cabeceras HTTP

`_headers` es compatible con Cloudflare Pages y Netlify. HSTS requiere HTTPS real y debe
mantenerse únicamente si el dominio siempre sirve por HTTPS. No se ha activado `includeSubDomains`
ni `preload` porque la configuración del dominio no está confirmada.

La CSP sigue siendo transitoria: se conserva `script-src 'unsafe-inline'` y
`style-src 'unsafe-inline'` porque el sitio tiene numerosos `onclick`, `oninput`, `onload`,
estilos inline y Tailwind Play CDN. Esto debilita la protección frente a XSS. Para endurecerla
más hay que retirar todos los manejadores inline, mover estilos a CSS, compilar Tailwind localmente
y después eliminar `unsafe-inline`. No agregues `unsafe-eval`.

Los scripts y fuentes externas siguen dependiendo de CDN. Para reducir la cadena de suministro,
fija versiones, usa SRI cuando el proveedor lo permita o empaqueta dependencias locales y actualiza
las dependencias de forma controlada.

## Comprobaciones

Desde la raíz del proyecto:

```bash
./check-project.sh
```

Este script comprueba sintaxis de los JavaScript del navegador, rutas locales y varias condiciones
de seguridad. No sustituye pruebas en navegador, auditoría profesional ni ejecución de las
migraciones en una base PostgreSQL real. Antes de producción, ejecuta las migraciones en un
proyecto Supabase de prueba y valida RLS con dos identidades separadas.

Para desarrollo local usa `http://localhost` o HTTPS. Web Crypto necesita un contexto seguro.

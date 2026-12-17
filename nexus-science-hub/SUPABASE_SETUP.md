# Preparar el backend de NEXUS con Supabase

Esta guía describe el backend de Supabase que ya carga el frontend de este proyecto. La página
verifica la conexión a la base de datos; esa comprobación no confirma que las Edge Functions estén
desplegadas ni que Auth tenga configuradas las URL de producción.

## Migraciones de base de datos

En Supabase → SQL Editor, ejecuta en este orden:

1. `supabase/001_security_foundation.sql`
2. `supabase/002_social_and_rewards.sql`
3. `supabase/003_complete_backend_sync.sql`

La primera migración crea perfiles, progreso, quizzes, etapas, transacciones y el bucket privado.
La segunda añade amistades, chat, mensajes, comentarios, votos, notificaciones, validación de
etapas, límites de escritura y una función segura de recompensas. La tercera agrega catálogos,
RPCs para progreso, compras y ranking, y los campos usados por la sincronización del frontend.
Las respuestas correctas se guardan en `private.quiz_stage_answers`; `public.quiz_stages` solo
conserva preguntas y opciones. No expongas el esquema `private` en la API de Supabase.

Ejecuta las tres migraciones en orden. No vuelvas a ejecutar una migración sobre una base con
datos sin revisar primero su contenido y el historial de migraciones.

## Desplegar las Edge Functions

Requiere Supabase CLI:

```bash
supabase login
supabase link --project-ref TU_PROJECT_REF
supabase secrets set NEXUS_ALLOWED_ORIGINS=https://tu-dominio.com,http://localhost:5500
supabase functions deploy award-community-stage
supabase functions deploy get-profile-media
```

El archivo `supabase/config.toml` mantiene la comprobación JWT activa. La función comprueba el
token con Supabase Auth, valida el cuerpo y el origen, y llama a
`complete_community_quiz_stage`. El cálculo de tokens se hace en PostgreSQL: el cliente no envía
la cantidad a conceder. Hay un límite de 20 intentos por usuario/quiz/minuto en la función SQL,
y los chats, mensajes, comentarios y solicitudes tienen límites de escritura en triggers.

La función solo procesa quizzes comunitarios con UUID de base de datos; los IDs locales `art-usr-*`
no son UUID y deben migrarse. Las recompensas base son 5, 10 y 20 Tokens, y el servidor aplica el
multiplicador del rango guardado en `user_progress`.

## Frontend y configuración pendiente

El frontend ya inicializa Supabase Auth y usa las tablas/RPCs del esquema para cuentas, progreso,
quizzes, ranking y comunidad. `js/supabase-config.js` contiene la URL y la clave *publishable* del
proyecto; esta clave puede estar en el navegador y no reemplaza las políticas RLS. La conexión a
la base se comprueba leyendo `ranks_catalog`. El archivo `js/supabase-config.example.js` solo es
una plantilla para otro proyecto.

Antes de producción:

1. Confirma que las migraciones 001–003 se aplicaron en el proyecto cuyo URL está configurado.
2. En Supabase Auth, configura confirmación de correo y las URLs de redirección de tu dominio.
3. Despliega ambas Edge Functions y establece `NEXUS_ALLOWED_ORIGINS` con el origen real de la
   web y los orígenes locales que uses para desarrollo.
4. Guarda imágenes en el bucket `nexus-profiles` con una ruta `user-uuid/nombre-aleatorio.ext`.
   El bucket es privado; genera URLs firmadas breves para mostrar imágenes ajenas.
5. Verifica los flujos de Auth, recuperación, compras, ranking, mensajería y recompensas con dos
   cuentas de prueba. No actualices `user_progress` directamente desde el cliente.
6. La configuración actual deja la verificación JWT activada para `award-community-stage`; la
   función `get-profile-media` también debe recibir usuarios autenticados.

## Validaciones previas a producción

- Usuario A no puede leer mensajes, notificaciones ni progreso de B.
- Un usuario normal no puede crear un quiz de comunidad si su rango de servidor no es 10.
- Un cliente no puede modificar saldos, rangos, roles ni transacciones.
- Un usuario no puede escribir mensajes a alguien sin amistad aceptada.
- Las respuestas correctas no aparecen en la respuesta pública de `quiz_stages`; el navegador
  solo recibe preguntas y opciones. La Edge Function valida la respuesta contra la tabla privada.
- Las respuestas incorrectas no dan Tokens y los reenvíos de respuestas correctas no duplican
  recompensas.
- Las imágenes y rutas de Storage cumplen el límite y pertenecen al usuario correspondiente.
- La recuperación de cuenta, MFA administrativo, copias de seguridad y monitoreo están activos.

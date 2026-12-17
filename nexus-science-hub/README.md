# NEXUS Science Hub

Proyecto reorganizado a partir del HTML original. La interfaz y el comportamiento existente se mantienen, pero los estilos y el JavaScript se han extraído a archivos separados.

## Estructura

```text
nexus-science-hub/
├── index.html
├── README.md
├── SECURITY.md
├── SUPABASE_SETUP.md
├── _headers
├── check-project.sh
├── tests/
│   └── security-smoke.cjs
├── supabase/
│   ├── 001_security_foundation.sql
│   ├── 002_social_and_rewards.sql
│   ├── 003_complete_backend_sync.sql
│   ├── config.toml
│   └── functions/
│       ├── award-community-stage/index.ts
│       └── get-profile-media/index.ts
├── css/
│   └── styles.css
└── js/
    ├── 00-supabase-client.js
    ├── tailwind.config.js
    ├── supabase-config.js
    ├── supabase-config.example.js
    ├── 01-article-data.js
    ├── 02-state-and-render.js
    ├── 03-community-and-social.js
    ├── 04-navigation-and-content.js
    ├── 05-simulations-and-quiz-flow.js
    ├── 06-users-and-ranks.js
    ├── 07-profile-media.js
    ├── 08-auth-and-rewards.js
    ├── 09-achievements-and-notifications.js
    ├── 10-audio.js
    └── 11-shop-and-profile.js
```

## Cómo abrirlo

1. Descarga y extrae el ZIP completo.
2. Abre la carpeta `nexus-science-hub` en Visual Studio Code.
3. Inicia un servidor local (por ejemplo, la extensión **Live Server**) y abre `index.html`.

También puedes ejecutar desde esta carpeta:

```bash
python -m http.server 8000
```

Después abre `http://localhost:8000` en el navegador.

La página carga Tailwind CSS, Three.js, Font Awesome y Google Fonts desde CDN, por lo que necesitas conexión a Internet para que todas las fuentes, iconos, estilos y simulaciones externas estén disponibles.

## Importante: orden de JavaScript

Los archivos `js/01-...js` a `js/11-...js` son scripts clásicos y se cargan en orden desde `index.html`. Comparten el mismo ámbito global porque la página usa manejadores HTML como `onclick="..."`. **No cambies su orden, no los conviertas a `type="module"` y no renombres los archivos sin actualizar `index.html`.**

El HTML principal conserva la estructura de las secciones y modales; `css/styles.css` contiene los estilos que antes estaban dentro de etiquetas `<style>`; `js/tailwind.config.js` contiene la configuración de Tailwind.

## Backend y modo local

El frontend de este proyecto está configurado para Supabase en `js/supabase-config.js`. Con las
migraciones 001–003 aplicadas, usa Supabase Auth y sincroniza perfiles, progreso, ranking y
funciones de comunidad con la base de datos. El almacenamiento local queda como modo de
demostración/fallback cuando la configuración del cliente no está disponible; no es seguro para
cuentas reales. La página muestra si pudo verificar la conexión y el catálogo requerido.

El cliente contiene una clave *publishable*, diseñada para usarse en el navegador; nunca agregues
una clave `service_role` o una clave secreta al frontend. La autenticación, las políticas RLS y
las Edge Functions deben estar configuradas en el proyecto Supabase antes de producción.

## Comprobación rápida

Con Node.js 18 o superior y Python 3, ejecuta desde la raíz del proyecto:

```bash
./check-project.sh
```

El script valida la sintaxis de JavaScript, realiza pruebas del helper PBKDF2, comprueba las rutas
locales y verifica de forma estática algunos controles del SQL y la Edge Function. No ejecuta las
migraciones contra PostgreSQL ni sustituye pruebas de navegador o auditoría de seguridad.

## Seguridad y backend

Lee `SECURITY.md` y `SUPABASE_SETUP.md` antes de publicar. El cliente y las migraciones preparan
la conexión con Supabase; confirma que las tres migraciones y las Edge Functions estén instaladas
en el proyecto correcto antes de habilitar cuentas reales.

Ejecuta `supabase/001_security_foundation.sql`, `supabase/002_social_and_rewards.sql` y
`supabase/003_complete_backend_sync.sql`, en ese orden, en un proyecto de prueba primero. Después
despliega las funciones `award-community-stage` y `get-profile-media` siguiendo
`SUPABASE_SETUP.md`. El archivo `js/supabase-config.example.js` es una plantilla; el proyecto
actual carga `js/supabase-config.js`.

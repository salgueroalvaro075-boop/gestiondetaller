# Sistema de Gestión de Taller de Camiones — Guía de puesta en marcha

Todo se resuelve con: **(1)** dos scripts SQL que pegas, **(2)** dos variables (URL y clave pública) y **(3)** un bucket que el script ya crea por ti.
No necesitas CLI de Supabase, Edge Functions ni el Table Editor.

## Parte A — En Supabase

1. Entra a https://supabase.com, crea un **New project** y espera a que termine de crearse.
2. Ve a **Authentication → Sign In / Providers → Email** y **desactiva "Confirm email"**. Guarda.
   (Así los usuarios que crees desde el sistema podrán ingresar de inmediato.)
3. Ve a **Authentication → Users → Add user → Create new user**. Escribe un correo y una contraseña para el administrador y marca **Auto Confirm User**. Anota ese correo (el administrador ingresa con él; los demás usuarios ingresan con un ID de usuario).
4. Ve a **SQL Editor → New query**. Abre el archivo `sql/schema.sql`, copia TODO su contenido, pégalo y pulsa **Run**. Debe terminar con "Success".
5. En otra consulta nueva abre `sql/admin.sql`, cambia `CAMBIA_ESTE_CORREO@ejemplo.com` por el correo del paso 3 y pulsa **Run**. Al final verás una fila con `role = admin`.
6. **Bucket:** el script `schema.sql` ya crea el bucket privado `documentos-taller`. Compruébalo en **Storage**. Si no aparece, créalo a mano: **New bucket**, nombre exacto `documentos-taller`, **Public bucket: desactivado (privado)**, y vuelve a ejecutar `schema.sql`.
7. Ve a **Project Settings → API** y copia:
   - **Project URL**
   - **Publishable / anon key** (la clave pública). No uses nunca la `service_role`.

## Parte B — Variables de conexión

1. Copia `.env.example` como `.env` y completa:
   ```
   VITE_SUPABASE_URL=la URL del proyecto
   VITE_SUPABASE_ANON_KEY=la clave pública
   ```
2. No pegues estas claves dentro del código. El `.env` está en `.gitignore`.

## Parte C — En Vercel

1. Sube la carpeta del proyecto a un repositorio de GitHub (sin el archivo `.env`).
2. En https://vercel.com: **Add New → Project**, elige el repositorio. Vercel detecta **Vite** solo.
3. Antes de desplegar, abre **Environment Variables** y usa **Import .env** (o pega las dos variables a mano).
4. Pulsa **Deploy**. El archivo `vercel.json` ya hace que las rutas internas funcionen al refrescar la página.
5. Si cambias las variables más adelante, debes volver a desplegar (**Redeploy**).

## Primer uso

1. Entra a tu URL de Vercel con el correo y la contraseña del administrador.
2. En **Usuarios → Nuevo usuario** crea al jefe de taller, recepcionistas y técnicos (con su especialidad). No hace falta volver a Supabase.
3. El nombre y los datos del taller que salen en el PDF se cambian en `src/lib/constants.ts` (`WORKSHOP`). La moneda es `CURRENCY` (por defecto "Bs").

## Resumen en pocos pasos

**Supabase:** crear proyecto → desactivar "Confirm email" → Add user (admin) → pegar `schema.sql` → editar y pegar `admin.sql` → copiar URL y clave pública.
**Vercel:** importar el repositorio → importar las dos variables → Deploy → entrar y crear usuarios desde "Usuarios".

## Cómo funcionan las reglas (resumen)

- El técnico solo ve sus asignaciones activas (la base de datos lo impone, no solo la pantalla). Si lo retiran de un trabajo pierde el acceso y la asignación queda en el historial.
- Un técnico puede registrar clientes y camiones, pero no puede crear órdenes ni ver órdenes completas.
- El estado de cada trabajo se calcula solo a partir de las asignaciones. Una orden no puede pasar a *Finalizada* ni *Entregada* mientras haya trabajos sin finalizar.
- Solo el administrador registra y ve pagos. Los saldos se calculan sobre cotizaciones **aprobadas** menos los pagos.
- Las cotizaciones aprobadas o rechazadas no permiten editar sus líneas (vuelve a "borrador" para corregir).

## Límites conocidos

- El administrador no puede restablecer la contraseña de otro usuario desde el sistema (requeriría la clave `service_role`, que no se usa). Para eso: Supabase → Authentication → Users.
- Los pagos registrados no se editan ni se eliminan desde el sistema (protege el historial).
- La búsqueda de órdenes, clientes y camiones se hace sobre los últimos 1.000–2.000 registros cargados.

## Instalar la aplicación (celular, tablet o computadora)

La aplicación es instalable (PWA). Abre la URL de Vercel (siempre con https):

- **Android (Chrome):** aparece el botón **Instalar aplicación** en el menú lateral y en la pantalla de ingreso; o menú ⋮ → *Instalar aplicación*.
- **iPhone / iPad (Safari):** Compartir → *Agregar a pantalla de inicio*. (Apple no permite el botón automático; el botón de la app muestra estos pasos.)
- **Computadora (Chrome o Edge):** botón **Instalar aplicación**, o el ícono de instalar en la barra de direcciones.

Al instalarla se abre en su propia ventana, con su ícono. Requiere internet para consultar y guardar datos (se guardan solo la pantalla y los archivos de la app, nunca los datos del taller). Si no hay conexión, aparece un aviso. Cuando publiques una versión nueva, aparecerá "Actualizar ahora".

## Actualizar una instalación que ya funciona (versión 3)

1. Reemplaza los archivos del proyecto y súbelos con Git (ver `GIT_COMANDOS.md`).
2. En Supabase → **SQL Editor** → pega de nuevo **todo** `sql/schema.sql` y pulsa **Run**. Es seguro repetirlo: no borra clientes, camiones, órdenes ni pagos. Agrega las columnas y reglas nuevas.
3. Espera a que Vercel termine el despliegue. No hace falta tocar `admin.sql` ni las variables.

## Cambios de esta versión

- **Clientes:** solo nombre, teléfono y observaciones. **Camiones:** sin kilometraje; marca a elegir entre Volvo, Volvo VN, Renault u Otros. Ambos se pueden editar después de registrados (los técnicos pueden editar lo que ellos mismos registraron).
- **Precio del trabajo** separado del precio de los repuestos. El resumen de costos de cada orden suma trabajos + repuestos.
- **Repuestos:** quien ejecuta el trabajo solo anota descripción y cantidad (sin precios, que tampoco ve). El botón **Añadir cantidad** suma unidades a un repuesto ya anotado (5 + 3 = 8).
- **Usuarios:** se crean con nombre, **ID de usuario** y contraseña. En el ingreso se escribe el ID (o el correo, para quien ya tenía uno).
- **Asignaciones:** cualquier usuario activo (incluido el administrador) puede asignarse a un trabajo y lo ve en **Mis trabajos**.

## Importante sobre el ID de usuario

Supabase obliga a que toda cuenta tenga un correo. Por detrás el sistema usa `ID@gmail.com` (valor `LOGIN_DOMAIN` en `src/lib/constants.ts`); nunca se muestra ni se envía ningún correo. Mantén **"Confirm email" desactivado**. Si Supabase rechazara el dominio al crear un usuario, cambia solo esa línea por otro dominio real y vuelve a desplegar.

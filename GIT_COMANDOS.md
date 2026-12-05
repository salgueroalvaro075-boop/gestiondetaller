# Comandos Git para subir esta actualización

## Si ya tienes el proyecto en GitHub (lo normal)
1. Descomprime `taller-camiones.zip` y copia su contenido DENTRO de la carpeta de tu proyecto, aceptando reemplazar archivos. No borres la carpeta `.git` ni tu archivo `.env`.
2. En una terminal, dentro de la carpeta del proyecto:

```bash
git status
git add -A
git commit -m "Agrega PWA: aplicación instalable en celular, tablet y computadora"
git push origin main
```
(Si tu rama se llama `master`, usa `git push origin master`. Revisa con `git branch`.)

Vercel desplegará solo al detectar el push. Verifica que `git status` NO liste `.env`.

## Si todavía no lo habías subido a GitHub
Crea un repositorio vacío en GitHub y copia su URL.

```bash
cd ruta/de/taller-camiones
git init
git add -A
git commit -m "Taller de camiones: versión inicial con PWA"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
git push -u origin main
```

## Archivos nuevos o cambiados en esta actualización
Nuevos: `public/manifest.webmanifest`, `public/sw.js`, `public/icons/*` (5 PNG), `src/hooks/usePWA.tsx`, `src/components/PwaUI.tsx`
Modificados: `index.html`, `vercel.json`, `src/main.tsx`, `src/components/Layout.tsx`, `src/pages/Login.tsx`, `src/index.css`, `INSTRUCCIONES.md`

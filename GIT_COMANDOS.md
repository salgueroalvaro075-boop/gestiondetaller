# Comandos Git para subir esta actualización

Esta actualización NO cambia la base de datos: no hace falta volver a ejecutar ningún SQL.

## Si ya tienes el proyecto en GitHub (lo normal)
1. Descomprime `taller-camiones.zip` y copia su contenido DENTRO de la carpeta de tu proyecto, aceptando reemplazar archivos. No borres la carpeta `.git` ni tu archivo `.env`.
2. En una terminal, dentro de la carpeta del proyecto:

```bash
git status
git add -A
git commit -m "Nuevo trabajo: varios trabajos a la vez con técnico asignado; repuestos con descripción, cantidad e importe"
git push origin main
```
(Si tu rama se llama `master`, usa `git push origin master`. Revisa con `git branch`.)

Vercel desplegará solo. Verifica que `git status` NO liste `.env`.

## Si todavía no lo habías subido a GitHub
```bash
cd ruta/de/taller-camiones
git init
git add -A
git commit -m "Taller de camiones: versión inicial"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
git push -u origin main
```

## Archivos cambiados en esta actualización
`src/pages/OrderDetail.tsx`, `src/components/PartsPanel.tsx`, `src/services/orders.ts`, `src/index.css`, `CHECKLIST.md`, `GIT_COMANDOS.md`

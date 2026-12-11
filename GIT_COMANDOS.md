# Comandos Git para subir esta actualización

Esta actualización NO cambia la base de datos: no hace falta volver a ejecutar ningún SQL.

## Si ya tienes el proyecto en GitHub y la carpeta ya es un repositorio
1. Descomprime `taller-camiones.zip` y copia su contenido DENTRO de la carpeta de tu proyecto, aceptando reemplazar archivos. No borres la carpeta `.git` ni tu archivo `.env`.
2. En una terminal, dentro de la carpeta del proyecto:

```bash
git status
git add -A
git commit -m "Repuestos: se mantiene precio unitario; informe PDF sin columna Trabajo en repuestos"
git push origin main
```
(Si tu rama se llama `master`, usa `git push origin master`. Revisa con `git branch`.)

Verifica que `git status` NO liste `.env`. Vercel desplegará solo.

## Si te sale "fatal: not a git repository"
La carpeta no es un repositorio. Clona tu repositorio de GitHub, copia ahí el contenido del ZIP y haz el commit:

```bash
git clone https://github.com/TU_USUARIO/TU_REPOSITORIO.git
# copia el contenido del ZIP dentro de la carpeta TU_REPOSITORIO (reemplazando archivos)
cd TU_REPOSITORIO
git add -A
git commit -m "Repuestos: se mantiene precio unitario; informe PDF sin columna Trabajo en repuestos"
git push origin main
```

## Si nunca lo subiste a GitHub
Crea un repositorio vacío en GitHub (sin README) y, dentro de la carpeta del proyecto:

```bash
git init
git add -A
git commit -m "Taller de camiones"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
git push -u origin main
```
Si Git pide contraseña, usa un token de acceso personal de GitHub.

## Archivos cambiados en esta actualización
`src/components/PartsPanel.tsx`, `src/lib/pdf.ts`, `src/pages/OrderDetail.tsx`, `GIT_COMANDOS.md`

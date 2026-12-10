# Comandos Git para subir esta actualización

## Si ya tienes el proyecto en GitHub (lo normal)
1. Descomprime `taller-camiones.zip` y copia su contenido DENTRO de la carpeta de tu proyecto, aceptando reemplazar archivos. No borres la carpeta `.git` ni tu archivo `.env`.
2. En una terminal, dentro de la carpeta del proyecto:

```bash
git status
git add -A
git commit -m "Mejoras: edición de clientes y camiones, marcas, precio del trabajo, repuestos sin precio para técnicos, usuarios por ID"
git push origin main
```
(Si tu rama se llama `master`, usa `git push origin master`. Revisa con `git branch`.)

Vercel desplegará solo. Verifica que `git status` NO liste `.env`.

3. **Después del despliegue**, en Supabase → SQL Editor, pega de nuevo todo `sql/schema.sql` y pulsa Run (no borra datos).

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
SQL: `sql/schema.sql`
Servicios y utilidades: `src/services/{clients,trucks,orders,users}.ts`, `src/lib/{constants,errors,pdf,permissions}.ts`, `src/lib/loginId.ts` (nuevo), `src/hooks/useAuth.tsx`, `src/types/index.ts`
Pantallas y componentes: `src/components/PartsPanel.tsx`, `src/pages/{Clients,Trucks,Orders,OrderDetail,MyJobs,History,Users,Profile,Login}.tsx`, `src/App.tsx`
Documentación: `INSTRUCCIONES.md`, `CHECKLIST.md`, `GIT_COMANDOS.md`

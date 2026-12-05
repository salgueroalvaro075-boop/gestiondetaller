# Checklist de verificación (hacer en la URL de Vercel, con una cuenta de cada rol)

Este código se escribió sin poder compilarlo ni ejecutarlo. Nada de esto está verificado todavía.

- [ ] Compila en Vercel sin errores y carga la pantalla de ingreso.
- [ ] Refrescar en /ordenes, /clientes y /cotizaciones no da error 404.
- [ ] Login y logout del administrador. Contraseña incorrecta muestra mensaje claro.
- [ ] Administrador crea usuarios jefe de taller, recepcionista y 2 técnicos (sesión del admin se mantiene).
- [ ] Menú distinto según cada rol.
- [ ] Recepcionista: crea cliente, camión y orden; NO ve asignaciones, pagos ni usuarios; no puede cambiar estado.
- [ ] Técnico: registra cliente y camión; /ordenes lo redirige al inicio; no puede crear orden.
- [ ] Jefe: crea trabajos en una orden, asigna 2 técnicos, reasigna, retira, devuelve para corrección.
- [ ] Técnico A solo ve sus trabajos; técnico B no ve los de A. Técnico retirado pierde el acceso.
- [ ] Técnico cambia estado, registra resultado y repuestos; el estado del trabajo y de la orden se actualiza.
- [ ] No se puede marcar la orden Finalizada con trabajos sin finalizar.
- [ ] PDF del informe: ver, imprimir y descargar; muestra trabajos, repuestos y técnicos.
- [ ] Cotización: líneas, subtotales, total y cambio de estado; aprobada bloquea líneas.
- [ ] Pagos: solo admin; saldo = aprobado − pagado.
- [ ] Documentos: subir/abrir/eliminar; técnico solo ve los de sus trabajos; bucket privado.
- [ ] Dashboard, historiales y reportes muestran datos según el rol.

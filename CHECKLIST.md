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

## Pruebas de la versión 3
- [ ] Tras volver a ejecutar `schema.sql` no hay errores y los datos anteriores siguen ahí.
- [ ] Cliente: solo pide nombre, teléfono y observaciones; se puede editar después.
- [ ] Camión: marca con lista (Volvo, Volvo VN, Renault, Otros), sin kilometraje; se puede editar. Cambiar el cliente de un camión con órdenes muestra un error claro.
- [ ] Un técnico edita un cliente/camión que él registró, pero no los de otros.
- [ ] Trabajo con precio; el resumen de costos de la orden suma trabajos + repuestos; el PDF muestra el precio del trabajo y el total general.
- [ ] Técnico anota repuesto con cantidad (sin precio) y no ve precios en ninguna pantalla; con "Añadir cantidad" 5 + 3 = 8.
- [ ] Administrador/jefe ponen precio a los repuestos desde la orden.
- [ ] Crear usuario con nombre + ID + contraseña; ingresa con ese ID. ID repetido da error claro.
- [ ] Asignar un trabajo al administrador y a un recepcionista; lo ven en "Mis trabajos" y pueden actualizarlo.

## Pruebas de la versión 4
- [ ] "Nuevo trabajo" muestra descripción, prioridad, precio y "Asignar técnico" (sin especialidad ni fecha estimada).
- [ ] El botón "+" agrega otro bloque de trabajo; "Quitar este trabajo" lo elimina; Guardar crea todos.
- [ ] Los técnicos elegidos al crear aparecen asignados en cada trabajo y lo ven en "Mis trabajos".
- [ ] Si un trabajo falla al guardar, los ya guardados no se repiten y el que falló queda en pantalla.
- [ ] Tabla de repuestos de la orden: solo Descripción, Cantidad e Importe (más los botones).

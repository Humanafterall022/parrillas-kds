# Parrillas Kandy - Comandas

Sistema PWA ligero para restaurante con Node.js, Express, SQLite, Prisma, JWT, Socket.IO y frontend vanilla.

## Ejecutar

```bash
cd backend
npm install
npm run prisma:generate
npm run db:init
npm run seed
npm run dev
```

Abrir `http://localhost:3000`.

Usuario inicial:

- Usuario: `admin`
- Clave: `admin123`

## Modulos

- Mesero: mesas, carta, carrito, motivos de adicion y auditoria.
- Cocina: KDS pantalla completa con semaforo.
- Caja: facturas activas, cobro por Efectivo/Yape y cierre diario imprimible.
- Administrador: usuarios con roles dinamicos, auditoria y dashboard SVG nativo.

## Eventos Socket.IO

- `NUEVA_COMANDA`
- `PRODUCTO_AGREGADO`
- `PRODUCTO_ELIMINADO`
- `CAMBIO_ESTADO`
- `COBRO_REALIZADO`
- `CIERRE_DIARIO`

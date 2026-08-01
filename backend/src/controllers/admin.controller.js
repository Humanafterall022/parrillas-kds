import * as adminService from "../services/admin.service.js";

function mapUsuario(usuario) {
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    username: usuario.username,
    activo: usuario.activo,
    roles: usuario.roles?.map((item) => item.rol.nombre) || []
  };
}

export async function usuarios(_req, res, next) {
  try { res.json((await adminService.listUsuarios()).map(mapUsuario)); } catch (error) { next(error); }
}

export async function saveUsuario(req, res, next) {
  try { res.status(201).json(await adminService.saveUsuario(req.body)); } catch (error) { next(error); }
}

export async function auditoria(_req, res, next) {
  try { res.json(await adminService.auditoria()); } catch (error) { next(error); }
}

export async function ventasMensuales(_req, res, next) {
  try { res.json(await adminService.ventasMensuales()); } catch (error) { next(error); }
}

export async function productosPopulares(_req, res, next) {
  try { res.json(await adminService.productosMasPopulares()); } catch (error) { next(error); }
}

export async function removeUsuario(req, res, next) {
  try { res.json(await adminService.deleteUsuario(Number(req.params.id))); } catch (error) { next(error); }
}


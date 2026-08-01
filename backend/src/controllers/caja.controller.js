import * as cashierService from "../services/cashier.service.js";

export async function facturas(_req, res, next) {
  try { res.json(await cashierService.facturasActivas()); } catch (error) { next(error); }
}

export async function cobrar(req, res, next) {
  try { res.status(201).json(await cashierService.cobrar(req.body)); } catch (error) { next(error); }
}

export async function cierre(_req, res, next) {
  try { res.status(201).json(await cashierService.cierreDiario()); } catch (error) { next(error); }
}

export async function cierres(_req, res, next) {
  try { res.json(await cashierService.cierresDiarios()); } catch (error) { next(error); }
}

export async function movimientos(_req, res, next) {
  try { res.json(await cashierService.movimientosCaja()); } catch (error) { next(error); }
}

export async function crearMovimiento(req, res, next) {
  try { res.status(201).json(await cashierService.crearMovimientoCaja({ ...req.body, usuarioId: req.user.id })); } catch (error) { next(error); }
}

export async function ventas(_req, res, next) {
  try { res.json(await cashierService.ventasRealizadas()); } catch (error) { next(error); }
}

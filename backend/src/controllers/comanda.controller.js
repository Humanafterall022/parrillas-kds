import * as orderService from "../services/order.service.js";

export async function active(_req, res, next) {
  try { res.json(await orderService.getComandasActivas()); } catch (error) { next(error); }
}

export async function upsert(req, res, next) {
  try {
    res.status(201).json(await orderService.upsertComanda({ ...req.body, usuarioId: req.user.id }));
  } catch (error) {
    next(error);
  }
}

export async function updateDetalle(req, res, next) {
  try {
    res.json(await orderService.updateDetalle({
      detalleId: Number(req.params.id),
      cantidad: Number(req.body.cantidad),
      motivo: req.body.motivo,
      usuarioId: req.user.id
    }));
  } catch (error) {
    next(error);
  }
}

export async function removeDetalle(req, res, next) {
  try {
    res.json(await orderService.removeDetalle({
      detalleId: Number(req.params.id),
      motivo: req.body.motivo,
      usuarioId: req.user.id
    }));
  } catch (error) {
    next(error);
  }
}

export async function estado(req, res, next) {
  try {
    res.json(await orderService.changeEstado({ comandaId: Number(req.params.id), estado: req.body.estado }));
  } catch (error) {
    next(error);
  }
}

import * as orderService from "../services/order.service.js";

export async function list(req, res, next) {
  try { res.json(await orderService.getMesas()); } catch (error) { next(error); }
}

export async function create(req, res, next) {
  try { res.status(201).json(await orderService.createMesa()); } catch (error) { next(error); }
}

export async function remove(req, res, next) {
  try { res.json(await orderService.deleteMesa(Number(req.params.id))); } catch (error) { next(error); }
}

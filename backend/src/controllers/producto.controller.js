import * as orderService from "../services/order.service.js";

export async function list(_req, res, next) {
  try { res.json(await orderService.listProductos()); } catch (error) { next(error); }
}

export async function create(req, res, next) {
  try { res.status(201).json(await orderService.createProducto(req.body)); } catch (error) { next(error); }
}

export async function update(req, res, next) {
  try { res.json(await orderService.updateProducto(Number(req.params.id), req.body)); } catch (error) { next(error); }
}

export async function remove(req, res, next) {
  try { res.json(await orderService.deleteProducto(Number(req.params.id))); } catch (error) { next(error); }
}

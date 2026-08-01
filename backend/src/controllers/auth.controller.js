import * as authService from "../services/auth.service.js";

export async function login(req, res, next) {
  try {
    res.json(await authService.login(req.body.username, req.body.password));
  } catch (error) {
    next(error);
  }
}

export function logout(_req, res) {
  res.json({ ok: true });
}

export async function me(req, res, next) {
  try {
    res.json(await authService.me(req.user.id));
  } catch (error) {
    next(error);
  }
}

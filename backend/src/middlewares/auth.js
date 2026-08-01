import jwt from "jsonwebtoken";

export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return next(Object.assign(new Error("No autenticado"), { status: 401 }));

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET || "dev-secret");
    return next();
  } catch {
    return next(Object.assign(new Error("Sesion invalida"), { status: 401 }));
  }
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    const userRoles = req.user?.roles || [];
    const allowed = roles.some((rol) => userRoles.includes(rol));
    if (!allowed) return next(Object.assign(new Error("Acceso denegado"), { status: 403 }));
    return next();
  };
}

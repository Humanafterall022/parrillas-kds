import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { prisma } from "../prisma/client.js";

function publicUser(usuario) {
  return {
    id: usuario.id,
    nombre: usuario.nombre,
    username: usuario.username,
    activo: usuario.activo,
    roles: usuario.roles.map((item) => item.rol.nombre)
  };
}

export async function login(username, password) {
  const usuario = await prisma.usuario.findUnique({
    where: { username },
    include: { roles: { include: { rol: true } } }
  });
  if (!usuario || !usuario.activo) throw Object.assign(new Error("Credenciales invalidas"), { status: 401 });

  const ok = await bcrypt.compare(password, usuario.passwordHash);
  if (!ok) throw Object.assign(new Error("Credenciales invalidas"), { status: 401 });

  const user = publicUser(usuario);
  const token = jwt.sign(user, process.env.JWT_SECRET || "dev-secret", {
    expiresIn: process.env.JWT_EXPIRES_IN || "8h"
  });
  return { token, user };
}

export async function me(userId) {
  const usuario = await prisma.usuario.findUnique({
    where: { id: userId },
    include: { roles: { include: { rol: true } } }
  });
  if (!usuario || !usuario.activo) throw Object.assign(new Error("Usuario no disponible"), { status: 401 });
  return publicUser(usuario);
}

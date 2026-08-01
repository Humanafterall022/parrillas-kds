import { post, get } from "./api.js";
import { setSession, clearSession } from "./store.js";

export async function login(username, password) {
  const session = await post("/api/auth/login", { username, password });
  setSession(session);
  return session.user;
}

export async function refreshMe() {
  return get("/api/auth/me");
}

export function logout() {
  clearSession();
}

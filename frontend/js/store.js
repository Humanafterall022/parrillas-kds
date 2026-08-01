export const store = {
  user: JSON.parse(localStorage.getItem("kandy_user") || "null"),
  token: localStorage.getItem("kandy_token"),
  mesas: [],
  productos: [],
  comandas: [],
  selectedMesa: null,
  selectedComandaId: null,
  adminTab: "usuarios",
  cart: [],
  usuarios: [],
  editingUser: null,
  editingProduct: null,
  cajaTab: "facturas",
  transacciones: [],
  selectedTransactionId: null,
  populares: [],
  adminMovimientos: [],
  adminVentas: [],
  adminFiltros: {
    fechaInicio: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    horaInicio: "00:00",
    fechaFin: new Date().toISOString().slice(0, 10),
    horaFin: "23:59"
  },
  adminDashboard: {
    chartMinimized: false,
    popularesMinimized: false
  }
};

export function setSession({ token, user }) {
  store.token = token;
  store.user = user;
  localStorage.setItem("kandy_token", token);
  localStorage.setItem("kandy_user", JSON.stringify(user));
}

export function clearSession() {
  store.token = null;
  store.user = null;
  localStorage.removeItem("kandy_token");
  localStorage.removeItem("kandy_user");
}

export const money = (value) => `S/ ${Number(value || 0).toFixed(2)}`;
export const hasRole = (role) => store.user?.roles?.includes(role);

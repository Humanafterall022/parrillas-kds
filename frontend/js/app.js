import { get, post, put, patch, del } from "./api.js";
import { login, logout } from "./auth.js";
import { connectSocket } from "./socket.js";
import { store, money, hasRole } from "./store.js";

const app = document.querySelector("#app");
let view = "mesero";

export function toast(message) {
  const box = document.querySelector("#toast");
  box.textContent = message;
  box.classList.add("show");
  setTimeout(() => box.classList.remove("show"), 1800);
}

export function promptModal(title, placeholder = "") {
  return new Promise((resolve) => {
    const modal = document.createElement("div");
    modal.className = "modal-overlay";
    modal.innerHTML = `
      <div class="modal-box" style="width: min(420px, 100%); display: grid; gap: 0.85rem; padding: 1.25rem;">
        <h3 style="margin: 0; color: var(--kandy-accent); font-size: 1.15rem; font-weight: 700;">${title}</h3>
        <input id="promptInput" placeholder="${placeholder}" style="margin: 0.25rem 0;" autocomplete="off">
        <div style="display: flex; gap: 0.55rem; justify-content: flex-end; margin-top: 0.4rem;">
          <button id="promptCancel" style="min-height: 38px; padding: 0.4rem 1rem;">Cancelar</button>
          <button id="promptConfirm" class="primary" style="min-height: 38px; padding: 0.4rem 1rem;">Confirmar</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const input = modal.querySelector("#promptInput");
    input.focus();

    const confirm = () => {
      const val = input.value.trim();
      if (!val) {
        toast("El motivo es obligatorio");
        input.focus();
        return;
      }
      modal.remove();
      resolve(val);
    };

    const cancel = () => {
      modal.remove();
      resolve(null);
    };

    modal.querySelector("#promptConfirm").addEventListener("click", confirm);
    modal.querySelector("#promptCancel").addEventListener("click", cancel);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") confirm();
      if (e.key === "Escape") cancel();
    });
  });
}

async function safe(action) {
  try {
    await action();
  } catch (error) {
    toast(error.message);
  }
}

export async function loadData() {
  if (!store.token) return;
  const tasks = [get("/api/productos"), get("/api/comandas/activas")];
  if (hasRole("MESERO") || hasRole("ADMIN") || hasRole("CAJA")) tasks.push(get("/api/mesas"));
  const [productos, comandas, mesas = store.mesas] = await Promise.all(tasks);
  store.productos = productos;
  store.comandas = comandas;
  store.mesas = mesas;
}

function shell(content) {
  const roles = store.user?.roles?.join(" | ") || "";
  return `
    <section class="topbar">
      <div class="brand"><i class="bi bi-fire"></i><span>Parrillas Kandy</span></div>
      <nav class="tabs">
        ${hasRole("MESERO") || hasRole("ADMIN") ? `<button data-view="mesero" class="${view === "mesero" ? "active" : ""}"><i class="bi bi-grid-3x3-gap"></i> Mesero</button>` : ""}
        ${hasRole("COCINA") || hasRole("ADMIN") ? `<button data-view="cocina" class="${view === "cocina" ? "active" : ""}"><i class="bi bi-display"></i> Cocina</button>` : ""}
        ${hasRole("CAJA") || hasRole("ADMIN") ? `<button data-view="caja" class="${view === "caja" ? "active" : ""}"><i class="bi bi-cash-coin"></i> Caja</button>` : ""}
        ${hasRole("ADMIN") ? `<button data-view="admin" class="${view === "admin" ? "active" : ""}"><i class="bi bi-shield-lock"></i> Admin</button>` : ""}
      </nav>
      <div class="session"><span>${store.user?.nombre} · ${roles}</span><button id="logout" title="Salir"><i class="bi bi-box-arrow-right"></i></button></div>
    </section>
    ${content}
  `;
}

function loginView() {
  return `
    <section class="login-screen">
      <form id="loginForm" class="login-card">
        <div class="brand big"><i class="bi bi-fire"></i><span>Parrillas Kandy</span></div>
        <label>Usuario<input name="username" value="admin" autocomplete="username"></label>
        <label>Clave<input name="password" type="password" value="admin123" autocomplete="current-password"></label>
        <button class="primary" type="submit"><i class="bi bi-door-open"></i> Ingresar</button>
      </form>
    </section>
  `;
}

function mesaOpen(mesa) {
  return mesa.comandas?.[0] || store.comandas.find((comanda) => comanda.mesaId === mesa.id);
}

function meseroView() {
  if (store.selectedMesa) return shell(orderView());
  return shell(`
    <section class="waiter-layout">
      <div class="table-section">
        <div class="section-head">
          <h1>Mesas</h1>
          <div class="actions">
            <button id="addMesa" title="Agregar mesa"><i class="bi bi-plus-lg"></i></button>
            <button id="deleteLastMesa" title="Eliminar ultima mesa"><i class="bi bi-trash3"></i></button>
          </div>
        </div>
        <div class="table-grid">
          ${store.mesas.map((mesa) => `
            <button class="mesa ${mesa.estado.toLowerCase()}" data-mesa="${mesa.id}">
              <strong>${mesa.numero}</strong>
              <span>${mesa.estado}</span>
            </button>
          `).join("")}
        </div>
      </div>
      <aside class="side-panel">
        <h2>Bienvenido</h2>
        <p>Seleccione una mesa para tomar o ampliar un pedido. Las comandas abiertas pedirán motivo de adición antes de enviar nuevos productos.</p>
        <div class="metric"><span>Activas</span><strong>${store.comandas.length}</strong></div>
      </aside>
    </section>
  `);
}

function orderView() {
  const mesa = store.selectedMesa;
  const open = mesaOpen(mesa);
  const categories = [...new Set(store.productos.map((p) => p.categoria))];
  const total = store.cart.reduce((sum, item) => sum + Number(item.precio) * item.cantidad, 0);
  return `
    <section class="order-layout">
      <div class="menu-pane">
        <div class="section-head">
          <h1>Mesa ${mesa.numero}</h1>
          <button id="backMesas" title="Volver"><i class="bi bi-arrow-left"></i></button>
        </div>
        <input id="searchProduct" class="search" placeholder="Buscar producto">
        <div class="chips">${categories.map((cat) => `<button class="cat">${cat}</button>`).join("")}</div>
        <div class="products">
          ${store.productos.map((p) => `
            <button class="product" data-product="${p.id}">
              <span>${p.nombre}</span><strong>${money(p.precio)}</strong><small>${p.categoria}</small>
            </button>
          `).join("")}
        </div>
      </div>
      <aside class="cart-pane" style="display: grid; grid-template-rows: auto; gap: 0.8rem; overflow-y: auto;">
        ${open ? `
          <h2 style="font-size:1.1rem; color:var(--kandy-accent); border-bottom: 1px solid rgb(232 220 196 / 15%); padding-bottom: 0.45rem; margin-bottom: 0.2rem;"><i class="bi bi-journal-check"></i> Pedido Abierto</h2>
          <div class="active-comanda-list" style="max-height: 25vh; overflow-y: auto; margin-bottom: 0.5rem; padding-right: 0.25rem;">
            ${open.detalles.map(d => `
              <div class="active-order-row">
                <div class="active-order-main">
                  <span class="active-order-name">${d.producto.nombre}</span>
                  <div class="active-order-ctrls">
                    <button class="active-qty" data-detalle-id="${d.id}" data-current="${d.cantidad}" data-delta="-1">-</button>
                    <span class="active-order-qty-label">${d.cantidad}</span>
                    <button class="active-qty" data-detalle-id="${d.id}" data-current="${d.cantidad}" data-delta="1">+</button>
                    <button class="active-delete" data-detalle-id="${d.id}" title="Eliminar plato"><i class="bi bi-trash3"></i></button>
                  </div>
                </div>
                ${d.observacion ? `<div class="active-order-obs"><i class="bi bi-chat-left-text"></i> ${d.observacion}</div>` : ""}
              </div>
            `).join("") || '<p class="muted" style="margin:0; font-style:italic;">Sin platos en el pedido</p>'}
          </div>
        ` : ""}

        <h2 style="font-size:1.1rem; color:var(--kandy-accent); border-bottom: 1px solid rgb(232 220 196 / 15%); padding-bottom: 0.45rem; margin-bottom: 0.2rem;"><i class="bi bi-cart3"></i> Nuevos Platos</h2>
        ${open ? `<label style="font-size: 0.85rem; margin-bottom: 0.4rem;">Motivo de Adición<input id="motivoAdicion" placeholder="Obligatorio para agregar nuevos platos" style="padding:0.4rem 0.6rem; border-radius:8px;"></label>` : ""}
        <div class="cart-list" style="max-height: ${open ? '20vh' : '45vh'}; overflow-y: auto; padding-right: 0.25rem;">
          ${store.cart.length ? store.cart.map((item) => `
            <div class="cart-row" style="display: block; padding: 0.5rem 0; border-bottom: 1px solid rgb(232 220 196 / 8%);">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.4rem;">
                <span style="font-size:0.95rem;">${item.nombre}</span>
                <div style="display:flex; align-items:center;">
                  <button class="qty" data-id="${item.id}" data-delta="-1" style="min-width: 32px; min-height: 32px; padding: 0; display:flex; align-items:center; justify-content:center;">-</button>
                  <b style="margin: 0 0.5rem; font-size:1rem; min-width:16px; text-align:center;">${item.cantidad}</b>
                  <button class="qty" data-id="${item.id}" data-delta="1" style="min-width: 32px; min-height: 32px; padding: 0; display:flex; align-items:center; justify-content:center;">+</button>
                </div>
              </div>
              <input class="item-obs" data-id="${item.id}" placeholder="Nota: sin cebolla, bien cocido..." value="${item.observacion || ""}" style="font-size:0.85rem; padding:0.4rem 0.6rem; border-radius: 8px;">
            </div>
          `).join("") : `<p class="muted" style="margin:0; font-style:italic;">Toque productos para agregarlos.</p>`}
        </div>
        <div class="summary" style="margin: 0.5rem 0; padding: 0.8rem 1rem; font-size: 1.2rem;"><span>Total Nuevos</span><strong>${money(total)}</strong></div>
        <button id="sendOrder" class="primary" style="width:100%;"><i class="bi bi-send"></i> ${open ? 'Enviar Adicionales' : 'Enviar a cocina'}</button>
      </aside>
    </section>
  `;
}

function cocinaView() {
  const count = store.comandas.length;
  const density = count > 10 ? "super-compact" : count > 6 ? "compact" : "";
  return shell(`
    <section class="kds ${density}">
      ${store.comandas.map((comanda) => `
        <article class="kds-card ${comanda.estado.toLowerCase()}">
          <header><strong>Mesa ${comanda.mesa.numero}</strong><span>${comanda.estado}</span></header>
          <div class="kds-items">
            ${comanda.detalles.map((d) => `<p><b>${d.cantidad}x</b> ${d.producto.nombre} ${d.observacion ? `<small>${d.observacion}</small>` : ""}</p>`).join("")}
          </div>
          <footer>
            <button data-estado="PREPARANDO" data-comanda="${comanda.id}">Preparando</button>
            <button data-estado="LISTA" data-comanda="${comanda.id}">Lista</button>
          </footer>
        </article>
      `).join("") || `<div class="empty">Sin pedidos activos</div>`}
    </section>
  `);
}

function cajaView() {
  if (!store.selectedComandaId && store.comandas[0]) store.selectedComandaId = store.comandas[0].id;
  const selected = store.comandas.find((comanda) => comanda.id === store.selectedComandaId) || store.comandas[0];
  const selectedTotal = selected?.detalles.reduce((s, d) => s + Number(d.producto.precio) * d.cantidad, 0) || 0;
  const tabButton = (id, icon, label) => `<button data-caja-tab="${id}" class="${store.cajaTab === id ? "active" : ""}"><i class="bi ${icon}"></i> ${label}</button>`;
  
  const facturasPanel = `
    <div class="cashier" style="padding:0;">
      <div>
        <div class="invoice-list">
          ${store.comandas.map((c) => `<button class="invoice ${selected?.id === c.id ? "active" : ""}" data-cobrar="${c.id}"><strong>Mesa ${c.mesa.numero}</strong><span>${money(c.detalles.reduce((s, d) => s + Number(d.producto.precio) * d.cantidad, 0))}</span><small>${c.detalles.length} items · ${c.estado}</small></button>`).join("") || `<p class="muted">No hay facturas activas.</p>`}
        </div>
      </div>
      <aside class="drawer">
        <h2>${selected ? `Mesa ${selected.mesa.numero}` : "Cobro"}</h2>
        ${selected ? `
          <div class="invoice-detail">
            ${selected.detalles.map((d) => `
              <div class="detail-row">
                <div><b>${d.cantidad}x ${d.producto.nombre}</b>${d.observacion ? `<small>${d.observacion}</small>` : ""}</div>
                <span>${money(Number(d.producto.precio) * d.cantidad)}</span>
              </div>
            `).join("")}
          </div>
          <div class="summary"><span>Total a cobrar</span><strong>${money(selectedTotal)}</strong></div>
        ` : `<p class="muted">Seleccione una factura para ver el detalle del pedido.</p>`}
        <div class="pay-actions">
          <button data-pay="Efectivo" class="primary"><i class="bi bi-cash"></i> Efectivo</button>
          <button data-pay="Yape" class="primary"><i class="bi bi-phone"></i> Yape</button>
        </div>
        <button id="dailyClose"><i class="bi bi-printer"></i> Cierre diario</button>
        <pre id="ticketPreview" class="ticket"></pre>
      </aside>
    </div>
  `;
  
  const transaccionesPanel = `
    <div class="cashier" style="padding:0;">
      <div>
        <div id="transactionsList" class="invoice-list">
          ${store.transacciones.length ? store.transacciones.map((t) => {
            if (t._type === "VENTA") {
              return `
                <div class="list-row transaction-row" data-transaction-id="${t.id}" style="padding: 0.8rem 1rem; cursor: pointer; display: block;">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.4rem;">
                    <div>
                      <b>Mesa ${t.mesa?.numero || "?"}</b> · <span style="font-size:0.9rem; opacity:0.85;">${t.metodoPago}</span>
                    </div>
                    <strong style="color: var(--kandy-secondary); font-size: 1.15rem;">${money(t.total)}</strong>
                  </div>
                  <div style="display: flex; justify-content: space-between; align-items: center; font-size: 0.8rem; opacity: 0.7;">
                    <span>${new Date(t.fecha).toLocaleString()}</span>
                    <span><i class="bi bi-chevron-${store.selectedTransactionId === t.id ? 'up' : 'down'}"></i></span>
                  </div>
                  ${store.selectedTransactionId === t.id ? `
                    <div class="transaction-details" style="margin-top: 0.8rem; padding-top: 0.8rem; border-top: 1px solid rgb(232 220 196 / 15%); font-size: 0.9rem;">
                      <h4 style="margin: 0 0 0.45rem 0; color: var(--kandy-accent);">Productos consumidos:</h4>
                      ${t.comandas?.flatMap(c => c.detalles || []).map(d => `
                        <div style="display: flex; justify-content: space-between; margin-bottom: 0.35rem; opacity: 0.9;">
                          <span>${d.cantidad}x ${d.producto?.nombre} ${d.observacion ? `<small style="display:block; opacity:0.75; font-style:italic;">(${d.observacion})</small>` : ""}</span>
                          <span>${money(Number(d.producto?.precio || 0) * d.cantidad)}</span>
                        </div>
                      `).join("") || '<p class="muted" style="margin:0;">Sin detalles disponibles</p>'}
                    </div>
                  ` : ""}
                </div>
              `;
            } else {
              const isEntrada = t.tipo === "ENTRADA";
              const color = isEntrada ? "var(--success)" : "var(--danger)";
              const icon = isEntrada ? "bi-arrow-down-left-circle-fill" : "bi-arrow-up-right-circle-fill";
              return `
                <div class="list-row" style="padding: 0.8rem 1rem; display: block;">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.4rem;">
                    <div>
                      <b style="color: ${color};"><i class="bi ${icon}"></i> ${isEntrada ? "Ingreso" : "Egreso"}</b> · <span style="font-size:0.9rem; opacity:0.85;">${t.concepto}</span>
                    </div>
                    <strong style="color: ${color}; font-size: 1.15rem;">
                      ${isEntrada ? "+" : "-"}${money(t.monto)}
                    </strong>
                  </div>
                  <small style="opacity: 0.7;">${new Date(t.fecha).toLocaleString()}</small>
                </div>
              `;
            }
          }).join("") : `<p class="muted">No hay transacciones registradas.</p>`}
        </div>
      </div>
      <aside class="drawer">
        <h2>Registrar Movimiento</h2>
        <form id="movementForm" class="user-form">
          <label>Tipo
            <select name="tipo" style="width:100%; height:44px; padding:0.5rem; border-radius:12px; background:rgb(45 27 24 / 72%); color:var(--kandy-text); border:1px solid rgb(232 220 196 / 24%); font-size:1rem;" required>
              <option value="ENTRADA">Entrada (Ingreso)</option>
              <option value="SALIDA">Salida (Egreso / Emergencia)</option>
            </select>
          </label>
          <label>Monto
            <input name="monto" type="number" min="0.1" step="0.1" placeholder="0.00" required>
          </label>
          <label>Descripción / Concepto
            <textarea name="concepto" rows="3" placeholder="Ej: Pago a proveedor, caja chica, etc." required></textarea>
          </label>
          <button class="primary" style="width:100%; margin-top:0.5rem;"><i class="bi bi-plus-circle"></i> Registrar</button>
        </form>
      </aside>
    </div>
  `;
  
  const panels = { facturas: facturasPanel, transacciones: transaccionesPanel };
  
  return shell(`
    <section class="admin admin-single" style="grid-template-rows: auto 1fr;">
      <div class="admin-tabs" style="margin-bottom: 1rem;">
        ${tabButton("facturas", "bi-cash-coin", "Facturas Activas")}
        ${tabButton("transacciones", "bi-receipt-cutoff", "Historial de Transacciones")}
      </div>
      <div style="min-height: 0; overflow: auto; width: 100%;">
        ${panels[store.cajaTab] || panels.facturas}
      </div>
    </section>
  `);
}

function chartSvg(data) {
  if (!data || data.length === 0) {
    return `<div class="empty" style="padding:2rem;">Sin datos de ventas mensuales disponibles</div>`;
  }
  const max = Math.max(10, ...data.map((d) => d.total));
  
  const tickCount = 4;
  let gridLines = "";
  for (let i = 0; i <= tickCount; i++) {
    const val = Math.round((max / tickCount) * i);
    const y = 190 - (160 / tickCount) * i;
    gridLines += `
      <line x1="55" y1="${y}" x2="730" y2="${y}" stroke="rgb(232 220 196 / 10%)" stroke-dasharray="4,4"></line>
      <text x="45" y="${y + 4}" fill="var(--kandy-accent)" font-size="10" text-anchor="end">${val}</text>
    `;
  }

  const bars = data.map((d, index) => {
    const h = Math.round((d.total / max) * 160);
    const x = 75 + index * 75;
    const barY = 190 - h;
    return `
      <rect x="${x}" y="${barY}" width="38" height="${h}" rx="6" fill="var(--kandy-primary)" opacity="0.85"></rect>
      <text x="${x + 19}" y="210" fill="var(--kandy-text)" font-size="11" text-anchor="middle">${d.mes}</text>
      <text x="${x + 19}" y="${barY - 8}" fill="var(--kandy-secondary)" font-size="11" font-weight="bold" text-anchor="middle">${Math.round(d.total)}</text>
    `;
  }).join("");

  return `
    <svg class="chart" viewBox="0 0 760 240" style="width:100%; height:240px;" role="img">
      ${gridLines}
      <line x1="55" y1="30" x2="55" y2="190" stroke="var(--kandy-accent)" stroke-width="1.5"></line>
      <line x1="55" y1="190" x2="730" y2="190" stroke="var(--kandy-accent)" stroke-width="1.5"></line>
      ${bars}
      <text x="25" y="20" fill="var(--kandy-accent)" font-size="10" font-weight="bold" text-anchor="start">S/</text>
      <text x="735" y="200" fill="var(--kandy-accent)" font-size="10" font-weight="bold" text-anchor="start">Mes</text>
    </svg>
  `;
}

function adminView() {
  const categorias = [...new Set(store.productos.map((p) => p.categoria))].sort();
  const tabButton = (id, icon, label) => `<button data-admin-tab="${id}" class="${store.adminTab === id ? "active" : ""}"><i class="bi ${icon}"></i> ${label}</button>`;
  
  const editingUser = store.editingUser;
  const usuariosPanel = `
    <div class="admin-card">
      <h1>${editingUser ? "Editar Usuario" : "Usuarios"}</h1>
      <form id="userForm" class="user-form">
        <input name="nombre" placeholder="Nombre" value="${editingUser ? editingUser.nombre : ""}" required>
        <input name="username" placeholder="Usuario" value="${editingUser ? editingUser.username : ""}" required>
        <input name="password" type="password" placeholder="${editingUser ? "Nueva clave (dejar vacío)" : "Clave inicial"}">
        <div class="role-checks">
          ${["MESERO", "COCINA", "CAJA", "ADMIN"].map((r) => {
            const checked = editingUser?.roles?.includes(r) ? "checked" : "";
            return `<label><input type="checkbox" name="roles" value="${r}" ${checked}> ${r}</label>`;
          }).join("")}
        </div>
        ${editingUser ? `
          <label style="display:flex; align-items:center; gap:0.5rem; font-weight:normal;">
            <input type="checkbox" name="activo" ${editingUser.activo ? "checked" : ""} style="width:auto; margin:0;"> Activo
          </label>
        ` : ""}
        <div class="actions">
          <button class="primary"><i class="bi ${editingUser ? "bi-check-circle" : "bi-person-plus"}"></i> ${editingUser ? "Actualizar" : "Guardar"}</button>
          ${editingUser ? `<button type="button" id="cancelEditUser"><i class="bi bi-x-circle"></i> Cancelar</button>` : ""}
        </div>
      </form>
      <div id="users"></div>
    </div>
  `;
  
  const editingProduct = store.editingProduct;
  const platosPanel = `
    <div class="admin-card">
      <h1>${editingProduct ? "Editar Plato" : "Platos"}</h1>
      <form id="productForm" class="user-form">
        <input name="nombre" placeholder="Nombre del plato" value="${editingProduct ? editingProduct.nombre : ""}" required>
        <input name="categoria" list="categorias" placeholder="Categoria" value="${editingProduct ? editingProduct.categoria : ""}" required>
        <datalist id="categorias">${categorias.map((cat) => `<option value="${cat}"></option>`).join("")}</datalist>
        <input name="precio" type="number" min="0.1" step="0.1" placeholder="Precio" value="${editingProduct ? editingProduct.precio : ""}" required>
        ${editingProduct ? `
          <label style="display:flex; align-items:center; gap:0.5rem; font-weight:normal;">
            <input type="checkbox" name="activo" ${editingProduct.activo ? "checked" : ""} style="width:auto; margin:0;"> Activo
          </label>
        ` : ""}
        <div class="actions">
          <button class="primary"><i class="bi ${editingProduct ? "bi-check-circle" : "bi-plus-circle"}"></i> ${editingProduct ? "Actualizar" : "Crear plato"}</button>
          ${editingProduct ? `<button type="button" id="cancelEditProduct"><i class="bi bi-x-circle"></i> Cancelar</button>` : ""}
        </div>
      </form>
      <div id="productsAdmin"></div>
    </div>
  `;
  
  const dashboardPanel = `
    <div class="admin-card" style="width: 100%; max-width: 1100px; display: grid; gap: 1.5rem; background: transparent; border: none; box-shadow: none; padding: 0; backdrop-filter: none;">
      
      <!-- Fila 1: Filtro de fecha y resumen financiero -->
      <div class="side-panel" style="width: 100%; display: grid; gap: 1rem;">
        <h2 style="font-size:1.2rem; color:var(--kandy-accent); margin-bottom: 0.5rem;"><i class="bi bi-funnel"></i> Rango de Movimientos Financieros</h2>
        <div style="display:flex; gap:1.2rem; align-items:center; flex-wrap:wrap;">
          <label style="display:flex; flex-direction:row; align-items:center; gap:0.5rem; margin:0; flex-wrap:wrap;">
            <span>Desde:</span>
            <input type="date" id="adminFilterStartDate" value="${store.adminFiltros.fechaInicio}" style="width:auto; height:38px; padding:0.4rem; border-radius:8px; background:rgb(45 27 24 / 72%); color:var(--kandy-text); border:1px solid rgb(232 220 196 / 24%);">
            <input type="time" id="adminFilterStartTime" value="${store.adminFiltros.horaInicio}" style="width:auto; height:38px; padding:0.4rem; border-radius:8px; background:rgb(45 27 24 / 72%); color:var(--kandy-text); border:1px solid rgb(232 220 196 / 24%);">
          </label>
          <label style="display:flex; flex-direction:row; align-items:center; gap:0.5rem; margin:0; flex-wrap:wrap;">
            <span>Hasta:</span>
            <input type="date" id="adminFilterEndDate" value="${store.adminFiltros.fechaFin}" style="width:auto; height:38px; padding:0.4rem; border-radius:8px; background:rgb(45 27 24 / 72%); color:var(--kandy-text); border:1px solid rgb(232 220 196 / 24%);">
            <input type="time" id="adminFilterEndTime" value="${store.adminFiltros.horaFin}" style="width:auto; height:38px; padding:0.4rem; border-radius:8px; background:rgb(45 27 24 / 72%); color:var(--kandy-text); border:1px solid rgb(232 220 196 / 24%);">
          </label>
          <button id="adminApplyFilters" class="primary" style="min-height:38px; padding:0.4rem 1.2rem; border-radius:8px;"><i class="bi bi-filter"></i> Filtrar</button>
        </div>
        
        <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap:1rem; margin-top:0.5rem;">
          <div style="background:rgb(45 27 24 / 50%); padding:1rem; border-radius:12px; border:1px solid rgb(232 220 196 / 15%);">
            <div style="font-size:0.85rem; opacity:0.8; margin-bottom:0.25rem;">Ventas en Rango</div>
            <strong style="font-size:1.4rem; color:var(--kandy-accent);" id="rangoVentasTotal">S/ 0.00</strong>
          </div>
          <div style="background:rgb(45 27 24 / 50%); padding:1rem; border-radius:12px; border:1px solid rgb(232 220 196 / 15%);">
            <div style="font-size:0.85rem; opacity:0.8; margin-bottom:0.25rem; color:var(--success);">Ingresos Manuales</div>
            <strong style="font-size:1.4rem; color:var(--success);" id="rangoIngresosTotal">+S/ 0.00</strong>
          </div>
          <div style="background:rgb(45 27 24 / 50%); padding:1rem; border-radius:12px; border:1px solid rgb(232 220 196 / 15%);">
            <div style="font-size:0.85rem; opacity:0.8; margin-bottom:0.25rem; color:var(--danger);">Egresos Manuales</div>
            <strong style="font-size:1.4rem; color:var(--danger);" id="rangoEgresosTotal">-S/ 0.00</strong>
          </div>
          <div style="background:rgb(45 27 24 / 50%); padding:1rem; border-radius:12px; border:1px solid rgb(232 220 196 / 15%); border-left:4px solid var(--kandy-secondary);">
            <div style="font-size:0.85rem; opacity:0.8; margin-bottom:0.25rem; color:var(--kandy-secondary);">Saldo Neto en Rango</div>
            <strong style="font-size:1.4rem; color:var(--kandy-secondary);" id="rangoSaldoTotal">S/ 0.00</strong>
          </div>
        </div>

        <div style="margin-top:0.5rem;">
          <h3 style="font-size:0.95rem; color:var(--kandy-accent); margin-bottom:0.5rem;">Movimientos del Rango Detallados:</h3>
          <div id="rangoMovimientosDetalle" class="invoice-list" style="max-height: 150px !important; overflow-y:auto !important; gap:0.45rem; padding-right:0.25rem;">
            <!-- Renderizado dinámico de la lista de movimientos filtrados -->
          </div>
        </div>
      </div>

      <!-- Fila 2: Gráfico de ventas y Top 5 Platos -->
      <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap:1.5rem; width:100%;">
        
        <!-- Tarjeta del Gráfico -->
        <div class="side-panel" style="width:100%; display:flex; flex-direction:column; min-height: ${store.adminDashboard?.chartMinimized ? 'auto' : '310px'}; transition: all 0.2s;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 0.75rem;">
            <h2 style="font-size:1.2rem; color:var(--kandy-accent); margin:0;"><i class="bi bi-graph-up"></i> Ventas Mensuales</h2>
            <button id="toggleChartBtn" class="qty" style="min-width:70px; min-height:30px; padding:0 0.4rem; font-size:0.8rem; border-radius:8px;">
              <i class="bi ${store.adminDashboard?.chartMinimized ? 'bi-plus-lg' : 'bi-dash-lg'}"></i> ${store.adminDashboard?.chartMinimized ? 'Ver' : 'Ocultar'}
            </button>
          </div>
          <div id="chartBox" style="flex:1; display: ${store.adminDashboard?.chartMinimized ? 'none' : 'flex'}; align-items:center; justify-content:center;"></div>
        </div>

        <!-- Tarjeta de los Top 5 Platos -->
        <div class="side-panel" style="width:100%; min-height: ${store.adminDashboard?.popularesMinimized ? 'auto' : '310px'}; transition: all 0.2s;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 0.75rem;">
            <h2 style="font-size:1.2rem; color:var(--kandy-accent); margin:0;"><i class="bi bi-star-fill" style="color:var(--kandy-secondary);"></i> Top 5 Platos</h2>
            <button id="togglePopularesBtn" class="qty" style="min-width:70px; min-height:30px; padding:0 0.4rem; font-size:0.8rem; border-radius:8px;">
              <i class="bi ${store.adminDashboard?.popularesMinimized ? 'bi-plus-lg' : 'bi-dash-lg'}"></i> ${store.adminDashboard?.popularesMinimized ? 'Ver' : 'Ocultar'}
            </button>
          </div>
          <div id="popularesBox" style="display: ${store.adminDashboard?.popularesMinimized ? 'none' : 'grid'}; gap:0.55rem;">
            <!-- Renderizado dinámico de platos populares -->
          </div>
        </div>
      </div>
      
    </div>
  `;
  const panels = { usuarios: usuariosPanel, platos: platosPanel, dashboard: dashboardPanel };
  return shell(`
    <section class="admin admin-single">
      <div class="admin-tabs">
        ${tabButton("usuarios", "bi-people", "Usuarios")}
        ${tabButton("platos", "bi-journal-plus", "Platos")}
        ${tabButton("dashboard", "bi-graph-up-arrow", "Dashboard")}
      </div>
      ${panels[store.adminTab] || panels.usuarios}
    </section>
  `);
}

export function render() {
  if (!store.token) {
    app.innerHTML = loginView();
    return;
  }
  if (view === "cocina") app.innerHTML = cocinaView();
  else if (view === "caja") app.innerHTML = cajaView();
  else if (view === "admin") app.innerHTML = adminView();
  else app.innerHTML = meseroView();
  bind();
}

function bind() {
  document.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", async () => {
    view = button.dataset.view;
    await loadData();
    if (view === "caja") await loadCaja();
    render();
    if (view === "admin") loadAdmin();
  }));
  document.querySelectorAll("[data-admin-tab]").forEach((button) => button.addEventListener("click", async () => {
    store.adminTab = button.dataset.adminTab;
    render();
    await loadAdmin();
  }));
  document.querySelectorAll("[data-caja-tab]").forEach((button) => button.addEventListener("click", async () => {
    store.cajaTab = button.dataset.cajaTab;
    render();
    await loadCaja();
    render();
  }));
  document.querySelector("#logout")?.addEventListener("click", () => { logout(); render(); });
  document.querySelector("#addMesa")?.addEventListener("click", () => safe(async () => { await post("/api/mesas", {}); await loadData(); render(); }));
  document.querySelector("#deleteLastMesa")?.addEventListener("click", () => safe(async () => {
    const last = [...store.mesas].pop();
    if (last) await del(`/api/mesas/${last.id}`);
    await loadData(); render();
  }));
  document.querySelectorAll("[data-mesa]").forEach((button) => button.addEventListener("click", () => {
    store.selectedMesa = store.mesas.find((m) => m.id === Number(button.dataset.mesa));
    store.cart = [];
    render();
  }));
  document.querySelector("#backMesas")?.addEventListener("click", () => { store.selectedMesa = null; render(); });
  document.querySelectorAll("[data-product]").forEach((button) => button.addEventListener("click", () => {
    const p = store.productos.find((item) => item.id === Number(button.dataset.product));
    const found = store.cart.find((item) => item.id === p.id);
    if (found) found.cantidad += 1;
    else store.cart.push({ ...p, cantidad: 1, observacion: "" });
    render();
  }));
  document.querySelectorAll(".qty").forEach((button) => button.addEventListener("click", () => {
    const item = store.cart.find((p) => p.id === Number(button.dataset.id));
    item.cantidad += Number(button.dataset.delta);
    store.cart = store.cart.filter((p) => p.cantidad > 0);
    render();
  }));
  document.querySelectorAll(".active-qty").forEach((button) => button.addEventListener("click", () => safe(async () => {
    const id = Number(button.dataset.detalleId);
    const current = Number(button.dataset.current);
    const delta = Number(button.dataset.delta);
    const target = current + delta;
    
    if (target <= 0) {
      const motivo = await promptModal("Eliminar plato", "Ingrese el motivo de eliminación:");
      if (!motivo) return;
      await del(`/api/comandas/detalle/${id}`, { motivo });
      toast("Producto eliminado de la comanda");
    } else if (delta < 0) {
      const motivo = await promptModal("Reducir cantidad", "Ingrese el motivo de reducción:");
      if (!motivo) return;
      await patch(`/api/comandas/detalle/${id}`, { cantidad: target, motivo });
      toast("Cantidad reducida");
    } else {
      await patch(`/api/comandas/detalle/${id}`, { cantidad: target });
      toast("Cantidad aumentada");
    }
    await loadData();
    store.selectedMesa = store.mesas.find((m) => m.id === store.selectedMesa.id);
    render();
  })));
  document.querySelectorAll(".active-delete").forEach((button) => button.addEventListener("click", () => safe(async () => {
    const id = Number(button.dataset.detalleId);
    const motivo = await promptModal("Eliminar plato", "Ingrese el motivo de eliminación:");
    if (!motivo) return;
    await del(`/api/comandas/detalle/${id}`, { motivo });
    toast("Producto eliminado de la comanda");
    await loadData();
    store.selectedMesa = store.mesas.find((m) => m.id === store.selectedMesa.id);
    render();
  })));
  document.querySelector("#sendOrder")?.addEventListener("click", () => safe(async () => {
    await post("/api/comandas", {
      mesaId: store.selectedMesa.id,
      motivoAdicion: document.querySelector("#motivoAdicion")?.value,
      items: store.cart.map((item) => ({
        productoId: item.id,
        cantidad: item.cantidad,
        observacion: item.observacion?.trim() || null
      }))
    });
    store.cart = []; store.selectedMesa = null; await loadData(); render(); toast("Comanda enviada");
  }));
  document.querySelectorAll(".item-obs").forEach((input) => {
    input.addEventListener("input", (event) => {
      const id = Number(event.target.dataset.id);
      const item = store.cart.find((p) => p.id === id);
      if (item) item.observacion = event.target.value;
    });
  });
  document.querySelectorAll("[data-estado]").forEach((button) => button.addEventListener("click", () => safe(async () => {
    await patch(`/api/comandas/${button.dataset.comanda}/estado`, { estado: button.dataset.estado });
    await loadData(); render();
  })));
  document.querySelectorAll("[data-cobrar]").forEach((button) => button.addEventListener("click", () => {
    store.selectedComandaId = Number(button.dataset.cobrar);
    render();
  }));
  document.querySelectorAll("[data-pay]").forEach((button) => button.addEventListener("click", () => safe(async () => {
    if (!store.selectedComandaId) throw new Error("Seleccione una factura");
    await post("/api/caja/cobrar", { comandaId: store.selectedComandaId, metodoPago: button.dataset.pay });
    store.selectedComandaId = null;
    await loadData();
    await loadCaja();
    render();
    toast("Cobro realizado");
  })));
  document.querySelector("#dailyClose")?.addEventListener("click", () => safe(async () => {
    if (!confirm("¿Está seguro de realizar el cierre diario de caja?")) return;
    const result = await post("/api/caja/cierre-diario", {});
    const { ventas = [], movimientos = [] } = result;

    const ventasPorMetodo = ventas.reduce((acc, v) => {
      acc[v.metodoPago] = (acc[v.metodoPago] || 0) + Number(v.total);
      return acc;
    }, {});

    const entradas = movimientos.filter(m => m.tipo === "ENTRADA");
    const salidas = movimientos.filter(m => m.tipo === "SALIDA");

    const modal = document.createElement("div");
    modal.className = "modal-overlay";
    modal.innerHTML = `
      <div class="modal-box">
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom: 1px solid rgb(232 220 196 / 15%); padding-bottom: 0.75rem;">
          <h2 style="margin:0; font-size: 1.25rem;"><i class="bi bi-calendar2-check"></i> Cierre Diario Realizado</h2>
          <button id="closeCloseModal" style="min-height:36px; padding:0.25rem 0.6rem; border-radius:8px; background:transparent;"><i class="bi bi-x-lg"></i></button>
        </div>
        
        <div style="display:grid; gap:1.2rem; margin-top:0.5rem; font-size:0.95rem;">
          <!-- VENTAS POR TIPO DE PAGO -->
          <div>
            <h3 style="font-size:1rem; color:var(--kandy-accent); margin-bottom:0.5rem; font-weight:700;"><i class="bi bi-credit-card"></i> Ventas por Tipo de Pago</h3>
            <div style="display:grid; gap:0.4rem;">
              ${Object.entries(ventasPorMetodo).map(([metodo, total]) => `
                <div style="display:flex; justify-content:space-between; padding:0.4rem 0.6rem; background:rgb(45 27 24 / 30%); border-radius:8px;">
                  <span>${metodo}</span>
                  <strong>${money(total)}</strong>
                </div>
              `).join("") || '<p class="muted" style="margin:0; font-style:italic;">No hubo ventas registradas.</p>'}
            </div>
          </div>

          <!-- INGRESOS MANUALES -->
          <div>
            <h3 style="font-size:1rem; color:var(--success); margin-bottom:0.5rem; font-weight:700;"><i class="bi bi-arrow-down-left-circle"></i> Ingresos Manuales (Entradas)</h3>
            <div style="display:grid; gap:0.4rem; max-height: 120px; overflow-y: auto;">
              ${entradas.map(m => `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:0.4rem 0.6rem; background:rgb(45 27 24 / 30%); border-radius:8px; font-size:0.85rem;">
                  <span style="text-overflow:ellipsis; overflow:hidden; white-space:nowrap; max-width:260px;">${m.concepto}</span>
                  <strong style="color:var(--success);">+${money(m.monto)}</strong>
                </div>
              `).join("") || '<p class="muted" style="margin:0; font-style:italic;">No hubo ingresos manuales.</p>'}
            </div>
          </div>

          <!-- EGRESOS MANUALES -->
          <div>
            <h3 style="font-size:1rem; color:var(--danger); margin-bottom:0.5rem; font-weight:700;"><i class="bi bi-arrow-up-right-circle"></i> Egresos Manuales (Salidas)</h3>
            <div style="display:grid; gap:0.4rem; max-height: 120px; overflow-y: auto;">
              ${salidas.map(m => `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:0.4rem 0.6rem; background:rgb(45 27 24 / 30%); border-radius:8px; font-size:0.85rem;">
                  <span style="text-overflow:ellipsis; overflow:hidden; white-space:nowrap; max-width:260px;">${m.concepto}</span>
                  <strong style="color:var(--danger); text-align:right;">-${money(m.monto)}</strong>
                </div>
              `).join("") || '<p class="muted" style="margin:0; font-style:italic;">No hubo egresos manuales.</p>'}
            </div>
          </div>

          <!-- RESUMEN FINAL -->
          <div style="border-top: 1px solid rgb(232 220 196 / 15%); padding-top: 1rem; display:grid; gap:0.4rem;">
            <div style="display:flex; justify-content:space-between; opacity:0.85;">
              <span>Total Ventas:</span>
              <span>${money(result.totalVentas)}</span>
            </div>
            <div style="display:flex; justify-content:space-between; opacity:0.85;">
              <span>Total Entradas:</span>
              <span>+${money(result.totalEntradas)}</span>
            </div>
            <div style="display:flex; justify-content:space-between; opacity:0.85;">
              <span>Total Salidas:</span>
              <span>-${money(result.totalSalidas)}</span>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:0.4rem; padding:0.75rem; background:rgb(45 27 24 / 70%); border-radius:10px; font-size:1.15rem; font-weight:800; border:1px solid rgb(232 220 196 / 15%);">
              <span style="color:var(--kandy-accent);">SALDO CAJA:</span>
              <strong style="color:var(--kandy-secondary);">${money(result.saldoCaja)}</strong>
            </div>
          </div>
        </div>

        <button id="closeCloseModalBtn" class="primary" style="width:100%; margin-top:0.5rem;">Aceptar</button>
      </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => {
      modal.remove();
    };
    modal.querySelector("#closeCloseModal")?.addEventListener("click", closeModal);
    modal.querySelector("#closeCloseModalBtn")?.addEventListener("click", closeModal);
  }));
  document.querySelector("#userForm")?.addEventListener("submit", (event) => safe(async () => {
    event.preventDefault();
    const form = new FormData(event.target);
    const password = form.get("password");
    const payload = {
      nombre: form.get("nombre"),
      username: form.get("username"),
      roles: form.getAll("roles")
    };
    if (password) payload.password = password;
    if (store.editingUser) {
      payload.id = store.editingUser.id;
      payload.activo = form.get("activo") === "on";
    }
    await post("/api/admin/usuarios", payload);
    store.editingUser = null;
    event.target.reset();
    render();
    await loadAdmin();
    toast(payload.id ? "Usuario actualizado" : "Usuario guardado");
  }));
  document.querySelector("#productForm")?.addEventListener("submit", (event) => safe(async () => {
    event.preventDefault();
    const form = new FormData(event.target);
    const payload = {
      nombre: form.get("nombre"),
      categoria: form.get("categoria"),
      precio: form.get("precio")
    };
    const isEdit = !!store.editingProduct;
    if (isEdit) {
      payload.activo = form.get("activo") === "on";
      await put(`/api/productos/${store.editingProduct.id}`, payload);
      store.editingProduct = null;
    } else {
      await post("/api/productos", payload);
    }
    event.target.reset();
    await loadData();
    render();
    await loadAdmin();
    toast(isEdit ? "Plato actualizado" : "Plato creado");
  }));
  document.querySelector("#cancelEditUser")?.addEventListener("click", () => {
    store.editingUser = null;
    render();
    loadAdmin();
  });
  document.querySelector("#cancelEditProduct")?.addEventListener("click", () => {
    store.editingProduct = null;
    render();
    loadAdmin();
  });
  document.querySelector("#users")?.addEventListener("click", (event) => {
    const editBtn = event.target.closest(".edit-user");
    const deleteBtn = event.target.closest(".delete-user");
    if (editBtn) {
      const id = Number(editBtn.dataset.id);
      store.editingUser = store.usuarios.find((u) => u.id === id);
      render();
      loadAdmin();
    }
    if (deleteBtn) safe(async () => {
      const id = Number(deleteBtn.dataset.id);
      if (!confirm("¿Está seguro de eliminar este usuario?")) return;
      await del(`/api/admin/usuarios/${id}`);
      if (store.editingUser?.id === id) store.editingUser = null;
      render();
      await loadAdmin();
      toast("Usuario eliminado");
    });
  });
  document.querySelector("#productsAdmin")?.addEventListener("click", (event) => {
    const editBtn = event.target.closest(".edit-product");
    const deleteBtn = event.target.closest(".delete-product");
    if (editBtn) {
      const id = Number(editBtn.dataset.id);
      store.editingProduct = store.productos.find((p) => p.id === id);
      render();
      loadAdmin();
    }
    if (deleteBtn) safe(async () => {
      const id = Number(deleteBtn.dataset.id);
      if (!confirm("¿Está seguro de eliminar este plato?")) return;
      await del(`/api/productos/${id}`);
      if (store.editingProduct?.id === id) store.editingProduct = null;
      await loadData();
      render();
      await loadAdmin();
      toast("Plato eliminado");
    });
  });
  document.querySelector("#transactionsList")?.addEventListener("click", (event) => {
    const row = event.target.closest(".transaction-row");
    if (row) {
      const id = Number(row.dataset.transactionId);
      store.selectedTransactionId = store.selectedTransactionId === id ? null : id;
      render();
    }
  });
  document.querySelector("#movementForm")?.addEventListener("submit", (event) => safe(async () => {
    event.preventDefault();
    const form = new FormData(event.target);
    const tipo = form.get("tipo");
    const monto = Number(form.get("monto"));
    const concepto = form.get("concepto");
    await post("/api/caja/movimientos", { tipo, monto, concepto });
    event.target.reset();
    await loadCaja();
    render();
    toast("Movimiento registrado");
  }));
  document.querySelector("#adminApplyFilters")?.addEventListener("click", () => {
    updateAdminFinancialRange();
  });
  document.querySelector("#toggleChartBtn")?.addEventListener("click", () => {
    store.adminDashboard.chartMinimized = !store.adminDashboard.chartMinimized;
    render();
    populateDashboard();
  });
  document.querySelector("#togglePopularesBtn")?.addEventListener("click", () => {
    store.adminDashboard.popularesMinimized = !store.adminDashboard.popularesMinimized;
    render();
    populateDashboard();
  });
}

async function loadAdmin() {
  const [usuarios, auditoria, ventas, populares, movimientos, ventasDetalladas] = await Promise.all([
    get("/api/admin/usuarios"),
    get("/api/admin/auditoria"),
    get("/api/admin/ventas-mensuales"),
    get("/api/admin/productos-populares"),
    get("/api/caja/movimientos"),
    get("/api/caja/ventas")
  ]);
  store.usuarios = usuarios;
  store.adminAuditoria = auditoria;
  store.adminVentasMensuales = ventas;
  store.populares = populares;
  store.adminMovimientos = movimientos;
  store.adminVentas = ventasDetalladas;

  const users = document.querySelector("#users");
  const products = document.querySelector("#productsAdmin");

  if (users) {
    users.innerHTML = usuarios.map((u) => `
      <div class="list-row">
        <div>
          <b>${u.nombre}</b> <span>(${u.username})${!u.activo ? ' <span style="opacity:0.6; font-style:italic;">[Inactivo]</span>' : ''}</span>
        </div>
        <div class="actions">
          <button class="edit-user" data-id="${u.id}" title="Editar"><i class="bi bi-pencil"></i></button>
          <button class="delete-user" data-id="${u.id}" title="Eliminar"><i class="bi bi-trash"></i></button>
        </div>
        <small>${u.roles.join(", ")}</small>
      </div>
    `).join("");
  }
  if (products) {
    products.innerHTML = store.productos.map((p) => `
      <div class="list-row">
        <div>
          <b>${p.nombre}</b> - <span>${money(p.precio)}</span>${!p.activo ? ' <span style="opacity:0.6; font-style:italic;">[Inactivo]</span>' : ''}
        </div>
        <div class="actions">
          <button class="edit-product" data-id="${p.id}" title="Editar"><i class="bi bi-pencil"></i></button>
          <button class="delete-product" data-id="${p.id}" title="Eliminar"><i class="bi bi-trash"></i></button>
        </div>
        <small>${p.categoria}</small>
      </div>
    `).join("");
  }

  populateDashboard();
}

async function loadCaja() {
  if (store.cajaTab === "transacciones") {
    const [ventas, movimientos] = await Promise.all([
      get("/api/caja/ventas"),
      get("/api/caja/movimientos")
    ]);
    const formattedVentas = ventas.map(v => ({ ...v, _type: "VENTA" }));
    const formattedMovimientos = movimientos.map(m => ({ ...m, _type: "MOVIMIENTO" }));
    store.transacciones = [...formattedVentas, ...formattedMovimientos].sort((a, b) => 
      new Date(b.fecha) - new Date(a.fecha)
    );
  }
}

document.addEventListener("submit", (event) => {
  if (event.target.id !== "loginForm") return;
  event.preventDefault();
  safe(async () => {
    const data = new FormData(event.target);
    await login(data.get("username"), data.get("password"));
    await loadData();
    render();
  });
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("/service-worker.js");
connectSocket();
await loadData();
render();

function updateAdminFinancialRange() {
  const startDateInput = document.querySelector("#adminFilterStartDate");
  const startTimeInput = document.querySelector("#adminFilterStartTime");
  const endDateInput = document.querySelector("#adminFilterEndDate");
  const endTimeInput = document.querySelector("#adminFilterEndTime");
  if (!startDateInput || !endDateInput) return;

  const startDate = startDateInput.value;
  const startTime = startTimeInput?.value || "00:00";
  const endDate = endDateInput.value;
  const endTime = endTimeInput?.value || "23:59";

  store.adminFiltros.fechaInicio = startDate;
  store.adminFiltros.horaInicio = startTime;
  store.adminFiltros.fechaFin = endDate;
  store.adminFiltros.horaFin = endTime;

  const startTimestamp = new Date(`${startDate}T${startTime}`).getTime();
  const endTimestamp = new Date(`${endDate}T${endTime}`).getTime();

  const salesInRange = store.adminVentas.filter(v => {
    const time = new Date(v.fecha).getTime();
    return time >= startTimestamp && time <= endTimestamp;
  });

  const movementsInRange = store.adminMovimientos.filter(m => {
    const time = new Date(m.fecha).getTime();
    return time >= startTimestamp && time <= endTimestamp;
  });

  const totalVentas = salesInRange.reduce((sum, v) => sum + Number(v.total), 0);
  const totalEntradas = movementsInRange.filter(m => m.tipo === "ENTRADA").reduce((sum, m) => sum + Number(m.monto), 0);
  const totalSalidas = movementsInRange.filter(m => m.tipo === "SALIDA").reduce((sum, m) => sum + Number(m.monto), 0);
  const saldoNeto = totalVentas + totalEntradas - totalSalidas;

  const elVentas = document.querySelector("#rangoVentasTotal");
  const elIngresos = document.querySelector("#rangoIngresosTotal");
  const elEgresos = document.querySelector("#rangoEgresosTotal");
  const elSaldo = document.querySelector("#rangoSaldoTotal");
  const elDetalle = document.querySelector("#rangoMovimientosDetalle");

  if (elVentas) elVentas.textContent = money(totalVentas);
  if (elIngresos) elIngresos.textContent = `+${money(totalEntradas)}`;
  if (elEgresos) elEgresos.textContent = `-${money(totalSalidas)}`;
  if (elSaldo) {
    elSaldo.textContent = money(saldoNeto);
    elSaldo.style.color = saldoNeto >= 0 ? "var(--success)" : "var(--danger)";
  }

  if (elDetalle) {
    const merged = [
      ...salesInRange.map(v => ({ ...v, _type: "VENTA" })),
      ...movementsInRange.map(m => ({ ...m, _type: "MOVIMIENTO" }))
    ].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

    elDetalle.innerHTML = merged.map(t => {
      const dateStr = new Date(t.fecha).toLocaleString();
      if (t._type === "VENTA") {
        return `
          <div class="list-row" style="margin: 0; padding: 0.5rem 0.75rem; font-size: 0.85rem; display: flex; justify-content: space-between;">
            <div>
              <b>Venta (Mesa ${t.mesa?.numero || "?"})</b> · <span style="opacity: 0.8;">${t.metodoPago}</span>
              <div style="font-size: 0.75rem; opacity: 0.6;">${dateStr}</div>
            </div>
            <strong style="color: var(--kandy-accent);">${money(t.total)}</strong>
          </div>
        `;
      } else {
        const isEntrada = t.tipo === "ENTRADA";
        const color = isEntrada ? "var(--success)" : "var(--danger)";
        return `
          <div class="list-row" style="margin: 0; padding: 0.5rem 0.75rem; font-size: 0.85rem; display: flex; justify-content: space-between;">
            <div>
              <b style="color: ${color};">${isEntrada ? "Ingreso" : "Egreso"}</b> · <span style="opacity: 0.8;">${t.concepto}</span>
              <div style="font-size: 0.75rem; opacity: 0.6;">${dateStr}</div>
            </div>
            <strong style="color: ${color};">${isEntrada ? "+" : "-"}${money(t.monto)}</strong>
          </div>
        `;
      }
    }).join("") || '<p class="muted" style="margin:0; padding:0.5rem; font-style:italic;">Sin movimientos en este rango.</p>';
  }
}

function populateDashboard() {
  const chartBox = document.querySelector("#chartBox");
  const popularesBox = document.querySelector("#popularesBox");

  if (chartBox && !store.adminDashboard?.chartMinimized) {
    chartBox.innerHTML = chartSvg(store.adminVentasMensuales || []);
  }

  if (popularesBox && !store.adminDashboard?.popularesMinimized) {
    popularesBox.innerHTML = (store.populares || []).map((p, index) => `
      <div style="display:flex; justify-content:space-between; align-items:center; padding:0.55rem 0.75rem; background:rgb(45 27 24 / 40%); border-radius:8px; border-left: 3px solid var(--kandy-primary);">
        <div>
          <b style="font-size:0.9rem; color:var(--kandy-accent);">${index + 1}. ${p.nombre}</b>
          <div style="font-size:0.75rem; opacity:0.7;">${p.categoria}</div>
        </div>
        <div style="text-align:right;">
          <strong style="color:var(--kandy-secondary); font-size:1rem;">${p.cantidad}</strong>
          <span style="font-size:0.75rem; opacity:0.7;"> uds.</span>
        </div>
      </div>
    `).join("") || '<p class="muted" style="margin:0; font-style:italic;">Sin datos de ventas.</p>';
  }

  updateAdminFinancialRange();
}

/**
 * NEXUS Marketplace — script.js
 * Conecta el frontend con Flask via Fetch API.
 * Módulos: Auth · Feed · Tienda · Carrito · Chat SSE · Mapa Leaflet · PayPal · Jitsi
 */

/* ═══════════════════════════════════════════════════════════
   ESTADO GLOBAL
════════════════════════════════════════════════════════════ */
const STATE = {
  usuario: null,          // Objeto usuario autenticado o null
  carrito: [],            // [{producto, cantidad}]
  paginaActual: 1,
  categoriaActual: "",
  salaChat: "general",
  chatSSE: null,          // EventSource activo
  mapaInit: false,        // Leaflet inicializado
  paypalInit: false,      // PayPal SDK inicializado
};

/* ═══════════════════════════════════════════════════════════
   UTILIDADES
════════════════════════════════════════════════════════════ */

/** Fetch con manejo de errores centralizado. Devuelve [data, error]. */
async function apiFetch(url, opts = {}) {
  try {
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json", ...opts.headers },
      credentials: "include",
      ...opts,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const data = await res.json();
    if (!res.ok) return [null, data.error || `Error ${res.status}`];
    return [data, null];
  } catch (err) {
    return [null, err.message];
  }
}

/** Muestra un toast de notificación. type: 'success'|'error'|'info' */
function toast(mensaje, type = "info") {
  const icons = { success: "fa-check-circle", error: "fa-circle-exclamation", info: "fa-circle-info" };
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `<i class="fas ${icons[type]}"></i><span>${mensaje}</span>`;
  document.getElementById("toast-container").appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

/** Formatea precio a USD */
const fmtUSD = n => `$${parseFloat(n).toFixed(2)}`;

/** Fecha legible */
const fmtFecha = iso => new Date(iso).toLocaleDateString("es-MX", {
  day: "2-digit", month: "short", year: "numeric",
});

/* ═══════════════════════════════════════════════════════════
   NAVEGACIÓN POR SECCIONES
════════════════════════════════════════════════════════════ */
function navegarA(seccionId) {
  document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));

  const seccion = document.getElementById(`section-${seccionId}`);
  if (seccion) seccion.classList.add("active");

  const navItem = document.querySelector(`[data-section="${seccionId}"]`);
  if (navItem) navItem.classList.add("active");

  // Carga lazy por sección
  if (seccionId === "tienda") cargarProductos();
  if (seccionId === "home") { cargarFeed(); cargarDestacados(); cargarStats(); }
  if (seccionId === "mapa" && !STATE.mapaInit) iniciarMapa();
  if (seccionId === "carrito") renderCarrito();
  if (seccionId === "chat") iniciarChat();

  // Cerrar sidebar en móvil
  if (window.innerWidth <= 768) {
    document.getElementById("sidebar").classList.remove("open");
  }
}

document.querySelectorAll(".nav-item").forEach(item => {
  item.addEventListener("click", e => {
    e.preventDefault();
    navegarA(item.dataset.section);
  });
});

document.getElementById("sidebar-toggle").addEventListener("click", () => {
  const sb = document.getElementById("sidebar");
  if (window.innerWidth <= 768) {
    sb.classList.toggle("open");
  } else {
    sb.classList.toggle("collapsed");
    document.querySelector(".main-content").classList.toggle("expanded");
  }
});

/* ═══════════════════════════════════════════════════════════
   AUTENTICACIÓN
════════════════════════════════════════════════════════════ */
async function verificarSesion() {
  const [data] = await apiFetch("/auth/status");
  if (data?.autenticado) {
    STATE.usuario = data.usuario;
    actualizarUIUsuario();
  }
}

function actualizarUIUsuario() {
  const u = STATE.usuario;
  if (u) {
    document.getElementById("auth-section").style.display = "none";
    document.getElementById("user-mini").style.display = "flex";
    document.getElementById("user-name-mini").textContent = u.nombre;
    document.getElementById("user-avatar-mini").src = u.avatar;
    document.getElementById("btn-nuevo-producto").style.display = "flex";

    // Feed composer
    const composer = document.getElementById("feed-composer");
    composer.style.display = "flex";
    document.getElementById("composer-avatar").src = u.avatar;

    // Chat
    document.getElementById("chat-input").disabled = false;
    document.getElementById("btn-send-msg").disabled = false;
    document.getElementById("chat-input").placeholder = "Escribe un mensaje...";
  } else {
    document.getElementById("auth-section").style.display = "block";
    document.getElementById("user-mini").style.display = "none";
    document.getElementById("btn-nuevo-producto").style.display = "none";
    document.getElementById("feed-composer").style.display = "none";
  }
}

// Abrir modal auth
document.getElementById("btn-login-open").addEventListener("click", () => {
  document.getElementById("modal-auth").style.display = "flex";
});
document.getElementById("btn-modal-close").addEventListener("click", () => {
  document.getElementById("modal-auth").style.display = "none";
});
document.getElementById("modal-auth").addEventListener("click", e => {
  if (e.target === document.getElementById("modal-auth"))
    document.getElementById("modal-auth").style.display = "none";
});

// Tabs auth
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-pane").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
    document.getElementById("auth-error").style.display = "none";
  });
});

// Login
document.getElementById("btn-do-login").addEventListener("click", async () => {
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;
  const errEl = document.getElementById("auth-error");

  if (!email || !password) {
    errEl.textContent = "Completa todos los campos.";
    errEl.style.display = "block";
    return;
  }

  const [data, err] = await apiFetch("/auth/login", {
    method: "POST", body: { email, password },
  });

  if (err) {
    errEl.textContent = err;
    errEl.style.display = "block";
    return;
  }

  STATE.usuario = data.usuario;
  actualizarUIUsuario();
  document.getElementById("modal-auth").style.display = "none";
  toast(`¡Bienvenido, ${data.usuario.nombre}!`, "success");
  cargarFeed();
  if (STATE.paypalInit === false) initPayPal();
});

// Registro
document.getElementById("btn-do-registro").addEventListener("click", async () => {
  const nombre = document.getElementById("reg-nombre").value.trim();
  const email = document.getElementById("reg-email").value.trim();
  const password = document.getElementById("reg-password").value;
  const errEl = document.getElementById("auth-error");

  if (!nombre || !email || !password) {
    errEl.textContent = "Completa todos los campos.";
    errEl.style.display = "block";
    return;
  }

  const [data, err] = await apiFetch("/auth/registro", {
    method: "POST", body: { nombre, email, password },
  });

  if (err) { errEl.textContent = err; errEl.style.display = "block"; return; }

  STATE.usuario = data.usuario;
  actualizarUIUsuario();
  document.getElementById("modal-auth").style.display = "none";
  toast("¡Cuenta creada exitosamente!", "success");
});

// Logout
document.getElementById("btn-logout").addEventListener("click", async () => {
  await apiFetch("/auth/logout", { method: "POST" });
  STATE.usuario = null;
  actualizarUIUsuario();
  toast("Sesión cerrada.", "info");
});

/* ═══════════════════════════════════════════════════════════
   FEED SOCIAL
════════════════════════════════════════════════════════════ */
async function cargarFeed(pagina = 1) {
  const container = document.getElementById("feed-container");
  container.innerHTML = `
    <div class="skeleton-feed"></div>
    <div class="skeleton-feed"></div>
    <div class="skeleton-feed"></div>`;

  const [data, err] = await apiFetch(`/api/publicaciones/?page=${pagina}&per_page=8`);
  if (err || !data) {
    container.innerHTML = `<p style="color:var(--text-muted);text-align:center">Error al cargar el feed.</p>`;
    return;
  }

  if (data.publicaciones.length === 0) {
    container.innerHTML = `<p style="color:var(--text-muted);text-align:center;margin-top:2rem">
      Aún no hay publicaciones. ¡Sé el primero!</p>`;
    return;
  }

  container.innerHTML = data.publicaciones.map(renderFeedCard).join("");

  // Event listeners para las acciones del feed
  container.querySelectorAll(".feed-like-btn").forEach(btn => {
    btn.addEventListener("click", () => darLike(btn.dataset.id, btn));
  });
}

function renderFeedCard(pub) {
  return `
  <div class="feed-card" id="pub-${pub.id}">
    <div class="feed-card-header">
      <img src="${pub.avatar}" alt="${pub.autor}" loading="lazy" />
      <div>
        <div class="feed-author">${pub.autor}</div>
        <div class="feed-date">${fmtFecha(pub.fecha)}</div>
      </div>
    </div>
    <p class="feed-text">${pub.contenido}</p>
    ${pub.imagen ? `<img src="${pub.imagen}" alt="imagen" style="border-radius:0.75rem;max-height:300px;width:100%;object-fit:cover;" loading="lazy" />` : ""}
    <div class="feed-actions">
      <button class="feed-action-btn feed-like-btn" data-id="${pub.id}">
        <i class="fas fa-heart"></i> <span class="like-count">${pub.likes}</span>
      </button>
      <button class="feed-action-btn">
        <i class="fas fa-comment"></i> ${pub.comentarios_count}
      </button>
      <button class="feed-action-btn">
        <i class="fas fa-share-nodes"></i> Compartir
      </button>
    </div>
  </div>`;
}

async function darLike(pubId, btn) {
  const [data, err] = await apiFetch(`/api/publicaciones/${pubId}/like`, { method: "POST" });
  if (!err) {
    btn.querySelector(".like-count").textContent = data.likes;
    btn.style.color = "var(--accent-purple)";
  }
}

// Publicar en el feed
document.getElementById("btn-publicar").addEventListener("click", async () => {
  if (!STATE.usuario) { toast("Inicia sesión para publicar.", "error"); return; }
  const texto = document.getElementById("composer-text").value.trim();
  if (!texto) return;

  const [data, err] = await apiFetch("/api/publicaciones/", {
    method: "POST", body: { contenido: texto },
  });

  if (err) { toast(err, "error"); return; }
  document.getElementById("composer-text").value = "";
  toast("¡Publicado!", "success");
  cargarFeed();
});

/* ═══════════════════════════════════════════════════════════
   PRODUCTOS DESTACADOS (sidebar home)
════════════════════════════════════════════════════════════ */
async function cargarDestacados() {
  const container = document.getElementById("destacados-container");
  const [data] = await apiFetch("/api/productos/?destacado=true&per_page=4");
  if (!data) return;

  container.innerHTML = data.productos.map(p => `
    <a class="destacado-mini" href="#" data-section="tienda">
      <img src="${p.imagen}" alt="${p.nombre}" loading="lazy" />
      <div class="destacado-mini-info">
        <h4>${p.nombre}</h4>
        <span class="price">${fmtUSD(p.precio)}</span>
      </div>
    </a>`).join("");
}

async function cargarStats() {
  const [prods] = await apiFetch("/api/productos/?per_page=1");
  const [users] = await apiFetch("/api/usuarios/");
  if (prods) document.getElementById("stat-productos").textContent = prods.total;
  if (users) document.getElementById("stat-usuarios").textContent = users.length;
}

/* ═══════════════════════════════════════════════════════════
   TIENDA — CATÁLOGO DE PRODUCTOS
════════════════════════════════════════════════════════════ */
async function cargarProductos(pagina = 1, categoria = STATE.categoriaActual) {
  STATE.paginaActual = pagina;
  STATE.categoriaActual = categoria;

  const grid = document.getElementById("productos-grid");
  grid.innerHTML = Array(6).fill(`
    <div style="background:var(--glass-bg);border:1px solid var(--glass-border);
    border-radius:var(--radius);height:320px;animation:none;position:relative;overflow:hidden;">
      <div class="skeleton-feed" style="height:100%;margin:0;"></div>
    </div>`).join("");

  const params = new URLSearchParams({
    page: pagina, per_page: 12,
    ...(categoria && { categoria }),
    ...(document.getElementById("search-input").value.trim() && {
      q: document.getElementById("search-input").value.trim(),
    }),
  });

  const [data, err] = await apiFetch(`/api/productos/?${params}`);
  if (err || !data) {
    grid.innerHTML = `<p style="color:var(--text-muted);grid-column:1/-1;text-align:center">
      Error al cargar productos.</p>`;
    return;
  }

  if (data.productos.length === 0) {
    grid.innerHTML = `<p style="color:var(--text-muted);grid-column:1/-1;text-align:center;padding:4rem">
      No se encontraron productos.</p>`;
    return;
  }

  grid.innerHTML = data.productos.map((p, i) => renderProductCard(p, i)).join("");

  // Botones "Agregar al carrito"
  grid.querySelectorAll(".btn-add-cart").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      agregarAlCarrito(parseInt(btn.dataset.id));
    });
  });

  renderPaginacion(data.pages, pagina);
}

function renderProductCard(p, i) {
  const stockLabel = p.stock === 0
    ? `<span class="product-stock out">Sin stock</span>`
    : p.stock <= 3
    ? `<span class="product-stock low">Últimas ${p.stock} unidades</span>`
    : `<span class="product-stock">${p.stock} en stock</span>`;

  return `
  <div class="product-card" style="animation-delay:${i * 0.05}s">
    <img src="${p.imagen}" alt="${p.nombre}" loading="lazy" />
    <div class="product-card-body">
      <span class="product-category">${p.categoria}</span>
      <h3 class="product-name">${p.nombre}</h3>
      <p class="product-desc">${p.descripcion}</p>
      <div class="product-footer">
        <div>
          <div class="product-price">${fmtUSD(p.precio)}</div>
          ${stockLabel}
        </div>
        <button class="btn-add-cart" data-id="${p.id}" ${p.stock === 0 ? "disabled" : ""}>
          <i class="fas fa-cart-plus"></i>
        </button>
      </div>
    </div>
  </div>`;
}

function renderPaginacion(totalPages, currentPage) {
  const pag = document.getElementById("pagination");
  if (totalPages <= 1) { pag.innerHTML = ""; return; }

  let html = "";
  for (let i = 1; i <= totalPages; i++) {
    html += `<button class="page-btn ${i === currentPage ? "active" : ""}"
      data-page="${i}">${i}</button>`;
  }
  pag.innerHTML = html;
  pag.querySelectorAll(".page-btn").forEach(btn => {
    btn.addEventListener("click", () => cargarProductos(parseInt(btn.dataset.page)));
  });
}

// Filtros por categoría
document.querySelectorAll(".chip").forEach(chip => {
  chip.addEventListener("click", () => {
    document.querySelectorAll(".chip").forEach(c => c.classList.remove("active"));
    chip.classList.add("active");
    cargarProductos(1, chip.dataset.cat);
  });
});

// Búsqueda con debounce
let searchTimeout;
document.getElementById("search-input").addEventListener("input", () => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    if (document.getElementById("section-tienda").classList.contains("active")) {
      cargarProductos(1);
    }
  }, 400);
});

/* ═══════════════════════════════════════════════════════════
   CARRITO DE COMPRAS
════════════════════════════════════════════════════════════ */
async function agregarAlCarrito(productoId) {
  // Verificar stock antes de agregar
  const [stockData, err] = await apiFetch(`/api/productos/${productoId}/stock?cantidad=1`);
  if (err) { toast("Error verificando stock", "error"); return; }
  if (!stockData.disponible) { toast("Producto sin stock disponible", "error"); return; }

  // Obtener detalles del producto si no los tenemos
  const existente = STATE.carrito.find(i => i.producto.id === productoId);
  if (existente) {
    // Verificar que no exceda el stock
    const [sd2] = await apiFetch(`/api/productos/${productoId}/stock?cantidad=${existente.cantidad + 1}`);
    if (!sd2?.disponible) { toast("No hay más stock disponible", "error"); return; }
    existente.cantidad++;
  } else {
    const [prod] = await apiFetch(`/api/productos/${productoId}`);
    if (!prod) return;
    STATE.carrito.push({ producto: prod, cantidad: 1 });
  }

  actualizarBadgeCarrito();
  toast(`Agregado al carrito ✓`, "success");
  renderCarrito();
}

function actualizarBadgeCarrito() {
  const total = STATE.carrito.reduce((acc, i) => acc + i.cantidad, 0);
  const badge = document.getElementById("cart-badge");
  badge.textContent = total;
  badge.style.display = total > 0 ? "inline-block" : "none";
}

function renderCarrito() {
  const container = document.getElementById("cart-items");
  const emptyMsg = document.getElementById("cart-empty-msg");
  const paypalWrap = document.getElementById("paypal-button-container");

  if (STATE.carrito.length === 0) {
    container.innerHTML = "";
    emptyMsg.style.display = "block";
    paypalWrap.style.display = "none";
    document.getElementById("cart-subtotal").textContent = "$0.00";
    document.getElementById("cart-total").textContent = "$0.00";
    return;
  }

  emptyMsg.style.display = "none";
  paypalWrap.style.display = "block";

  container.innerHTML = STATE.carrito.map(item => `
    <div class="cart-item">
      <img src="${item.producto.imagen}" alt="${item.producto.nombre}" loading="lazy" />
      <div class="cart-item-info">
        <h4>${item.producto.nombre}</h4>
        <div class="price">${fmtUSD(item.producto.precio)}</div>
        <div style="font-size:0.75rem;color:var(--text-muted)">
          Subtotal: ${fmtUSD(item.producto.precio * item.cantidad)}
        </div>
      </div>
      <div class="cart-qty-ctrl">
        <button class="qty-btn" data-id="${item.producto.id}" data-action="dec">−</button>
        <span class="qty-num">${item.cantidad}</span>
        <button class="qty-btn" data-id="${item.producto.id}" data-action="inc">+</button>
        <button class="qty-btn btn-remove" data-id="${item.producto.id}" data-action="del">
          <i class="fas fa-trash-can"></i>
        </button>
      </div>
    </div>`).join("");

  const subtotal = STATE.carrito.reduce((a, i) => a + i.producto.precio * i.cantidad, 0);
  document.getElementById("cart-subtotal").textContent = fmtUSD(subtotal);
  document.getElementById("cart-total").textContent = fmtUSD(subtotal);

  // Event listeners qty
  container.querySelectorAll(".qty-btn").forEach(btn => {
    btn.addEventListener("click", () => cambiarCantidad(parseInt(btn.dataset.id), btn.dataset.action));
  });

  // Renderizar PayPal si usuario autenticado
  if (STATE.usuario && !STATE.paypalInit) initPayPal();
}

async function cambiarCantidad(productoId, accion) {
  const idx = STATE.carrito.findIndex(i => i.producto.id === productoId);
  if (idx === -1) return;

  if (accion === "del") {
    STATE.carrito.splice(idx, 1);
  } else if (accion === "inc") {
    const nuevaCant = STATE.carrito[idx].cantidad + 1;
    const [sd] = await apiFetch(`/api/productos/${productoId}/stock?cantidad=${nuevaCant}`);
    if (!sd?.disponible) { toast("No hay más stock", "error"); return; }
    STATE.carrito[idx].cantidad = nuevaCant;
  } else if (accion === "dec") {
    if (STATE.carrito[idx].cantidad <= 1) {
      STATE.carrito.splice(idx, 1);
    } else {
      STATE.carrito[idx].cantidad--;
    }
  }

  actualizarBadgeCarrito();
  renderCarrito();
}

/* ═══════════════════════════════════════════════════════════
   PAYPAL INTEGRATION
════════════════════════════════════════════════════════════ */
function initPayPal() {
  if (STATE.paypalInit) return;
  if (typeof paypal === "undefined") {
    // SDK no cargado aún, reintentar
    setTimeout(initPayPal, 1000);
    return;
  }
  if (STATE.carrito.length === 0) return;

  STATE.paypalInit = true;
  const container = document.getElementById("paypal-button-container");
  container.innerHTML = ""; // Limpiar instancia anterior

  paypal.Buttons({
    style: {
      layout: "vertical",
      color: "black",
      shape: "pill",
      label: "pay",
    },
    createOrder: (data, actions) => {
      const total = STATE.carrito.reduce((a, i) => a + i.producto.precio * i.cantidad, 0);
      return actions.order.create({
        purchase_units: [{
          amount: {
            value: total.toFixed(2),
            currency_code: "USD",
          },
          description: "Compra en NEXUS Marketplace",
        }],
      });
    },
    onApprove: async (data, actions) => {
      const details = await actions.order.capture();
      toast("Procesando tu orden...", "info");

      // Registrar la orden en Flask con el paypal_order_id
      const items = STATE.carrito.map(i => ({
        producto_id: i.producto.id,
        cantidad: i.cantidad,
      }));

      const [orden, err] = await apiFetch("/api/ordenes/", {
        method: "POST",
        body: { items, paypal_order_id: details.id },
      });

      if (err) {
        toast(`Error al registrar orden: ${err}`, "error");
        return;
      }

      toast(`¡Pago completado! Orden #${orden.id} por ${fmtUSD(orden.total)}`, "success");
      STATE.carrito = [];
      STATE.paypalInit = false;
      actualizarBadgeCarrito();
      renderCarrito();
    },
    onError: (err) => {
      console.error("PayPal error:", err);
      toast("Error en el pago. Intenta de nuevo.", "error");
    },
    onCancel: () => {
      toast("Pago cancelado.", "info");
    },
  }).render("#paypal-button-container");
}

/* ═══════════════════════════════════════════════════════════
   STREAMING — PLAYER
════════════════════════════════════════════════════════════ */
const heroVideo = document.getElementById("hero-video");
const btnToggleVideo = document.getElementById("btn-toggle-video");
const videoIcon = document.getElementById("video-icon");

btnToggleVideo.addEventListener("click", () => {
  if (heroVideo.paused) {
    heroVideo.play();
    videoIcon.className = "fas fa-pause";
    btnToggleVideo.innerHTML = `<i class="fas fa-pause" id="video-icon"></i> Pausar`;
  } else {
    heroVideo.pause();
    btnToggleVideo.innerHTML = `<i class="fas fa-play" id="video-icon"></i> Reproducir`;
  }
});

// Cards del catálogo
document.querySelectorAll(".stream-card").forEach(card => {
  card.addEventListener("click", () => {
    const src = card.dataset.src;
    heroVideo.src = src;
    heroVideo.play();
    btnToggleVideo.innerHTML = `<i class="fas fa-pause" id="video-icon"></i> Pausar`;
    heroVideo.scrollIntoView({ behavior: "smooth", block: "center" });
  });
});

/* ═══════════════════════════════════════════════════════════
   CHAT EN TIEMPO REAL (Server-Sent Events)
════════════════════════════════════════════════════════════ */
function iniciarChat() {
  cargarHistorialChat(STATE.salaChat);
  suscribirSSE(STATE.salaChat);
}

async function cargarHistorialChat(salaId) {
  const container = document.getElementById("chat-messages");
  const [mensajes] = await apiFetch(`/api/chat/mensajes/${salaId}`);
  if (!mensajes || mensajes.length === 0) {
    container.innerHTML = `<p style="color:var(--text-muted);text-align:center;margin-top:3rem">
      Sin mensajes aún. ¡Di algo! 👋</p>`;
    return;
  }
  container.innerHTML = mensajes.map(m => renderMensaje(m)).join("");
  container.scrollTop = container.scrollHeight;
}

function renderMensaje(msg) {
  const esPropio = STATE.usuario && msg.usuario_id === STATE.usuario.id;
  return `
  <div class="chat-msg ${esPropio ? "own" : ""}">
    <img src="${msg.avatar || "/static/img/default_avatar.png"}" alt="${msg.autor}" />
    <div class="chat-msg-body">
      <div class="chat-msg-author">${esPropio ? "Tú" : msg.autor} · ${msg.timestamp}</div>
      <div class="chat-msg-text">${escapeHtml(msg.texto)}</div>
    </div>
  </div>`;
}

function suscribirSSE(salaId) {
  // Cerrar SSE anterior si existe
  if (STATE.chatSSE) {
    STATE.chatSSE.close();
    STATE.chatSSE = null;
  }

  const container = document.getElementById("chat-messages");
  const lastMsg = container.querySelectorAll(".chat-msg");
  const ultimoId = lastMsg.length > 0 ? Date.now() : 0;

  const es = new EventSource(`/api/chat/stream/${salaId}?desde=${ultimoId}`);
  STATE.chatSSE = es;

  es.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    const el = document.createElement("div");
    el.innerHTML = renderMensaje(msg);
    container.appendChild(el.firstElementChild);
    container.scrollTop = container.scrollHeight;

    // Quitar el placeholder vacío si existe
    const placeholder = container.querySelector("p");
    if (placeholder) placeholder.remove();
  };

  es.onerror = () => {
    // Reconectar automáticamente después de 3s
    es.close();
    setTimeout(() => {
      if (document.getElementById("section-chat").classList.contains("active")) {
        suscribirSSE(salaId);
      }
    }, 3000);
  };
}

// Cambiar sala
document.querySelectorAll(".room-item").forEach(room => {
  room.addEventListener("click", () => {
    document.querySelectorAll(".room-item").forEach(r => r.classList.remove("active"));
    room.classList.add("active");
    STATE.salaChat = room.dataset.sala;
    document.getElementById("chat-sala-nombre").textContent = room.querySelector("span").textContent;
    cargarHistorialChat(STATE.salaChat);
    suscribirSSE(STATE.salaChat);
  });
});

// Enviar mensaje
async function enviarMensaje() {
  if (!STATE.usuario) { toast("Inicia sesión para chatear.", "error"); return; }
  const input = document.getElementById("chat-input");
  const texto = input.value.trim();
  if (!texto) return;

  const [, err] = await apiFetch(`/api/chat/mensajes/${STATE.salaChat}`, {
    method: "POST", body: { texto },
  });

  if (err) { toast("Error al enviar mensaje.", "error"); return; }
  input.value = "";
}

document.getElementById("btn-send-msg").addEventListener("click", enviarMensaje);
document.getElementById("chat-input").addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviarMensaje(); }
});

// Videollamada Jitsi
document.getElementById("btn-videollamada").addEventListener("click", async () => {
  if (!STATE.usuario) {
    toast("Inicia sesión para iniciar una videollamada.", "error");
    return;
  }

  const salaId = `${STATE.salaChat}-${Date.now()}`;
  const [data, err] = await apiFetch(`/api/chat/videollamada/${salaId}`);

  if (err) { toast("Error al obtener sala Jitsi.", "error"); return; }

  const jitsiContainer = document.getElementById("jitsi-container");
  const jitsiIframe = document.getElementById("jitsi-iframe");

  // Cargar Jitsi en el iframe
  jitsiIframe.src = data.url;
  jitsiContainer.style.display = "block";
  jitsiContainer.scrollIntoView({ behavior: "smooth" });

  toast(`Videollamada iniciada. Sala: ${data.room}`, "success");

  // Anunciar en el chat
  await apiFetch(`/api/chat/mensajes/${STATE.salaChat}`, {
    method: "POST",
    body: { texto: `📹 Invitación a videollamada: ${data.url}` },
  });
});

document.getElementById("btn-close-jitsi").addEventListener("click", () => {
  document.getElementById("jitsi-iframe").src = "";
  document.getElementById("jitsi-container").style.display = "none";
});

/* ═══════════════════════════════════════════════════════════
   MAPA LEAFLET
════════════════════════════════════════════════════════════ */
async function iniciarMapa() {
  STATE.mapaInit = true;

  const map = L.map("mapa-leaflet", {
    center: [23.6345, -102.5528], // Centro de México
    zoom: 5,
    zoomControl: true,
  });

  // Tile oscuro (Stadia Dark)
  L.tileLayer("https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png", {
    attribution: '&copy; <a href="https://stadiamaps.com/">Stadia Maps</a>',
    maxZoom: 20,
  }).addTo(map);

  // Ícono personalizado
  const customIcon = L.divIcon({
    className: "",
    html: `<div style="
      width:32px;height:32px;
      background:linear-gradient(135deg,#00e5ff,#a259ff);
      border-radius:50% 50% 50% 0;
      transform:rotate(-45deg);
      border:2px solid rgba(255,255,255,0.3);
      box-shadow:0 4px 15px rgba(0,229,255,0.5);
    "></div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -36],
  });

  // Cargar productos con coordenadas
  const [data] = await apiFetch("/api/productos/?per_page=50");
  if (data) {
    data.productos.forEach(p => {
      if (p.lat && p.lng && (p.lat !== 0 || p.lng !== 0)) {
        const marker = L.marker([p.lat, p.lng], { icon: customIcon }).addTo(map);
        marker.bindPopup(`
          <div style="font-family:'DM Sans',sans-serif;min-width:200px;">
            <img src="${p.imagen}" alt="${p.nombre}"
              style="width:100%;height:120px;object-fit:cover;border-radius:6px;margin-bottom:8px;" />
            <strong style="font-size:0.95rem;">${p.nombre}</strong><br/>
            <span style="color:#00e5ff;font-weight:700;font-size:1.1rem;">${fmtUSD(p.precio)}</span><br/>
            <small style="color:#888;">${p.ubicacion}</small><br/>
            <small>Stock: ${p.stock} unidades</small><br/>
            <button onclick="agregarAlCarrito(${p.id})"
              style="margin-top:8px;background:linear-gradient(135deg,#00e5ff,#a259ff);
              border:none;color:#080b14;font-weight:700;padding:6px 14px;
              border-radius:999px;cursor:pointer;font-size:0.8rem;">
              + Carrito
            </button>
          </div>
        `, { maxWidth: 240 });
      }
    });
  }
}

/* ═══════════════════════════════════════════════════════════
   MODAL CREAR PRODUCTO
════════════════════════════════════════════════════════════ */
document.getElementById("btn-nuevo-producto").addEventListener("click", () => {
  document.getElementById("modal-producto").style.display = "flex";
});
document.getElementById("btn-close-producto").addEventListener("click", () => {
  document.getElementById("modal-producto").style.display = "none";
});
document.getElementById("modal-producto").addEventListener("click", e => {
  if (e.target === document.getElementById("modal-producto"))
    document.getElementById("modal-producto").style.display = "none";
});

document.getElementById("btn-guardar-producto").addEventListener("click", async () => {
  if (!STATE.usuario) { toast("Inicia sesión primero.", "error"); return; }

  const errEl = document.getElementById("prod-error");
  const payload = {
    nombre: document.getElementById("prod-nombre").value.trim(),
    precio: parseFloat(document.getElementById("prod-precio").value),
    stock: parseInt(document.getElementById("prod-stock").value) || 0,
    categoria: document.getElementById("prod-categoria").value,
    descripcion: document.getElementById("prod-descripcion").value.trim(),
    imagen: document.getElementById("prod-imagen").value.trim() || "/static/img/default_product.png",
    ubicacion: document.getElementById("prod-ubicacion").value.trim(),
  };

  if (!payload.nombre || isNaN(payload.precio)) {
    errEl.textContent = "Nombre y precio son obligatorios.";
    errEl.style.display = "block";
    return;
  }

  const [data, err] = await apiFetch("/api/productos/", { method: "POST", body: payload });
  if (err) { errEl.textContent = err; errEl.style.display = "block"; return; }

  document.getElementById("modal-producto").style.display = "none";
  toast(`Producto "${data.nombre}" publicado con éxito!`, "success");
  // Reset form
  ["prod-nombre","prod-precio","prod-stock","prod-descripcion","prod-imagen","prod-ubicacion"]
    .forEach(id => document.getElementById(id).value = "");
  errEl.style.display = "none";
  cargarProductos();
});

/* ═══════════════════════════════════════════════════════════
   HELPERS
════════════════════════════════════════════════════════════ */
function escapeHtml(str) {
  const div = document.createElement("div");
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

/* ═══════════════════════════════════════════════════════════
   INIT — Arranque de la aplicación
════════════════════════════════════════════════════════════ */
(async function init() {
  await verificarSesion();
  cargarFeed();
  cargarDestacados();
  cargarStats();
  // Pre-cargar productos en background para la tienda
  setTimeout(() => {
    if (!document.getElementById("section-tienda").classList.contains("active")) {
      // No cargar todavía, se cargará al navegar
    }
  }, 500);
})();

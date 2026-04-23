# NEXUS — Marketplace Social Inteligente
## Guía de Instalación Paso a Paso

---

### PASO 1 — Clonar / Descargar el proyecto

```bash
# Sitúate en el directorio donde quieras el proyecto
cd ~/proyectos
# Copia la carpeta marketplace aquí
```

---

### PASO 2 — Crear el entorno virtual

```bash
cd marketplace

# Crear entorno virtual (Python 3.10+)
python -m venv venv

# Activar en macOS/Linux
source venv/bin/activate

# Activar en Windows (CMD)
venv\Scripts\activate.bat

# Activar en Windows (PowerShell)
venv\Scripts\Activate.ps1
```

---

### PASO 3 — Instalar dependencias

```bash
pip install --upgrade pip
pip install -r requirements.txt
```

---

### PASO 4 — Variables de entorno (opcional para producción)

```bash
# Linux/macOS
export SECRET_KEY="cambia-esto-a-algo-seguro-en-prod"
export PAYPAL_CLIENT_ID="tu-client-id-de-paypal"

# Windows PowerShell
$env:SECRET_KEY="cambia-esto-a-algo-seguro-en-prod"
$env:PAYPAL_CLIENT_ID="tu-client-id-de-paypal"
```

> Para desarrollo, los valores por defecto del código funcionan sin configurar nada.

---

### PASO 5 — Ejecutar la aplicación

```bash
python app.py
```

La aplicación arrancará en: **http://127.0.0.1:5000**

Al iniciar por primera vez:
- Se crea automáticamente `marketplace.db` (SQLite)
- Se cargan datos de demostración (admin + 6 productos)

**Usuario de prueba:**
- Email: `admin@marketplace.com`
- Contraseña: `admin123`

---

### ESTRUCTURA DE ARCHIVOS

```
marketplace/
├── app.py                  ← Punto de entrada + application factory
├── extensions.py           ← Bcrypt + LoginManager (evita imports circulares)
├── requirements.txt
├── marketplace.db          ← Se crea al ejecutar (SQLite)
│
├── models/
│   ├── __init__.py         ← Exporta todos los modelos
│   ├── base.py             ← Instancia de db = SQLAlchemy()
│   ├── usuario.py          ← Modelo Usuario (id, nombre, email, rol...)
│   ├── producto.py         ← Modelo Producto + lógica de stock
│   ├── publicacion.py      ← Feed social
│   ├── comentario.py       ← Comentarios del feed
│   └── orden.py            ← Orden + OrdenItem con reducción de stock
│
├── routes/
│   ├── __init__.py         ← Importa y expone todos los blueprints
│   ├── auth.py             ← /auth/login, /auth/registro, /auth/logout
│   ├── productos.py        ← GET/POST/PUT/DELETE /api/productos/
│   ├── publicaciones.py    ← CRUD feed + likes + comentarios
│   ├── ordenes.py          ← POST /api/ordenes/ → reduce stock automáticamente
│   ├── usuarios.py         ← CRUD usuarios (admin) + perfil
│   └── chat.py             ← Mensajes SSE + Jitsi videollamada
│
├── templates/
│   └── index.html          ← SPA principal (toda la UI)
│
└── static/
    ├── css/
    │   └── main.css        ← Dark mode · Glassmorphism · Animaciones
    ├── js/
    │   └── script.js       ← Fetch API · Carrito · Chat SSE · Mapa · PayPal
    └── img/
        ├── default_avatar.png    ← (añadir manualmente)
        └── default_product.png   ← (añadir manualmente)
```

---

### API ENDPOINTS

#### Auth
| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | /auth/registro | Crear cuenta |
| POST | /auth/login | Iniciar sesión |
| POST | /auth/logout | Cerrar sesión |
| GET | /auth/me | Usuario actual |
| GET | /auth/status | ¿Hay sesión? |

#### Productos
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | /api/productos/ | Listar (filtros: categoria, destacado, q, page) |
| GET | /api/productos/:id | Obtener uno |
| POST | /api/productos/ | Crear (auth) |
| PUT | /api/productos/:id | Editar (auth, dueño/admin) |
| DELETE | /api/productos/:id | Eliminar (auth, dueño/admin) |
| GET | /api/productos/:id/stock | Verificar stock disponible |

#### Publicaciones
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | /api/publicaciones/ | Feed paginado |
| POST | /api/publicaciones/ | Publicar (auth) |
| DELETE | /api/publicaciones/:id | Eliminar (auth) |
| POST | /api/publicaciones/:id/like | Dar like (auth) |
| GET | /api/publicaciones/:id/comentarios | Ver comentarios |
| POST | /api/publicaciones/:id/comentarios | Comentar (auth) |

#### Órdenes (con reducción de stock automática)
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | /api/ordenes/ | Mis órdenes (auth) |
| POST | /api/ordenes/ | Crear orden + reducir stock (auth) |
| GET | /api/ordenes/:id | Detalle de orden |
| PUT | /api/ordenes/:id/estado | Cambiar estado (admin) |

#### Chat + Videollamada
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | /api/chat/mensajes/:sala | Historial de sala |
| POST | /api/chat/mensajes/:sala | Enviar mensaje (auth) |
| GET | /api/chat/stream/:sala | SSE stream de mensajes en tiempo real |
| GET | /api/chat/videollamada/:sala | URL Jitsi para videollamada |

---

### TECNOLOGÍAS USADAS

**Backend:**
- Flask 3.0 + Blueprints
- SQLAlchemy 2.0 + SQLite
- Flask-Login (sesiones seguras)
- Flask-Bcrypt (hash de contraseñas)
- Server-Sent Events (chat tiempo real)

**Frontend:**
- HTML5 + CSS3 (Flexbox/Grid)
- JavaScript Vanilla (sin frameworks)
- Fetch API para todas las peticiones
- Leaflet.js (mapa interactivo)
- PayPal SDK (checkout)
- Jitsi Meet API (videollamadas)
- Glassmorphism + Dark Mode

---

### PERSONALIZAR PAYPAL

1. Ve a https://developer.paypal.com
2. Crea una app en Sandbox
3. Copia el "Client ID"
4. Configura: `export PAYPAL_CLIENT_ID="tu-client-id"`

Para producción cambia la URL del SDK en `index.html`:
```html
<!-- Sandbox (pruebas) -->
<script src="https://www.paypal.com/sdk/js?client-id=sb&currency=USD">

<!-- Producción -->
<script src="https://www.paypal.com/sdk/js?client-id=TU_CLIENT_ID_REAL&currency=USD">
```

---

### DESPLIEGUE EN PRODUCCIÓN

```bash
pip install gunicorn

# Arrancar con gunicorn (4 workers)
gunicorn -w 4 -b 0.0.0.0:8000 "app:create_app()"
```

> Para SSE (chat en tiempo real) en producción se recomienda:
> - Usar **gevent** o **eventlet** como worker de gunicorn
> - O migrar a **Flask-SocketIO** con Redis

```bash
pip install gevent
gunicorn -w 1 -k gevent -b 0.0.0.0:8000 "app:create_app()"
```

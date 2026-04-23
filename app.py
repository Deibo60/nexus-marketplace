# app.py — Punto de entrada principal del Marketplace Social Inteligente
import os
from flask import Flask, render_template, jsonify
from models import db, Usuario
from extensions import bcrypt, login_manager
from routes import (
    auth_bp, productos_bp, publicaciones_bp,
    ordenes_bp, usuarios_bp, chat_bp
)


def create_app(config=None):
    """Application Factory Pattern."""
    app = Flask(__name__)

    # ── Configuración ────────────────────────────────────────────────────────
    app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "dev-secret-key-cambiar-en-prod")
    app.config["SQLALCHEMY_DATABASE_URI"] = os.environ.get(
        "DATABASE_URL", "sqlite:///marketplace.db"
    )
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
    app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024  # 16 MB uploads
    app.config["PAYPAL_CLIENT_ID"] = os.environ.get(
        "PAYPAL_CLIENT_ID", "sb"  # 'sb' = sandbox de pruebas
    )

    if config:
        app.config.update(config)

    # ── Inicializar extensiones ───────────────────────────────────────────────
    db.init_app(app)
    bcrypt.init_app(app)
    login_manager.init_app(app)

    # ── User loader para Flask-Login ──────────────────────────────────────────
    @login_manager.user_loader
    def load_user(user_id):
        return Usuario.query.get(int(user_id))

    # ── Registrar Blueprints ──────────────────────────────────────────────────
    app.register_blueprint(auth_bp)
    app.register_blueprint(productos_bp)
    app.register_blueprint(publicaciones_bp)
    app.register_blueprint(ordenes_bp)
    app.register_blueprint(usuarios_bp)
    app.register_blueprint(chat_bp)

    # ── Rutas de páginas HTML ─────────────────────────────────────────────────
    @app.route("/")
    def index():
        return render_template("index.html",
                               paypal_client_id=app.config["PAYPAL_CLIENT_ID"])

    @app.route("/config/paypal")
    def paypal_config():
        """El frontend obtiene el Client ID de PayPal de forma segura."""
        return jsonify({"client_id": app.config["PAYPAL_CLIENT_ID"]})

    # ── Manejo de errores JSON ────────────────────────────────────────────────
    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"error": "Recurso no encontrado"}), 404

    @app.errorhandler(500)
    def server_error(e):
        return jsonify({"error": "Error interno del servidor"}), 500

    return app


def seed_data(app):
    """Carga datos de ejemplo para desarrollo."""
    with app.app_context():
        # Usuario admin
        if not Usuario.query.filter_by(email="admin@marketplace.com").first():
            from extensions import bcrypt as _bcrypt
            from models import Producto, Publicacion

            admin = Usuario(
                nombre="Admin",
                email="admin@marketplace.com",
                password=_bcrypt.generate_password_hash("admin123").decode("utf-8"),
                rol="admin",
            )
            db.session.add(admin)
            db.session.flush()

            # Productos de ejemplo
            productos_demo = [
                dict(nombre="Cámara Mirrorless Sony A7", precio=1299.99, stock=5,
                     descripcion="Full-frame 33MP. Perfecta para fotografía profesional.",
                     categoria="Electrónica", destacado=True,
                     imagen="https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=500",
                     lat=20.92, lng=-100.74, ubicacion="San Miguel de Allende, GTO",
                     usuario_id=admin.id),
                dict(nombre="Drone DJI Mini 4 Pro", precio=759.00, stock=3,
                     descripcion="4K/60fps con obstacle sensing avanzado.",
                     categoria="Electrónica", destacado=True,
                     imagen="https://images.unsplash.com/photo-1579829366248-204fe8413f31?w=500",
                     lat=20.91, lng=-100.75, ubicacion="San Miguel de Allende, GTO",
                     usuario_id=admin.id),
                dict(nombre="MacBook Pro M3 14\"", precio=1999.00, stock=2,
                     descripcion="Chip M3 Pro, 18GB RAM, 512GB SSD.",
                     categoria="Computadoras", destacado=True,
                     imagen="https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=500",
                     lat=20.93, lng=-100.73, ubicacion="Querétaro, QRO",
                     usuario_id=admin.id),
                dict(nombre="Auriculares Sony WH-1000XM5", precio=349.99, stock=8,
                     descripcion="ANC líder del mercado, 30h de batería.",
                     categoria="Audio", destacado=False,
                     imagen="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=500",
                     lat=19.43, lng=-99.13, ubicacion="Ciudad de México",
                     usuario_id=admin.id),
                dict(nombre="iPad Pro 12.9\" M2", precio=1099.00, stock=4,
                     descripcion="Pantalla Liquid Retina XDR, chip M2.",
                     categoria="Tablets", destacado=True,
                     imagen="https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=500",
                     lat=20.67, lng=-103.35, ubicacion="Guadalajara, JAL",
                     usuario_id=admin.id),
                dict(nombre="Monitor LG UltraWide 34\"", precio=499.00, stock=6,
                     descripcion="IPS, 144Hz, 1ms, HDR10.",
                     categoria="Periféricos", destacado=False,
                     imagen="https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=500",
                     lat=25.68, lng=-100.32, ubicacion="Monterrey, NL",
                     usuario_id=admin.id),
            ]

            for p_data in productos_demo:
                p = Producto(**p_data)
                db.session.add(p)

            # Publicaciones del feed
            pubs_demo = [
                "¡Acabo de publicar una Cámara Sony increíble! Perfecta para content creators 📸✨",
                "Nuevo stock de Drones DJI disponible. Envío a todo México 🚁",
                "¿Buscas el mejor setup para home office? Tenemos todo lo que necesitas 💻",
            ]
            for contenido in pubs_demo:
                pub = Publicacion(contenido=contenido, usuario_id=admin.id)
                db.session.add(pub)

            db.session.commit()
            print("✅ Datos de ejemplo cargados correctamente.")


if __name__ == "__main__":
    app = create_app()

    with app.app_context():
        db.create_all()
        seed_data(app)

    app.run(debug=True, port=5000)

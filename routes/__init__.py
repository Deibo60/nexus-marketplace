# routes/__init__.py — Registra todos los Blueprints
from .auth import auth_bp
from .productos import productos_bp
from .publicaciones import publicaciones_bp
from .ordenes import ordenes_bp
from .usuarios import usuarios_bp
from .chat import chat_bp

__all__ = [
    "auth_bp", "productos_bp", "publicaciones_bp",
    "ordenes_bp", "usuarios_bp", "chat_bp"
]

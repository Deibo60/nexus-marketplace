# models/__init__.py — Exporta todos los modelos
from .base import db
from .usuario import Usuario
from .producto import Producto
from .publicacion import Publicacion
from .comentario import Comentario
from .orden import Orden, OrdenItem

__all__ = ["db", "Usuario", "Producto", "Publicacion", "Comentario", "Orden", "OrdenItem"]

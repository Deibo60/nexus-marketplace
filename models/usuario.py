# models/usuario.py — Modelo de Usuario con Flask-Login
from .base import db
from flask_login import UserMixin
from datetime import datetime


class Usuario(UserMixin, db.Model):
    """
    Modelo principal de usuario.
    Roles: 'admin' | 'user' | 'invitado'
    """
    __tablename__ = "usuarios"

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=False)
    password = db.Column(db.String(256), nullable=False)
    rol = db.Column(db.String(20), default="user", nullable=False)
    avatar = db.Column(db.String(300), default="/static/img/default_avatar.png")
    bio = db.Column(db.Text, default="")
    fecha_registro = db.Column(db.DateTime, default=datetime.utcnow)
    activo = db.Column(db.Boolean, default=True)

    # Relaciones
    publicaciones = db.relationship("Publicacion", backref="autor", lazy="dynamic",
                                    cascade="all, delete-orphan")
    comentarios = db.relationship("Comentario", backref="autor", lazy="dynamic",
                                  cascade="all, delete-orphan")
    ordenes = db.relationship("Orden", backref="cliente", lazy="dynamic",
                              cascade="all, delete-orphan")
    productos = db.relationship("Producto", backref="vendedor", lazy="dynamic",
                                cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "nombre": self.nombre,
            "email": self.email,
            "rol": self.rol,
            "avatar": self.avatar,
            "bio": self.bio,
            "fecha_registro": self.fecha_registro.isoformat(),
        }

    def __repr__(self):
        return f"<Usuario {self.nombre} [{self.rol}]>"

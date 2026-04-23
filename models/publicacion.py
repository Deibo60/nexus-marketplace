# models/publicacion.py — Feed social
from .base import db
from datetime import datetime


class Publicacion(db.Model):
    __tablename__ = "publicaciones"

    id = db.Column(db.Integer, primary_key=True)
    contenido = db.Column(db.Text, nullable=False)
    imagen = db.Column(db.String(500), default=None)
    likes = db.Column(db.Integer, default=0)
    fecha = db.Column(db.DateTime, default=datetime.utcnow)

    # FK autor
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id"), nullable=False)

    # Relación comentarios
    comentarios = db.relationship("Comentario", backref="publicacion", lazy="dynamic",
                                  cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "contenido": self.contenido,
            "imagen": self.imagen,
            "likes": self.likes,
            "fecha": self.fecha.isoformat(),
            "usuario_id": self.usuario_id,
            "autor": self.autor.nombre if self.autor else "Anónimo",
            "avatar": self.autor.avatar if self.autor else "/static/img/default_avatar.png",
            "comentarios_count": self.comentarios.count(),
        }

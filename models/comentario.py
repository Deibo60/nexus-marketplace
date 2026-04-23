# models/comentario.py
from .base import db
from datetime import datetime


class Comentario(db.Model):
    __tablename__ = "comentarios"

    id = db.Column(db.Integer, primary_key=True)
    contenido = db.Column(db.Text, nullable=False)
    fecha = db.Column(db.DateTime, default=datetime.utcnow)

    # FKs
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id"), nullable=False)
    publicacion_id = db.Column(db.Integer, db.ForeignKey("publicaciones.id"), nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "contenido": self.contenido,
            "fecha": self.fecha.isoformat(),
            "usuario_id": self.usuario_id,
            "autor": self.autor.nombre if self.autor else "Anónimo",
            "avatar": self.autor.avatar if self.autor else "/static/img/default_avatar.png",
        }

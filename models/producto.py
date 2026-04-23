# models/producto.py — Modelo de Producto con control de stock
from .base import db
from datetime import datetime


class Producto(db.Model):
    """
    Modelo de producto del marketplace.
    El stock se decremente automáticamente al confirmar una compra.
    """
    __tablename__ = "productos"

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(200), nullable=False)
    descripcion = db.Column(db.Text, default="")
    precio = db.Column(db.Float, nullable=False)
    stock = db.Column(db.Integer, default=0, nullable=False)
    imagen = db.Column(db.String(500), default="/static/img/default_product.png")
    ubicacion = db.Column(db.String(300), default="")
    lat = db.Column(db.Float, default=0.0)   # Para el mapa Leaflet
    lng = db.Column(db.Float, default=0.0)
    categoria = db.Column(db.String(100), default="General")
    destacado = db.Column(db.Boolean, default=False)
    fecha_creacion = db.Column(db.DateTime, default=datetime.utcnow)

    # FK vendedor
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id"), nullable=False)

    # Relación con items de orden
    items_orden = db.relationship("OrdenItem", backref="producto", lazy="dynamic")

    def tiene_stock(self, cantidad=1):
        """Verifica si hay suficiente stock antes de comprar."""
        return self.stock >= cantidad

    def reducir_stock(self, cantidad=1):
        """
        Reduce el stock. Lanza ValueError si no hay suficiente.
        Se llama dentro de una transacción al crear una Orden.
        """
        if not self.tiene_stock(cantidad):
            raise ValueError(
                f"Stock insuficiente para '{self.nombre}'. "
                f"Disponible: {self.stock}, solicitado: {cantidad}"
            )
        self.stock -= cantidad

    def to_dict(self):
        return {
            "id": self.id,
            "nombre": self.nombre,
            "descripcion": self.descripcion,
            "precio": self.precio,
            "stock": self.stock,
            "imagen": self.imagen,
            "ubicacion": self.ubicacion,
            "lat": self.lat,
            "lng": self.lng,
            "categoria": self.categoria,
            "destacado": self.destacado,
            "usuario_id": self.usuario_id,
            "vendedor": self.vendedor.nombre if self.vendedor else None,
            "fecha_creacion": self.fecha_creacion.isoformat(),
        }

    def __repr__(self):
        return f"<Producto {self.nombre} | Stock: {self.stock}>"

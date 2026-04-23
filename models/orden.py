# models/orden.py — Orden de compra con reducción automática de stock
from .base import db
from datetime import datetime


class Orden(db.Model):
    """
    Representa una compra completada.
    Al instanciar con items, el stock de cada Producto se reduce automáticamente.
    """
    __tablename__ = "ordenes"

    id = db.Column(db.Integer, primary_key=True)
    total = db.Column(db.Float, nullable=False, default=0.0)
    estado = db.Column(db.String(50), default="pendiente")  # pendiente|pagada|enviada|cancelada
    fecha = db.Column(db.DateTime, default=datetime.utcnow)
    paypal_order_id = db.Column(db.String(200), default=None)  # ID de PayPal

    # FK cliente
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuarios.id"), nullable=False)

    # Relación items
    items = db.relationship("OrdenItem", backref="orden", lazy="joined",
                            cascade="all, delete-orphan")

    @classmethod
    def crear_desde_carrito(cls, usuario_id, items_carrito):
        """
        items_carrito: lista de dicts {producto_id, cantidad}
        Valida stock, reduce inventario y crea la orden en una sola transacción.
        Lanza ValueError si algún producto no tiene stock suficiente.
        """
        from .producto import Producto  # import local para evitar circular

        orden = cls(usuario_id=usuario_id, total=0.0)
        total_acumulado = 0.0

        for item in items_carrito:
            producto = Producto.query.get(item["producto_id"])
            if not producto:
                raise ValueError(f"Producto {item['producto_id']} no existe.")

            cantidad = int(item.get("cantidad", 1))
            # ← Aquí se reduce el stock automáticamente
            producto.reducir_stock(cantidad)

            subtotal = producto.precio * cantidad
            total_acumulado += subtotal

            orden_item = OrdenItem(
                producto_id=producto.id,
                cantidad=cantidad,
                precio_unitario=producto.precio,
                subtotal=subtotal,
            )
            orden.items.append(orden_item)

        orden.total = round(total_acumulado, 2)
        return orden

    def to_dict(self):
        return {
            "id": self.id,
            "total": self.total,
            "estado": self.estado,
            "fecha": self.fecha.isoformat(),
            "usuario_id": self.usuario_id,
            "paypal_order_id": self.paypal_order_id,
            "items": [i.to_dict() for i in self.items],
        }


class OrdenItem(db.Model):
    """Línea de detalle dentro de una Orden."""
    __tablename__ = "orden_items"

    id = db.Column(db.Integer, primary_key=True)
    cantidad = db.Column(db.Integer, nullable=False, default=1)
    precio_unitario = db.Column(db.Float, nullable=False)
    subtotal = db.Column(db.Float, nullable=False)

    # FKs
    orden_id = db.Column(db.Integer, db.ForeignKey("ordenes.id"), nullable=False)
    producto_id = db.Column(db.Integer, db.ForeignKey("productos.id"), nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "producto_id": self.producto_id,
            "nombre_producto": self.producto.nombre if self.producto else "N/A",
            "imagen_producto": self.producto.imagen if self.producto else "",
            "cantidad": self.cantidad,
            "precio_unitario": self.precio_unitario,
            "subtotal": self.subtotal,
        }

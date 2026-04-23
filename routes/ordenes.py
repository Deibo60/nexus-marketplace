# routes/ordenes.py — Checkout con reducción de stock automática
from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from models import db, Orden

ordenes_bp = Blueprint("ordenes", __name__, url_prefix="/api/ordenes")


@ordenes_bp.route("/", methods=["GET"])
@login_required
def mis_ordenes():
    ordenes = Orden.query.filter_by(usuario_id=current_user.id)\
                         .order_by(Orden.fecha.desc()).all()
    return jsonify([o.to_dict() for o in ordenes])


@ordenes_bp.route("/", methods=["POST"])
@login_required
def crear_orden():
    """
    Body JSON:
    {
      "items": [{"producto_id": 1, "cantidad": 2}, ...],
      "paypal_order_id": "PAYPAL-XXX"   (opcional)
    }
    El stock se reduce automáticamente dentro de Orden.crear_desde_carrito().
    """
    data = request.get_json()
    items = data.get("items", [])
    if not items:
        return jsonify({"error": "El carrito está vacío"}), 400

    try:
        orden = Orden.crear_desde_carrito(
            usuario_id=current_user.id,
            items_carrito=items,
        )
        orden.estado = "pagada" if data.get("paypal_order_id") else "pendiente"
        if data.get("paypal_order_id"):
            orden.paypal_order_id = data["paypal_order_id"]

        db.session.add(orden)
        db.session.commit()
        return jsonify(orden.to_dict()), 201

    except ValueError as e:
        db.session.rollback()
        return jsonify({"error": str(e)}), 409


@ordenes_bp.route("/<int:orden_id>", methods=["GET"])
@login_required
def obtener(orden_id):
    orden = Orden.query.get_or_404(orden_id)
    if orden.usuario_id != current_user.id and current_user.rol != "admin":
        return jsonify({"error": "Sin permisos"}), 403
    return jsonify(orden.to_dict())


@ordenes_bp.route("/<int:orden_id>/estado", methods=["PUT"])
@login_required
def actualizar_estado(orden_id):
    """Solo admins pueden cambiar el estado manualmente."""
    if current_user.rol != "admin":
        return jsonify({"error": "Solo admins"}), 403
    orden = Orden.query.get_or_404(orden_id)
    data = request.get_json()
    orden.estado = data.get("estado", orden.estado)
    db.session.commit()
    return jsonify(orden.to_dict())

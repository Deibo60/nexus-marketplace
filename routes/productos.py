# routes/productos.py — CRUD completo de productos
from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from models import db, Producto

productos_bp = Blueprint("productos", __name__, url_prefix="/api/productos")


@productos_bp.route("/", methods=["GET"])
def listar():
    """Lista productos con filtros opcionales: categoria, destacado, search."""
    query = Producto.query

    categoria = request.args.get("categoria")
    destacado = request.args.get("destacado")
    search = request.args.get("q")

    if categoria:
        query = query.filter_by(categoria=categoria)
    if destacado:
        query = query.filter_by(destacado=True)
    if search:
        query = query.filter(Producto.nombre.ilike(f"%{search}%"))

    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 12))
    productos = query.order_by(Producto.fecha_creacion.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )

    return jsonify({
        "productos": [p.to_dict() for p in productos.items],
        "total": productos.total,
        "pages": productos.pages,
        "current_page": page,
    })


@productos_bp.route("/<int:producto_id>", methods=["GET"])
def obtener(producto_id):
    producto = Producto.query.get_or_404(producto_id)
    return jsonify(producto.to_dict())


@productos_bp.route("/", methods=["POST"])
@login_required
def crear():
    data = request.get_json()
    producto = Producto(
        nombre=data["nombre"],
        descripcion=data.get("descripcion", ""),
        precio=float(data["precio"]),
        stock=int(data.get("stock", 0)),
        imagen=data.get("imagen", "/static/img/default_product.png"),
        ubicacion=data.get("ubicacion", ""),
        lat=float(data.get("lat", 0.0)),
        lng=float(data.get("lng", 0.0)),
        categoria=data.get("categoria", "General"),
        destacado=data.get("destacado", False),
        usuario_id=current_user.id,
    )
    db.session.add(producto)
    db.session.commit()
    return jsonify(producto.to_dict()), 201


@productos_bp.route("/<int:producto_id>", methods=["PUT"])
@login_required
def actualizar(producto_id):
    producto = Producto.query.get_or_404(producto_id)
    # Solo el dueño o admin puede editar
    if producto.usuario_id != current_user.id and current_user.rol != "admin":
        return jsonify({"error": "Sin permisos"}), 403

    data = request.get_json()
    for campo in ["nombre", "descripcion", "precio", "stock", "imagen",
                  "ubicacion", "lat", "lng", "categoria", "destacado"]:
        if campo in data:
            setattr(producto, campo, data[campo])

    db.session.commit()
    return jsonify(producto.to_dict())


@productos_bp.route("/<int:producto_id>", methods=["DELETE"])
@login_required
def eliminar(producto_id):
    producto = Producto.query.get_or_404(producto_id)
    if producto.usuario_id != current_user.id and current_user.rol != "admin":
        return jsonify({"error": "Sin permisos"}), 403

    db.session.delete(producto)
    db.session.commit()
    return jsonify({"mensaje": "Producto eliminado"})


@productos_bp.route("/<int:producto_id>/stock", methods=["GET"])
def verificar_stock(producto_id):
    """Endpoint de verificación de stock antes de pagar (usado por el carrito)."""
    producto = Producto.query.get_or_404(producto_id)
    cantidad = int(request.args.get("cantidad", 1))
    return jsonify({
        "disponible": producto.tiene_stock(cantidad),
        "stock_actual": producto.stock,
        "solicitado": cantidad,
    })

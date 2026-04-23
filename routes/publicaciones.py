# routes/publicaciones.py — Feed social CRUD + Comentarios
from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from models import db, Publicacion, Comentario

publicaciones_bp = Blueprint("publicaciones", __name__, url_prefix="/api/publicaciones")


@publicaciones_bp.route("/", methods=["GET"])
def listar():
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 10))
    pubs = Publicacion.query.order_by(Publicacion.fecha.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )
    return jsonify({
        "publicaciones": [p.to_dict() for p in pubs.items],
        "total": pubs.total,
        "pages": pubs.pages,
    })


@publicaciones_bp.route("/", methods=["POST"])
@login_required
def crear():
    data = request.get_json()
    pub = Publicacion(
        contenido=data["contenido"],
        imagen=data.get("imagen"),
        usuario_id=current_user.id,
    )
    db.session.add(pub)
    db.session.commit()
    return jsonify(pub.to_dict()), 201


@publicaciones_bp.route("/<int:pub_id>", methods=["DELETE"])
@login_required
def eliminar(pub_id):
    pub = Publicacion.query.get_or_404(pub_id)
    if pub.usuario_id != current_user.id and current_user.rol != "admin":
        return jsonify({"error": "Sin permisos"}), 403
    db.session.delete(pub)
    db.session.commit()
    return jsonify({"mensaje": "Publicación eliminada"})


@publicaciones_bp.route("/<int:pub_id>/like", methods=["POST"])
@login_required
def like(pub_id):
    pub = Publicacion.query.get_or_404(pub_id)
    pub.likes += 1
    db.session.commit()
    return jsonify({"likes": pub.likes})


# ── Comentarios ──────────────────────────────────────────────────────────────

@publicaciones_bp.route("/<int:pub_id>/comentarios", methods=["GET"])
def listar_comentarios(pub_id):
    pub = Publicacion.query.get_or_404(pub_id)
    return jsonify([c.to_dict() for c in pub.comentarios.order_by(Comentario.fecha.asc())])


@publicaciones_bp.route("/<int:pub_id>/comentarios", methods=["POST"])
@login_required
def crear_comentario(pub_id):
    Publicacion.query.get_or_404(pub_id)  # valida existencia
    data = request.get_json()
    comentario = Comentario(
        contenido=data["contenido"],
        usuario_id=current_user.id,
        publicacion_id=pub_id,
    )
    db.session.add(comentario)
    db.session.commit()
    return jsonify(comentario.to_dict()), 201

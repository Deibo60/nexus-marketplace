# routes/usuarios.py — CRUD de usuarios (admin) + perfil propio
from flask import Blueprint, request, jsonify
from flask_login import login_required, current_user
from models import db, Usuario
from extensions import bcrypt

usuarios_bp = Blueprint("usuarios", __name__, url_prefix="/api/usuarios")


@usuarios_bp.route("/", methods=["GET"])
@login_required
def listar():
    if current_user.rol != "admin":
        return jsonify({"error": "Solo admins"}), 403
    usuarios = Usuario.query.all()
    return jsonify([u.to_dict() for u in usuarios])


@usuarios_bp.route("/<int:uid>", methods=["GET"])
def obtener(uid):
    user = Usuario.query.get_or_404(uid)
    return jsonify(user.to_dict())


@usuarios_bp.route("/perfil", methods=["PUT"])
@login_required
def actualizar_perfil():
    data = request.get_json()
    user = current_user
    for campo in ["nombre", "bio", "avatar"]:
        if campo in data:
            setattr(user, campo, data[campo])
    if "password" in data:
        user.password = bcrypt.generate_password_hash(data["password"]).decode("utf-8")
    db.session.commit()
    return jsonify(user.to_dict())


@usuarios_bp.route("/<int:uid>", methods=["DELETE"])
@login_required
def eliminar(uid):
    if current_user.rol != "admin" and current_user.id != uid:
        return jsonify({"error": "Sin permisos"}), 403
    user = Usuario.query.get_or_404(uid)
    db.session.delete(user)
    db.session.commit()
    return jsonify({"mensaje": "Usuario eliminado"})

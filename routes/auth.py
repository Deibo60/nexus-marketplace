# routes/auth.py — Autenticación: registro, login, logout
from flask import Blueprint, request, jsonify, render_template, redirect, url_for
from flask_login import login_user, logout_user, login_required, current_user
from models import db, Usuario
from extensions import bcrypt

auth_bp = Blueprint("auth", __name__, url_prefix="/auth")


@auth_bp.route("/registro", methods=["POST"])
def registro():
    """Crea un nuevo usuario con password hasheado."""
    data = request.get_json()
    if not data:
        return jsonify({"error": "JSON requerido"}), 400

    if Usuario.query.filter_by(email=data.get("email")).first():
        return jsonify({"error": "Email ya registrado"}), 409

    pw_hash = bcrypt.generate_password_hash(data["password"]).decode("utf-8")
    user = Usuario(
        nombre=data["nombre"],
        email=data["email"],
        password=pw_hash,
        rol=data.get("rol", "user"),
    )
    db.session.add(user)
    db.session.commit()
    login_user(user)
    return jsonify({"mensaje": "Usuario creado", "usuario": user.to_dict()}), 201


@auth_bp.route("/login", methods=["POST"])
def login():
    """Inicia sesión y devuelve datos del usuario."""
    data = request.get_json()
    user = Usuario.query.filter_by(email=data.get("email")).first()

    if not user or not bcrypt.check_password_hash(user.password, data.get("password", "")):
        return jsonify({"error": "Credenciales inválidas"}), 401

    login_user(user, remember=True)
    return jsonify({"mensaje": "Sesión iniciada", "usuario": user.to_dict()})


@auth_bp.route("/logout", methods=["POST"])
@login_required
def logout():
    logout_user()
    return jsonify({"mensaje": "Sesión cerrada"})


@auth_bp.route("/me")
@login_required
def me():
    return jsonify(current_user.to_dict())


@auth_bp.route("/status")
def status():
    """Verifica si hay sesión activa (útil para el frontend)."""
    if current_user.is_authenticated:
        return jsonify({"autenticado": True, "usuario": current_user.to_dict()})
    return jsonify({"autenticado": False})

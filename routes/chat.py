# routes/chat.py — Chat en tiempo real con Server-Sent Events (SSE)
# Para producción real usar Flask-SocketIO; aquí implementamos SSE como alternativa ligera.
import time
import json
from collections import deque
from flask import Blueprint, request, jsonify, Response, stream_with_context
from flask_login import login_required, current_user

chat_bp = Blueprint("chat", __name__, url_prefix="/api/chat")

# Cola en memoria (en producción: Redis pub/sub)
# deque con maxlen evita consumo de memoria infinito
_mensajes_globales: deque = deque(maxlen=200)
_salas: dict = {}  # sala_id -> deque de mensajes


def _sala(sala_id: str) -> deque:
    if sala_id not in _salas:
        _salas[sala_id] = deque(maxlen=100)
    return _salas[sala_id]


@chat_bp.route("/mensajes/<sala_id>", methods=["GET"])
def historial(sala_id):
    """Devuelve el historial reciente de una sala."""
    return jsonify(list(_sala(sala_id)))


@chat_bp.route("/mensajes/<sala_id>", methods=["POST"])
@login_required
def enviar(sala_id):
    """Agrega un mensaje a la sala."""
    data = request.get_json()
    mensaje = {
        "id": int(time.time() * 1000),
        "sala": sala_id,
        "usuario_id": current_user.id,
        "autor": current_user.nombre,
        "avatar": current_user.avatar,
        "texto": data.get("texto", ""),
        "timestamp": time.strftime("%H:%M:%S"),
    }
    _sala(sala_id).append(mensaje)
    return jsonify(mensaje), 201


@chat_bp.route("/stream/<sala_id>")
def stream(sala_id):
    """
    Server-Sent Events: el cliente se suscribe a este endpoint y recibe
    mensajes nuevos en tiempo real sin WebSockets.
    JavaScript: const es = new EventSource('/api/chat/stream/<sala_id>')
    """
    ultimo_id = [int(request.args.get("desde", 0))]

    @stream_with_context
    def generator():
        while True:
            sala = _sala(sala_id)
            nuevos = [m for m in sala if m["id"] > ultimo_id[0]]
            for msg in nuevos:
                ultimo_id[0] = msg["id"]
                yield f"data: {json.dumps(msg)}\n\n"
            time.sleep(1)

    return Response(generator(), mimetype="text/event-stream",
                    headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@chat_bp.route("/videollamada/<sala_id>")
@login_required
def obtener_sala_jitsi(sala_id):
    """
    Devuelve la URL de la sala Jitsi para videollamada.
    Jitsi Meet es open-source y no requiere API key.
    """
    room_name = f"marketplace-{sala_id}"
    jitsi_url = f"https://meet.jit.si/{room_name}"
    return jsonify({
        "url": jitsi_url,
        "room": room_name,
        "instrucciones": "Comparte esta URL con el otro participante para iniciar la videollamada.",
    })

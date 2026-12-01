
import os
import jwt
from datetime import datetime, timedelta, timezone

# Clave secreta para firmar el token
SECRET_KEY = os.environ["JWT_SECRET_KEY"]

# Función para generar un token JWT
def createToken(data: dict):
    payload = data.copy()

    # El token expirará después de 30 minutos
    payload["exp"] = datetime.now(timezone.utc) + timedelta(minutes=30)

    token = jwt.encode(
        payload=payload,
        key=SECRET_KEY,
        algorithm="HS256"
    )

    return token


# Función para validar un token JWT
def validateToken(token: str):
    try:
        data = jwt.decode(
            token,
            key=SECRET_KEY,
            algorithms=["HS256"]
        )
        return data

    except jwt.ExpiredSignatureError:
        return None

    except jwt.InvalidTokenError:
        return None

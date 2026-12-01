
from fastapi import FastAPI, Path, Query, HTTPException, Depends
from fastapi.responses import HTMLResponse, JSONResponse
from pydantic import BaseModel, Field
from user_jwt import createToken, validateToken
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from bd.database import Session, engine, Base
from models.movie import Movie as ModelMovie
from fastapi.encoders import jsonable_encoder
import os
import secrets
from fastapi.middleware.cors import CORSMiddleware



# Configuración de FastAPI
app = FastAPI(
    title="Aprendiendo FastApi",
    description="Una api en los primeros pasos",
    version="0.0.1"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
    "https://keyladelacruz.github.io",
    "http://localhost:5500"
],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)

# Configuración de autenticación Bearer
security = HTTPBearer()
def verificar_token(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    data = validateToken(credentials.credentials)

    if data is None:
        raise HTTPException(
            status_code=401,
            detail="Token inválido o expirado"
        )

    return data

# Creación de las tablas
Base.metadata.create_all(bind=engine)


# Modelo Pydantic de películas
class Movie(BaseModel):
    id: int
    title: str = Field(min_length=3)
    overview: str
    year: int
    rating: float
    category: str


# Modelo de usuarios
class User(BaseModel):
    email: str
    password: str


# Página principal
@app.get("/", tags=["inicio"])
def read_root():
    return HTMLResponse("<h2>Hola mundo!</h2>")


# Obtener todas las películas desde SQLite
@app.get("/movies", tags=["Movies"])
def get_movies(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    if validateToken(credentials.credentials) is None:
        raise HTTPException(
            status_code=401,
            detail="Token inválido o expirado"
        )

    with Session() as db:
        data = db.query(ModelMovie).all()
        return JSONResponse(
            content=jsonable_encoder(data)
        )


# Obtener una película por ID
@app.get("/movies/{id}", tags=["Movies"], status_code=200)
def get_movie(id: int = Path(ge=1, le=100)):
    with Session() as db:
        result = db.query(ModelMovie).filter(
            ModelMovie.id == id
        ).first()

        if not result:
            raise HTTPException(
                status_code=404,
                detail="Película no encontrada"
            )

        return JSONResponse(
            content=jsonable_encoder(result)
        )


# Obtener películas por categoría
@app.get("/movies/", tags=["Movies"])
def get_movies_by_category(
    category: str = Query(min_length=3, max_length=15)
):
    with Session() as db:
        result = db.query(ModelMovie).filter(
            ModelMovie.category == category
        ).all()

        return JSONResponse(
            content=jsonable_encoder(result)
        )


# POST: Registrar una película
@app.post("/movies", tags=["Movies"], status_code=201,
          dependencies=[Depends(verificar_token)])
def create_movie(movie: Movie):
    with Session() as db:
        if db.get(ModelMovie, movie.id) is not None:
            raise HTTPException(
                status_code=409,
                detail="Ya existe una película con ese ID"
            )

        newMovie = ModelMovie(**movie.model_dump())
        db.add(newMovie)
        db.commit()

    return JSONResponse(
        status_code=201,
        content={
            "message": "Se ha cargado una nueva película",
            "movie": movie.model_dump()
        }
    )


# PUT: Actualizar una película en SQLite
@app.put("/movies/{id}", tags=["Movies"], status_code=200,
         dependencies=[Depends(verificar_token)])
def update_movie(id: int, movie: Movie):
    with Session() as db:
        result = db.query(ModelMovie).filter(
            ModelMovie.id == id
        ).first()

        if not result:
            raise HTTPException(
                status_code=404,
                detail="Película no encontrada"
            )

        result.title = movie.title
        result.overview = movie.overview
        result.year = movie.year
        result.rating = movie.rating
        result.category = movie.category

        db.commit()

        return JSONResponse(
            status_code=200,
            content={
                "message": "Película actualizada correctamente"
            }
        )


# DELETE: Eliminar una película de SQLite
@app.delete("/movies/{id}", tags=["Movies"], status_code=200,
            dependencies=[Depends(verificar_token)])
def delete_movie(id: int):
    with Session() as db:
        result = db.query(ModelMovie).filter(
            ModelMovie.id == id
        ).first()

        if not result:
            raise HTTPException(
                status_code=404,
                detail="Película no encontrada"
            )

        db.delete(result)
        db.commit()

        return JSONResponse(
            status_code=200,
            content={
                "message": "Película eliminada correctamente"
            }
        )


# Manejo de errores con HTTPException
@app.get("/validar-formato", tags=["Validaciones"])
def validar_formato(formato: str):
    if formato != "json":
        raise HTTPException(
            status_code=400,
            detail="Formato de datos inválido"
        )

    return {"message": "Formato válido"}


# Autenticación de usuarios con JWT
@app.post("/login", tags=["authentication"])
def login(user: User):

    if (
        user.email != os.environ["API_EMAIL"]
        or user.password != os.environ["API_PASSWORD"]
    ):
        raise HTTPException(
            status_code=401,
            detail="Correo o contraseña incorrectos"
        )

    token = createToken({
        "email": user.email
    })

    return {
        "access_token": token,
        "token_type": "bearer"
    }

# Validar token JWT
@app.get("/validar-token", tags=["authentication"])
def validar_token(token: str):
    resultado = validateToken(token)

    if resultado is None:
        raise HTTPException(
            status_code=401,
            detail="Token inválido"
        )

    return {
        "message": "Token válido",
        "data": resultado
    }


# Ruta protegida mediante JWT
@app.get("/movies-protegidas", tags=["authentication"])
def get_movies_protegidas(
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    data = validateToken(credentials.credentials)

    if data is None:
        raise HTTPException(
            status_code=401,
            detail="Token inválido o expirado"
        )

    with Session() as db:
        movies = db.query(ModelMovie).all()

        return {
            "message": "Acceso autorizado",
            "movies": jsonable_encoder(movies)
        }

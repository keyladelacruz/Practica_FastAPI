import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv

load_dotenv()

sqliteName = "movies.sqlite"
base_dir = os.path.dirname(os.path.realpath(__file__))
sqlite_fallback = f"sqlite:///{os.path.join(base_dir, sqliteName)}"

# Toma la URL de Neon si existe; si no, usa tu SQLite local
databaseUrl = os.getenv("DATABASE_URL", sqlite_fallback)

# Neon exige el prefijo postgresql://
if databaseUrl.startswith("postgres://"):
    databaseUrl = databaseUrl.replace("postgres://", "postgresql://", 1)

if databaseUrl.startswith("sqlite"):
    engine = create_engine(databaseUrl, echo=True)
else:
    engine = create_engine(databaseUrl, echo=True, pool_pre_ping=True)

Session = sessionmaker(bind=engine)

Base = declarative_base()
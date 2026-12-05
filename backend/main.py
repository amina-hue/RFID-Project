"""Point d'entrée : lance l'API et le moteur de décision MQTT."""
from dotenv import load_dotenv

load_dotenv()  # doit rester avant les imports du projet (AUTH_SECRET lu à l'import)

from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api import acces, auth, autorisations, comptes, badges, salles, statistiques, utilisateurs
from database.sqlite_db import init_schema
from services import mqtt_service
from services.auth_service import exiger_role, lecture_enseignant_ecriture_admin


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_schema()
    client = None
    try:
        client = mqtt_service.lancer(bloquant=False)
        print("Moteur de décision MQTT démarré")
    except OSError as e:
        print(f"MQTT indisponible ({e}) : l'API démarre quand même")
    yield
    if client:
        client.loop_stop()
        client.disconnect()


app = FastAPI(title="API RFID - contrôle d'accès", lifespan=lifespan)

# Autorise le tableau de bord (autre adresse/port) à appeler l'API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Connexion : la seule partie ouverte à tout le monde
app.include_router(auth.router)

# Le reste exige d'être connecté, avec le bon rôle
admin_seul = [Depends(exiger_role("admin"))]
admin_ou_enseignant = [Depends(exiger_role("admin", "enseignant"))]
lecture_enseignant = [Depends(lecture_enseignant_ecriture_admin)]  # lecture : les deux, écriture : admin

app.include_router(utilisateurs.router, dependencies=lecture_enseignant)
app.include_router(salles.router, dependencies=lecture_enseignant)
app.include_router(comptes.router, dependencies=admin_seul)
app.include_router(badges.router, dependencies=admin_seul)
app.include_router(autorisations.router, dependencies=admin_seul)
app.include_router(statistiques.router, dependencies=admin_ou_enseignant)
app.include_router(acces.router, dependencies=admin_ou_enseignant)


@app.get("/")
def racine():
    return {"message": "API RFID en ligne", "documentation": "/docs"}
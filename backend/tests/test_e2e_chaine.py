"""Bout en bout : MQTT -> décision -> réponse -> InfluxDB.
Prérequis : docker compose up -d et uvicorn main:app lancés."""
import json
import os
import socket
import time
import uuid

import paho.mqtt.client as mqtt
import pytest
from influxdb_client import InfluxDBClient

HOST = "localhost"
INFLUX_URL = os.getenv("INFLUX_URL", "http://localhost:8086")
INFLUX_TOKEN = os.getenv("INFLUX_TOKEN", "token-de-dev-123")
INFLUX_ORG = os.getenv("INFLUX_ORG", "projet")
BUCKET = os.getenv("INFLUX_BUCKET", "acces")


def broker_actif():
    try:
        socket.create_connection((HOST, 1883), timeout=1).close()
        return True
    except OSError:
        return False


pytestmark = pytest.mark.skipif(not broker_actif(), reason="Mosquitto non démarré")


def scanner(salle, payload, attente=3):
    """Publie une demande d'accès et renvoie les réponses reçues."""
    reponses = []
    c = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    c.on_message = lambda cl, u, m: reponses.append(json.loads(m.payload))
    c.connect(HOST, 1883)
    c.subscribe(f"access/{salle}/response")
    c.loop_start()
    time.sleep(0.3)
    c.publish(f"access/{salle}/request", payload)
    fin = time.time() + attente
    while not reponses and time.time() < fin:
        time.sleep(0.05)
    c.loop_stop()
    c.disconnect()
    return reponses


def raisons_influx(salle):
    q = (f'from(bucket:"{BUCKET}") |> range(start:-5m) '
         f'|> filter(fn:(r)=> r._measurement=="access_events" and r.room=="{salle}" '
         f'and r._field=="reason")')
    with InfluxDBClient(url=INFLUX_URL, token=INFLUX_TOKEN, org=INFLUX_ORG) as c:
        tables = c.query_api().query(q)
    return [r.get_value() for t in tables for r in t.records]


def salle_unique():
    return "e2e" + uuid.uuid4().hex[:6]


def test_scan_refuse_est_repondu_et_journalise():
    salle = salle_unique()
    rep = scanner(salle, json.dumps({"uid": "E2E00001"}))
    assert rep, "aucune réponse MQTT (uvicorn lancé ?)"
    assert rep[0]["granted"] is False
    time.sleep(1)
    assert raisons_influx(salle) == [rep[0]["reason"]]


@pytest.mark.parametrize("payload", ["pas du json", '{"badge":"1"}', '{"uid":""}', "[1,2,3]", '{"uid":123}'])
def test_message_invalide_refuse_sans_journal(payload):
    salle = salle_unique()
    rep = scanner(salle, payload)
    assert rep and rep[0]["reason"] == "message_invalide"
    time.sleep(1)
    assert raisons_influx(salle) == []


# ---------- Journal via l'API (nécessite un compte admin ou enseignant) ----------
import urllib.error
import urllib.request

API = os.getenv("API_URL", "http://localhost:8000")
E2E_EMAIL = os.getenv("E2E_EMAIL")
E2E_MDP = os.getenv("E2E_MDP")


def appel_api(methode, chemin, corps=None, jeton=None):
    donnees = json.dumps(corps).encode() if corps is not None else None
    req = urllib.request.Request(API + chemin, data=donnees, method=methode)
    req.add_header("Content-Type", "application/json")
    if jeton:
        req.add_header("Authorization", f"Bearer {jeton}")
    try:
        with urllib.request.urlopen(req, timeout=5) as r:
            return r.status, json.loads(r.read() or "null")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or "null")


def test_journal_refuse_sans_connexion():
    code, _ = appel_api("GET", "/statistiques/derniers-acces?limite=5&jours=1")
    assert code in (401, 403)


@pytest.mark.skipif(not (E2E_EMAIL and E2E_MDP), reason="E2E_EMAIL / E2E_MDP non définis")
def test_scan_visible_dans_le_journal_api():
    code, session = appel_api("POST", "/auth/login", {"email": E2E_EMAIL, "mot_de_passe": E2E_MDP})
    assert code == 200, f"login impossible : {session}"
    jeton = session["token"]

    salle = salle_unique()
    rep = scanner(salle, json.dumps({"uid": "E2E00002"}))
    assert rep and rep[0]["granted"] is False

    ligne = None
    for _ in range(10):                       # InfluxDB peut avoir un petit délai
        code, journal = appel_api("GET", "/statistiques/derniers-acces?limite=100&jours=1", jeton=jeton)
        assert code == 200, f"journal inaccessible : {journal}"
        ligne = next((e for e in journal if e.get("salle") == salle), None)
        if ligne:
            break
        time.sleep(0.5)

    assert ligne, "le scan n'apparaît pas dans le journal de l'API"
    assert ligne["resultat"] == "denied"
    assert ligne["raison"] == rep[0]["reason"]

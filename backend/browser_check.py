import datetime
import os
import secrets
import shutil
import socket
import subprocess
import threading
import time
from pathlib import Path

import uvicorn
from pymongo import MongoClient

os.environ["CGT_TESTING"] = "true"
os.environ["VITE_API_URL"] = "http://127.0.0.1:8001/api/v1"
from app.main import app, config

if __name__ == "__main__":
    if (
        config.db_name != "career_growth_tracker_ai_test"
        or config.mongo_uri.get_secret_value() != "mongodb://127.0.0.1:27017"
    ):
        raise RuntimeError("Unsafe browser test configuration")
    db = MongoClient(config.mongo_uri.get_secret_value())[config.db_name]
    email = secrets.token_hex(16) + "@example.com"
    if db.users.find_one({"email": email}):
        raise RuntimeError("Record conflict")
    shots = (
        Path("..") / "verification" / datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
    )
    shots.mkdir(parents=True)
    print(shots, flush=True)
    for port in (8001, 5174):
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", port))
    server = uvicorn.Server(
        uvicorn.Config(
            app, host="127.0.0.1", port=8001, access_log=False, log_level="warning"
        )
    )
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    vite = subprocess.Popen(
        [shutil.which("node"), "node_modules/vite/bin/vite.js"],
        cwd="../frontend",
        stdout=subprocess.DEVNULL,
    )
    try:
        for i in range(100):
            if server.started and socket.socket().connect_ex(("127.0.0.1", 5174)) == 0:
                break
            time.sleep(0.2)
        if not server.started or vite.poll() is not None:
            raise RuntimeError("Failed to start local servers")
        from evaluate import CASES, fixture

        sample = fixture(*CASES[0][:2])
        import base64

        result = subprocess.run(
            ["node", "tests/browser.cjs"],
            cwd="../frontend",
            env={
                **os.environ,
                "EMAIL": email,
                "PASS": secrets.token_urlsafe(20),
                "SHOTS": str(shots.resolve()),
                "FIXTURE": base64.b64encode(sample).decode(),
            },
            text=True,
            timeout=250,
        )
    finally:
        server.should_exit = True
        thread.join(6)
        vite.terminate()
        vite.wait(6)
        u = db.users.find_one({"email": email})
        if u:
            db.studio.delete_many({"owner": u["_id"]})
            db.chats.delete_many({"owner": u["_id"]})
            db.jobs.delete_many({"owner": u["_id"]})
            db.resumes.delete_many({"owner": u["_id"]})
            db.sessions.delete_many({"owner": u["_id"]})
            db.users.delete_one({"_id": u["_id"]})
            assert not db.users.find_one({"_id": u["_id"]})
        print("stopped, records cleaned")
    raise SystemExit(result.returncode)

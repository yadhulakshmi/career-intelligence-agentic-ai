import uvicorn

from app.core.config import Settings

if __name__ == "__main__":
    uvicorn.run(
        "app.main:app", host="127.0.0.1", port=Settings().port, access_log=False
    )

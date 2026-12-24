from unittest.mock import AsyncMock, MagicMock

import pytest
from httpx import ASGITransport, AsyncClient
from pymongo.errors import ConnectionFailure

from app.main import app

pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def api(monkeypatch):
    monkeypatch.setattr("app.main.prepare", AsyncMock())
    client = MagicMock()
    client.close = AsyncMock()
    ping = AsyncMock()
    client.__getitem__.return_value.command = ping
    monkeypatch.setattr("app.main.connect", lambda _: client)
    async with (
        app.router.lifespan_context(app),
        AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as session,
    ):
        yield session, ping
    client.close.assert_awaited_once()


async def test_health(api):
    session, ping = api
    assert (await session.get("/api/v1/health")).json() == {"status": "ok"}
    ping.assert_not_awaited()
    assert (await session.get("/api/v1/ready")).json() == {"status": "ready"}
    ping.assert_awaited_once_with("ping")


async def test_failure(api):
    session, ping = api
    ping.side_effect = ConnectionFailure("private")
    response = await session.get("/api/v1/ready")
    assert response.status_code == 503 and "private" not in response.text
    assert (await session.get("/api/v1/health")).status_code == 200


async def test_docs_and_error(api):
    session, _ = api
    assert "/api/v1/ready" in (await session.get("/openapi.json")).json()["paths"]
    assert (await session.get("/missing")).json()["error"]["code"] == "not_found"


async def test_cors(api):
    session, _ = api
    for origin, allowed in [
        ("http://127.0.0.1:5174", True),
        ("https://example.invalid", False),
    ]:
        response = await session.get("/api/v1/health", headers={"Origin": origin})
        assert ("access-control-allow-origin" in response.headers) == allowed

from unittest.mock import AsyncMock, MagicMock

import pytest

from app.repositories.accounts import prepare


@pytest.mark.anyio
@pytest.mark.parametrize("anyio_backend", ["asyncio"])
async def test_unexpected_collections_stop_startup(anyio_backend):
    db = MagicMock()
    db.list_collection_names = AsyncMock(return_value=["unexpected"])
    with pytest.raises(RuntimeError, match="Unexpected project collections"):
        await prepare(db)
    db.users.create_index.assert_not_called()
    db.sessions.create_index.assert_not_called()

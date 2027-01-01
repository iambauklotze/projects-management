import pytest
from channels.db import database_sync_to_async
from channels.testing import WebsocketCommunicator
from rest_framework.test import APIClient

from config.asgi import application


def _session_for(user) -> str:
    client = APIClient()
    client.force_login(user)
    return client.cookies["sessionid"].value


def _headers(session_key: str | None = None) -> list[tuple[bytes, bytes]]:
    headers = [(b"origin", b"http://localhost")]
    if session_key:
        headers.append((b"cookie", f"sessionid={session_key}".encode()))
    return headers


@pytest.mark.django_db(transaction=True)
@pytest.mark.asyncio
async def test_websocket_rejects_anonymous(project):
    communicator = WebsocketCommunicator(
        application,
        f"/ws/projects/{project.id}/",
        headers=_headers(),
    )
    connected, _ = await communicator.connect()
    assert connected is False
    await communicator.disconnect()


@pytest.mark.django_db(transaction=True)
@pytest.mark.asyncio
async def test_websocket_accepts_member(user, project):
    session_key = await database_sync_to_async(_session_for)(user)
    communicator = WebsocketCommunicator(
        application,
        f"/ws/projects/{project.id}/",
        headers=_headers(session_key),
    )
    connected, _ = await communicator.connect()
    assert connected is True
    message = await communicator.receive_json_from()
    assert message["event"] == "connected"
    await communicator.disconnect()


@pytest.mark.django_db(transaction=True)
@pytest.mark.asyncio
async def test_websocket_rejects_non_member(other_user, project):
    session_key = await database_sync_to_async(_session_for)(other_user)
    communicator = WebsocketCommunicator(
        application,
        f"/ws/projects/{project.id}/",
        headers=_headers(session_key),
    )
    connected, _ = await communicator.connect()
    assert connected is False
    await communicator.disconnect()

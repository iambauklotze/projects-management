from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer

from .permissions import user_can_access_project
from .realtime import project_group


class ProjectConsumer(AsyncJsonWebsocketConsumer):
    """Canal autenticado: só participantes do projeto recebem os eventos."""

    async def connect(self):
        user = self.scope.get("user")
        self.project_id = self.scope["url_route"]["kwargs"]["project_id"]
        allowed = await database_sync_to_async(user_can_access_project)(user, self.project_id)
        if not allowed:
            await self.close(code=4403)
            return
        self.group_name = project_group(self.project_id)
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()
        await self.send_json({"event": "connected", "payload": {"project_id": self.project_id}})

    async def disconnect(self, code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def project_event(self, event):
        await self.send_json({"event": event["event"], "payload": event["payload"]})

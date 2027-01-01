import os

# Sem DATABASE_URL, os testes usam SQLite em memória. No CI, DATABASE_URL aponta para o Postgres.
if not os.environ.get("DATABASE_URL"):
    os.environ["DATABASE_URL"] = "sqlite:///:memory:"

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from projects.models import Project

User = get_user_model()


@pytest.fixture(autouse=True)
def _local_runtime(settings):
    """Testes usam cache e canais em memória, sem depender do Redis."""
    settings.CACHES = {
        "default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}
    }
    settings.CHANNEL_LAYERS = {
        "default": {"BACKEND": "channels.layers.InMemoryChannelLayer"}
    }
    settings.LOGIN_RATE_LIMIT_ATTEMPTS = 5
    settings.LOGIN_RATE_LIMIT_WINDOW_SECONDS = 60


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    return User.objects.create_user(username="luiz", password="senha-forte-123")


@pytest.fixture
def other_user(db):
    return User.objects.create_user(username="outra", password="senha-forte-123")


@pytest.fixture
def auth_client(api_client, user):
    api_client.force_login(user)
    return api_client


@pytest.fixture
def project(user):
    return Project.objects.create(
        owner=user,
        name="TCC",
        description="Trabalho de conclusão",
        category=Project.Category.ACADEMIC,
    )

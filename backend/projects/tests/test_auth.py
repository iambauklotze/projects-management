import pytest
from django.core.cache import cache
from rest_framework.test import APIClient


@pytest.mark.django_db
def test_login_and_me(user):
    client = APIClient()
    csrf = client.get("/api/auth/csrf/")
    assert csrf.status_code == 200
    assert "csrfToken" in csrf.data

    bad = client.post("/api/auth/login/", {"username": "luiz", "password": "errada"}, format="json")
    assert bad.status_code == 400

    ok = client.post(
        "/api/auth/login/",
        {"username": "luiz", "password": "senha-forte-123"},
        format="json",
    )
    assert ok.status_code == 200
    assert ok.data["username"] == "luiz"

    me = client.get("/api/auth/me/")
    assert me.status_code == 200
    assert me.data["username"] == "luiz"


@pytest.mark.django_db
def test_login_rate_limit(user):
    cache.clear()
    client = APIClient()
    for _ in range(5):
        response = client.post(
            "/api/auth/login/",
            {"username": "luiz", "password": "errada"},
            format="json",
        )
        assert response.status_code == 400
    blocked = client.post(
        "/api/auth/login/",
        {"username": "luiz", "password": "errada"},
        format="json",
    )
    assert blocked.status_code == 429


@pytest.mark.django_db
def test_projects_require_authentication(api_client):
    response = api_client.get("/api/projects/")
    assert response.status_code in (401, 403)

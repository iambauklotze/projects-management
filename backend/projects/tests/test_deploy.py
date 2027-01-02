import os
from pathlib import Path

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from rest_framework.test import APIClient

from projects.management.commands.backup_db import rotate_backups


def test_health_endpoint_is_public():
    response = APIClient().get("/api/health/")
    assert response.status_code == 200
    assert response.data == {"status": "ok"}


def test_rotate_backups_keeps_newest(tmp_path: Path):
    for index in range(4):
        dump = tmp_path / f"magnetar-2027010{index}-000000.dump"
        dump.write_text(str(index))
        os.utime(dump, (index + 1, index + 1))
    removed = rotate_backups(tmp_path, keep=2)
    remaining = sorted(path.name for path in tmp_path.glob("magnetar-*.dump"))
    assert removed == 2
    assert len(remaining) == 2


@pytest.mark.django_db
def test_backup_db_refuses_sqlite(settings, tmp_path):
    original = settings.DATABASES["default"]["ENGINE"]
    settings.DATABASES["default"]["ENGINE"] = "django.db.backends.sqlite3"
    try:
        with pytest.raises(CommandError, match="PostgreSQL"):
            call_command("backup_db", output_dir=str(tmp_path), keep=2)
    finally:
        settings.DATABASES["default"]["ENGINE"] = original


@pytest.mark.django_db
def test_backup_db_runs_pg_dump_and_rotates(settings, tmp_path, monkeypatch):
    original = settings.DATABASES["default"]
    settings.DATABASES["default"] = {
        **original,
        "ENGINE": "django.db.backends.postgresql",
        "NAME": "magnetar",
        "USER": "magnetar",
        "PASSWORD": "segredo",
        "HOST": "127.0.0.1",
        "PORT": "5432",
    }
    old = tmp_path / "magnetar-20260101-000000.dump"
    old.write_text("antigo")
    os.utime(old, (1, 1))

    def fake_run(command, check, env, capture_output, text):
        assert command[0] == "pg_dump"
        assert "--format=custom" in command
        assert env["PGPASSWORD"] == "segredo"
        Path(command[command.index("--file") + 1]).write_text("dump")

        class Result:
            stderr = ""

        return Result()

    monkeypatch.setattr("projects.management.commands.backup_db.subprocess.run", fake_run)
    try:
        call_command("backup_db", output_dir=str(tmp_path), keep=1)
    finally:
        settings.DATABASES["default"] = original
    dumps = list(tmp_path.glob("magnetar-*.dump"))
    assert len(dumps) == 1
    assert dumps[0].read_text() == "dump"

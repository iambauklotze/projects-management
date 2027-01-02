"""Backup do PostgreSQL em formato custom, com rotação."""

import os
import subprocess
from datetime import datetime
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Gera um dump custom do PostgreSQL e mantém só os N backups mais recentes."

    def add_arguments(self, parser):
        parser.add_argument("--keep", type=int, default=30, help="Quantos dumps manter.")
        parser.add_argument(
            "--output-dir",
            default=os.environ.get("MAGNETAR_BACKUP_DIR", "/var/backups/magnetar"),
            help="Pasta onde gravar os dumps.",
        )

    def handle(self, *args, **options):
        keep = options["keep"]
        if keep < 1:
            raise CommandError("--keep precisa ser pelo menos 1.")

        database = settings.DATABASES["default"]
        if database["ENGINE"] != "django.db.backends.postgresql":
            raise CommandError("backup_db só funciona com PostgreSQL.")

        output_dir = Path(options["output_dir"])
        output_dir.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        target = output_dir / f"magnetar-{stamp}.dump"

        env = os.environ.copy()
        if database.get("PASSWORD"):
            env["PGPASSWORD"] = str(database["PASSWORD"])

        command = [
            "pg_dump",
            "--format=custom",
            "--no-owner",
            "--file",
            str(target),
            "--host",
            str(database.get("HOST") or "localhost"),
            "--port",
            str(database.get("PORT") or "5432"),
            "--username",
            str(database.get("USER") or ""),
            str(database.get("NAME") or ""),
        ]
        try:
            subprocess.run(command, check=True, env=env, capture_output=True, text=True)
        except FileNotFoundError as exc:
            raise CommandError("pg_dump não está instalado.") from exc
        except subprocess.CalledProcessError as exc:
            raise CommandError(exc.stderr.strip() or "pg_dump falhou.") from exc

        removed = rotate_backups(output_dir, keep)
        self.stdout.write(self.style.SUCCESS(f"Backup gravado em {target}"))
        if removed:
            self.stdout.write(f"Removidos {removed} backup(s) antigo(s).")


def rotate_backups(output_dir: Path, keep: int) -> int:
    dumps = sorted(output_dir.glob("magnetar-*.dump"), key=lambda path: path.stat().st_mtime, reverse=True)
    removed = 0
    for old in dumps[keep:]:
        old.unlink()
        removed += 1
    return removed

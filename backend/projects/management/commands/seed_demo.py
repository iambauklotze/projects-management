"""Cria um usuário e um projeto de TESTE para desenvolvimento local.

Só roda com DJANGO_DEBUG=true. Não use estas credenciais em produção.
"""

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from projects.models import ChecklistItem, Project, Task

DEMO_USERNAME = "teste"
DEMO_PASSWORD = "teste-nexo-123"
DEMO_EMAIL = "teste@nexo.local"
DEMO_PROJECT_NAME = "[TESTE] Projeto demo"


class Command(BaseCommand):
    help = "Cria o usuário de teste e um projeto demo. Idempotente. Apenas com DEBUG=true."

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError(
                "seed_demo só pode rodar com DJANGO_DEBUG=true. "
                "Em produção, crie o usuário real com createsuperuser."
            )

        User = get_user_model()
        user, created = User.objects.get_or_create(
            username=DEMO_USERNAME,
            defaults={
                "email": DEMO_EMAIL,
                "first_name": "TESTE",
                "is_staff": False,
                "is_superuser": False,
            },
        )
        user.email = DEMO_EMAIL
        user.first_name = "TESTE"
        user.set_password(DEMO_PASSWORD)
        user.save()
        if created:
            self.stdout.write(self.style.SUCCESS(f"Usuário de teste “{DEMO_USERNAME}” criado."))
        else:
            self.stdout.write(f"Usuário de teste “{DEMO_USERNAME}” já existia; senha redefinida.")

        project, project_created = Project.objects.get_or_create(
            owner=user,
            name=DEMO_PROJECT_NAME,
            defaults={
                "description": "Projeto de demonstração para testes locais. Pode apagar depois.",
                "category": Project.Category.PERSONAL,
                "status": Project.Status.ACTIVE,
            },
        )
        if project_created:
            self.stdout.write(self.style.SUCCESS(f"Projeto “{DEMO_PROJECT_NAME}” criado."))
        else:
            self.stdout.write(f"Projeto “{DEMO_PROJECT_NAME}” já existia.")

        columns = {column.slug: column for column in project.columns.all()}
        demo_tasks = (
            {
                "title": "Ler o README e os princípios",
                "column": "done",
                "priority": Task.Priority.MEDIUM,
                "description": "Entender o fluxo do Nexo.",
            },
            {
                "title": "Montar o quadro do projeto real",
                "column": "doing",
                "priority": Task.Priority.HIGH,
                "description": "Criar o usuário definitivo e o primeiro projeto de verdade.",
            },
            {
                "title": "Anotar a próxima entrega",
                "column": "todo",
                "priority": Task.Priority.LOW,
                "description": "Uma tarefa simples no backlog.",
            },
        )

        doing_task = None
        for index, item in enumerate(demo_tasks):
            task, task_created = Task.objects.get_or_create(
                project=project,
                title=item["title"],
                defaults={
                    "column": columns[item["column"]],
                    "priority": item["priority"],
                    "description": item["description"],
                    "owner": user,
                    "position": index,
                },
            )
            if item["column"] == "doing":
                doing_task = task
            if task_created:
                now = timezone.now()
                if item["column"] == "doing":
                    task.started_at = now
                elif item["column"] == "done":
                    task.started_at = now
                    task.completed_at = now
                task.save(update_fields=["started_at", "completed_at", "updated_at"])
                self.stdout.write(f"Tarefa “{task.title}” criada.")

        if doing_task:
            ChecklistItem.objects.get_or_create(
                task=doing_task,
                title="Trocar o usuário de teste pelo usuário real",
                defaults={"position": 0, "is_done": False},
            )

        self.stdout.write(
            self.style.WARNING(
                f"Credenciais de TESTE (somente local): {DEMO_USERNAME} / {DEMO_PASSWORD}"
            )
        )

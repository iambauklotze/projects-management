"""Cria um usuário e um projeto de TESTE para desenvolvimento local.

Só roda com DJANGO_DEBUG=true. Não use estas credenciais em produção.
"""

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from datetime import timedelta

from projects.models import ChecklistItem, Milestone, Project, Task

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

        today = timezone.localdate()
        milestone, _ = Milestone.objects.get_or_create(
            project=project,
            title="Primeira entrega útil",
            defaults={
                "description": "Marco de demonstração para a linha do tempo e o calendário.",
                "due_date": today + timedelta(days=12),
                "position": 0,
            },
        )
        milestone.due_date = today + timedelta(days=12)
        milestone.save(update_fields=["due_date", "updated_at"])

        columns = {column.slug: column for column in project.columns.all()}
        demo_tasks = (
            {
                "title": "Ler o README e os princípios",
                "column": "done",
                "priority": Task.Priority.MEDIUM,
                "description": "Entender o fluxo do Nexo.",
                "start_date": today - timedelta(days=10),
                "due_date": today - timedelta(days=4),
                "rank": 2,
            },
            {
                "title": "Montar o quadro do projeto real",
                "column": "doing",
                "priority": Task.Priority.HIGH,
                "description": "Criar o usuário definitivo e o primeiro projeto de verdade.",
                "start_date": today - timedelta(days=2),
                "due_date": today + timedelta(days=5),
                "rank": 0,
            },
            {
                "title": "Anotar a próxima entrega",
                "column": "todo",
                "priority": Task.Priority.LOW,
                "description": "Começa antes do bloqueio terminar, para mostrar o conflito na linha do tempo.",
                "start_date": today + timedelta(days=1),
                "due_date": today + timedelta(days=8),
                "rank": 1,
            },
        )

        tasks_by_title = {}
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
                    "rank": item["rank"],
                    "start_date": item["start_date"],
                    "due_date": item["due_date"],
                    "milestone": milestone,
                },
            )
            task.column = columns[item["column"]]
            task.priority = item["priority"]
            task.description = item["description"]
            task.rank = item["rank"]
            task.start_date = item["start_date"]
            task.due_date = item["due_date"]
            task.milestone = milestone
            now = timezone.now()
            if item["column"] == "doing" and task.started_at is None:
                task.started_at = now
            if item["column"] == "done":
                task.started_at = task.started_at or now
                task.completed_at = task.completed_at or now
            task.save()
            tasks_by_title[task.title] = task
            if item["column"] == "doing":
                doing_task = task
            if task_created:
                self.stdout.write(f"Tarefa “{task.title}” criada.")

        blocker = tasks_by_title["Montar o quadro do projeto real"]
        dependent = tasks_by_title["Anotar a próxima entrega"]
        dependent.blocked_by.add(blocker)

        if doing_task:
            ChecklistItem.objects.get_or_create(
                task=doing_task,
                title="Trocar o usuário de teste pelo usuário real",
                defaults={"position": 0, "is_done": False},
            )

        academic, academic_created = Project.objects.get_or_create(
            owner=user,
            name="[TESTE] TCC",
            defaults={
                "description": "Projeto acadêmico de demonstração, com prazo no calendário.",
                "category": Project.Category.ACADEMIC,
                "status": Project.Status.ACTIVE,
            },
        )
        if academic_created:
            self.stdout.write(self.style.SUCCESS("Projeto “[TESTE] TCC” criado."))
        academic_todo = academic.columns.get(slug="todo")
        academic_task, _ = Task.objects.get_or_create(
            project=academic,
            title="Entregar capítulo 1",
            defaults={
                "column": academic_todo,
                "owner": user,
                "priority": Task.Priority.URGENT,
                "start_date": today,
                "due_date": today + timedelta(days=3),
                "rank": 0,
            },
        )
        academic_task.start_date = today
        academic_task.due_date = today + timedelta(days=3)
        academic_task.save(update_fields=["start_date", "due_date", "updated_at"])
        Milestone.objects.get_or_create(
            project=academic,
            title="Qualificação",
            defaults={"due_date": today + timedelta(days=18), "position": 0},
        )

        self.stdout.write(
            self.style.WARNING(
                f"Credenciais de TESTE (somente local): {DEMO_USERNAME} / {DEMO_PASSWORD}"
            )
        )

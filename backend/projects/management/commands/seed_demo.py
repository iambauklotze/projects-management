"""Cria um usuário e um projeto de TESTE para desenvolvimento local.

Só roda com DJANGO_DEBUG=true. Não use estas credenciais em produção.
"""

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from datetime import timedelta

from projects.models import (
    ChecklistItem,
    Cycle,
    KeyResult,
    Milestone,
    Objective,
    Project,
    RetroAction,
    Retrospective,
    Risk,
    Task,
)

DEMO_USERNAME = "teste"
DEMO_PASSWORD = "teste-magnetar-123"
DEMO_EMAIL = "teste@magnetar.local"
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
                "description": "Entender o fluxo do Magnetar.",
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
        qualification, _ = Milestone.objects.get_or_create(
            project=academic,
            title="Qualificação",
            defaults={"due_date": today + timedelta(days=18), "position": 0},
        )

        objective, _ = Objective.objects.get_or_create(
            owner=user,
            title="[TESTE] Entregar com folga neste período",
            defaults={
                "description": "Meta de demonstração ligada aos dois projetos de teste.",
                "status": Objective.Status.ACTIVE,
                "start_date": today - timedelta(days=14),
                "target_date": today + timedelta(days=45),
            },
        )
        objective.linked_projects.set([project, academic])
        derived, _ = KeyResult.objects.get_or_create(
            objective=objective,
            title="Concluir as entregas ligadas",
            defaults={
                "progress_mode": KeyResult.ProgressMode.DERIVED,
                "confidence": KeyResult.Confidence.AT_RISK,
                "unit": "%",
            },
        )
        derived.progress_mode = KeyResult.ProgressMode.DERIVED
        derived.confidence = KeyResult.Confidence.AT_RISK
        derived.save()
        manual, _ = KeyResult.objects.get_or_create(
            objective=objective,
            title="Horas de escrita profunda",
            defaults={
                "unit": "h",
                "start_value": 0,
                "target_value": 20,
                "current_value": 6,
                "progress_mode": KeyResult.ProgressMode.MANUAL,
                "confidence": KeyResult.Confidence.ON_TRACK,
            },
        )
        Task.objects.filter(project=project, title="Montar o quadro do projeto real").update(
            key_result=derived
        )
        academic_task.key_result = derived
        academic_task.save(update_fields=["key_result", "updated_at"])
        qualification.key_result = derived
        qualification.save(update_fields=["key_result", "updated_at"])
        project.objective = objective
        project.save(update_fields=["objective", "updated_at"])
        academic.objective = objective
        academic.save(update_fields=["objective", "updated_at"])

        project.uses_cycles = True
        project.save(update_fields=["uses_cycles", "updated_at"])
        finished, _ = Cycle.objects.get_or_create(
            project=project,
            name="Ciclo encerrado",
            defaults={
                "goal": "Organizar o quadro",
                "starts_on": today - timedelta(days=21),
                "ends_on": today - timedelta(days=8),
                "status": Cycle.Status.CLOSED,
            },
        )
        finished.status = Cycle.Status.CLOSED
        finished.save(update_fields=["status", "updated_at"])
        active, _ = Cycle.objects.get_or_create(
            project=project,
            name="Ciclo atual",
            defaults={
                "goal": "Fechar a próxima entrega",
                "starts_on": today - timedelta(days=2),
                "ends_on": today + timedelta(days=11),
                "status": Cycle.Status.ACTIVE,
            },
        )
        Task.objects.filter(project=project, title="Ler o README e os princípios").update(cycle=finished)
        Task.objects.filter(project=project, title="Montar o quadro do projeto real").update(cycle=active)
        Task.objects.filter(project=project, title="Anotar a próxima entrega").update(cycle=active)

        risk_high, _ = Risk.objects.get_or_create(
            project=project,
            title="Revisão do orientador atrasar",
            defaults={
                "owner": user,
                "likelihood": Risk.Level.HIGH,
                "impact": Risk.Level.HIGH,
                "strategy": Risk.Strategy.MITIGATE,
                "status": Risk.Status.MITIGATING,
                "review_date": today - timedelta(days=1),
                "mitigation": "Enviar rascunho com uma semana de folga.",
            },
        )
        risk_high.likelihood = Risk.Level.HIGH
        risk_high.impact = Risk.Level.HIGH
        risk_high.review_date = today - timedelta(days=1)
        risk_high.save()
        Risk.objects.get_or_create(
            project=project,
            title="Fonte bibliográfica indisponível",
            defaults={
                "owner": user,
                "likelihood": Risk.Level.MEDIUM,
                "impact": Risk.Level.LOW,
                "strategy": Risk.Strategy.ACCEPT,
                "status": Risk.Status.OPEN,
                "review_date": today + timedelta(days=10),
            },
        )

        retro, retro_created = Retrospective.objects.get_or_create(
            project=project,
            cycle=finished,
            defaults={
                "went_well": "O quadro deixou o fluxo visível.",
                "to_improve": "A revisão começou tarde.",
                "actions": "Reservar um bloco fixo de revisão.",
                "created_by": user,
                "evidence": {
                    "completed_tasks": 1,
                    "unfinished_tasks": 0,
                    "blocked_tasks": 0,
                    "materialized_risks": 0,
                },
            },
        )
        if retro_created:
            RetroAction.objects.create(retrospective=retro, title="Reservar bloco fixo de revisão")

        self.stdout.write(
            self.style.WARNING(
                f"Credenciais de TESTE (somente local): {DEMO_USERNAME} / {DEMO_PASSWORD}"
            )
        )

"""Métricas de fluxo calculadas a partir dos timestamps reais das tarefas."""

from datetime import timedelta

from django.db.models import Avg, Count, DurationField, ExpressionWrapper, F, Q
from django.utils import timezone

from .models import Project, Task


def _avg_hours(queryset, start_field: str, end_field: str) -> float | None:
    duration = ExpressionWrapper(
        F(end_field) - F(start_field),
        output_field=DurationField(),
    )
    result = queryset.aggregate(avg=Avg(duration))["avg"]
    if result is None:
        return None
    return round(result.total_seconds() / 3600, 1)


def project_metrics(project: Project) -> dict:
    tasks = Task.objects.filter(project=project)
    total = tasks.count()
    completed = tasks.filter(completed_at__isnull=False).count()
    blocked = tasks.filter(
        Q(column__is_blocked=True)
        | Q(blocked_by__isnull=False, blocked_by__completed_at__isnull=True)
    ).distinct().count()
    in_progress = tasks.filter(started_at__isnull=False, completed_at__isnull=True).count()

    done_tasks = tasks.filter(completed_at__isnull=False)
    lead_time_hours = _avg_hours(done_tasks, "created_at", "completed_at")
    cycle_qs = done_tasks.filter(started_at__isnull=False)
    cycle_time_hours = _avg_hours(cycle_qs, "started_at", "completed_at")

    since = timezone.now() - timedelta(days=14)
    throughput_14d = done_tasks.filter(completed_at__gte=since).count()

    progress = round((completed / total) * 100, 1) if total else 0.0

    columns = []
    for column in project.columns.all():
        count = column.tasks.count()
        columns.append(
            {
                "id": column.id,
                "name": column.name,
                "slug": column.slug,
                "count": count,
                "wip_limit": column.wip_limit,
                "over_wip": bool(column.wip_limit and count > column.wip_limit),
            }
        )

    return {
        "total_tasks": total,
        "completed_tasks": completed,
        "in_progress_tasks": in_progress,
        "blocked_tasks": blocked,
        "progress_percent": progress,
        "lead_time_hours": lead_time_hours,
        "cycle_time_hours": cycle_time_hours,
        "throughput_14d": throughput_14d,
        "columns": columns,
    }

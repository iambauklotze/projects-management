"""Saúde do projeto calculada a partir de dados reais, sem relatório manual."""

from datetime import timedelta

from django.utils import timezone

from .metrics import project_metrics
from .models import KeyResult, Project
from .okr import key_result_progress, objective_progress

HEALTH_RULE = (
    "Saudável quando não há atraso, bloqueio, WIP acima do limite, conflito de agenda, "
    "marco atrasado nem resultado-chave fora do caminho. "
    "Em risco se existir qualquer um destes sinais: tarefa aberta atrasada, tarefa bloqueada, "
    "coluna acima do WIP, conflito de dependência, marco vencido, confiança em risco, "
    "risco com revisão atrasada ou exposição alta (15 ou mais). "
    "Crítico se houver 3 ou mais tarefas atrasadas, 30% ou mais das tarefas abertas atrasadas, "
    "3 ou mais bloqueadas, resultado-chave fora do caminho, marco atrasado há mais de 7 dias, "
    "risco materializado, ou 2 ou mais riscos abertos com exposição alta."
)


def _schedule_conflict(task) -> bool:
    start = task.start_date or task.due_date
    if not start:
        return False
    for blocker in task.blocked_by.all():
        if blocker.completed_at:
            continue
        blocker_end = blocker.due_date or blocker.start_date
        if blocker_end and start < blocker_end:
            return True
    return False


def project_health(project: Project) -> dict:
    today = timezone.localdate()
    metrics = project_metrics(project)
    tasks = list(
        project.tasks.select_related("column", "owner").prefetch_related("blocked_by")
    )
    open_tasks = [task for task in tasks if task.completed_at is None]
    overdue = [
        task for task in open_tasks if task.due_date and task.due_date < today
    ]
    blocked = [task for task in open_tasks if task.is_blocked]
    conflicts = [task for task in open_tasks if _schedule_conflict(task)]
    over_wip = [column for column in metrics["columns"] if column["over_wip"]]

    milestones = list(project.milestones.all())
    slipped = [
        item
        for item in milestones
        if item.due_date and item.completed_at is None and item.due_date < today
    ]
    badly_slipped = [
        item for item in slipped if item.due_date < today - timedelta(days=7)
    ]

    objective_ids = set(project.linked_objectives.values_list("id", flat=True))
    if project.objective_id:
        objective_ids.add(project.objective_id)
    key_results = list(KeyResult.objects.filter(objective_id__in=objective_ids))

    risks = list(project.risks.all())
    open_risks = [risk for risk in risks if risk.status in ("open", "mitigating")]
    overdue_reviews = [
        risk for risk in open_risks if risk.review_date and risk.review_date < today
    ]
    high_exposure = [risk for risk in open_risks if risk.exposure >= 15]
    materialized = [risk for risk in risks if risk.status == "materialized"]

    kr_off = [item for item in key_results if item.confidence == KeyResult.Confidence.OFF_TRACK]
    kr_risk = [
        item
        for item in key_results
        if item.confidence in (KeyResult.Confidence.AT_RISK, KeyResult.Confidence.OFF_TRACK)
    ]

    open_count = len(open_tasks) or 1
    overdue_ratio = len(overdue) / open_count
    reasons = []
    status = "clear"

    critical = (
        len(overdue) >= 3
        or (open_tasks and overdue_ratio >= 0.3)
        or len(blocked) >= 3
        or bool(kr_off)
        or bool(badly_slipped)
        or bool(materialized)
        or len(high_exposure) >= 2
    )
    warning = (
        bool(overdue)
        or bool(blocked)
        or bool(over_wip)
        or bool(conflicts)
        or bool(slipped)
        or bool(kr_risk)
        or bool(overdue_reviews)
        or bool(high_exposure)
    )
    if critical:
        status = "critical"
    elif warning:
        status = "at_risk"

    if overdue:
        reasons.append(f"{len(overdue)} tarefa(s) atrasada(s)")
    if blocked:
        reasons.append(f"{len(blocked)} tarefa(s) bloqueada(s)")
    if over_wip:
        reasons.append("WIP acima do limite: " + ", ".join(column["name"] for column in over_wip))
    if conflicts:
        reasons.append(f"{len(conflicts)} conflito(s) de dependência")
    if slipped:
        reasons.append(f"{len(slipped)} marco(s) atrasado(s)")
    if kr_off:
        reasons.append(f"{len(kr_off)} resultado(s)-chave fora do caminho")
    elif kr_risk:
        reasons.append(f"{len(kr_risk)} resultado(s)-chave em risco")
    if overdue_reviews:
        reasons.append(f"{len(overdue_reviews)} risco(s) com revisão atrasada")
    if high_exposure:
        reasons.append(f"{len(high_exposure)} risco(s) com exposição alta")
    if materialized:
        reasons.append(f"{len(materialized)} risco(s) materializado(s)")

    in_progress = [
        task
        for task in tasks
        if task.started_at
        and task.completed_at is None
        and task.column.slug != "todo"
        and not task.column.is_done
    ]
    in_progress.sort(key=lambda task: task.started_at)
    oldest = [
        {
            "id": task.id,
            "title": task.title,
            "started_at": task.started_at,
            "column": task.column.name,
        }
        for task in in_progress[:5]
    ]

    horizon = today + timedelta(days=14)
    upcoming = [
        {
            "id": task.id,
            "title": task.title,
            "due_date": task.due_date,
        }
        for task in open_tasks
        if task.due_date and today <= task.due_date <= horizon
    ]
    upcoming.sort(key=lambda item: item["due_date"])

    throughput_weeks = []
    for offset in range(7, -1, -1):
        week_end = today - timedelta(days=offset * 7)
        week_start = week_end - timedelta(days=6)
        count = sum(
            1
            for task in tasks
            if task.completed_at and week_start <= timezone.localtime(task.completed_at).date() <= week_end
        )
        throughput_weeks.append(
            {"week_start": week_start.isoformat(), "completed": count}
        )

    return {
        "status": status,
        "rule": HEALTH_RULE,
        "reasons": reasons,
        "progress_percent": metrics["progress_percent"],
        "metrics": metrics,
        "overdue_tasks": [
            {"id": task.id, "title": task.title, "due_date": task.due_date} for task in overdue
        ],
        "blocked_tasks": [
            {"id": task.id, "title": task.title} for task in blocked
        ],
        "dependency_conflicts": [
            {"id": task.id, "title": task.title} for task in conflicts
        ],
        "bottlenecks": {
            "over_wip_columns": over_wip,
            "oldest_in_progress": oldest,
        },
        "upcoming_deadlines": upcoming[:8],
        "milestones": [
            {
                "id": item.id,
                "title": item.title,
                "due_date": item.due_date,
                "completed": item.completed_at is not None,
                "slipped": item in slipped,
            }
            for item in milestones
        ],
        "key_results": [
            {
                "id": item.id,
                "title": item.title,
                "confidence": item.confidence,
                "progress_percent": key_result_progress(item),
                "objective_id": item.objective_id,
            }
            for item in key_results
        ],
        "throughput_weeks": throughput_weeks,
        "objectives": [
            {
                "id": objective.id,
                "title": objective.title,
                "progress_percent": objective_progress(objective),
            }
            for objective in project.linked_objectives.all()
        ],
    }

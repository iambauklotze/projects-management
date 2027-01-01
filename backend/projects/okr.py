"""Progresso de objetivos e resultados-chave a partir de valores ou de entregas ligadas."""

from .models import KeyResult, Objective


def key_result_progress(key_result: KeyResult) -> float:
    if key_result.progress_mode == KeyResult.ProgressMode.DERIVED:
        tasks = list(key_result.tasks.all())
        milestones = list(key_result.milestones.all())
        total = len(tasks) + len(milestones)
        if total == 0:
            return 0.0
        done = sum(1 for task in tasks if task.completed_at) + sum(
            1 for milestone in milestones if milestone.completed_at
        )
        return round((done / total) * 100, 1)

    start = float(key_result.start_value)
    target = float(key_result.target_value)
    current = float(key_result.current_value)
    if target == start:
        return 100.0 if current >= target else 0.0
    ratio = (current - start) / (target - start)
    return round(max(0.0, min(1.0, ratio)) * 100, 1)


def objective_progress(objective: Objective) -> float:
    results = list(objective.key_results.all())
    if not results:
        return 0.0
    return round(sum(key_result_progress(item) for item in results) / len(results), 1)

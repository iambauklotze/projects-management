import pytest
from rest_framework.test import APIClient

from projects.models import KeyResult, Objective, Task


@pytest.mark.django_db
def test_objective_and_key_result_progress(auth_client, user, project):
    objective = auth_client.post(
        "/api/objectives/",
        {
            "title": "Defender o TCC",
            "start_date": "2027-01-01",
            "target_date": "2027-06-30",
            "project_ids": [project.id],
        },
        format="json",
    )
    assert objective.status_code == 201, objective.data
    assert objective.data["project_ids"] == [project.id]

    manual = auth_client.post(
        "/api/key-results/",
        {
            "objective": objective.data["id"],
            "title": "Capítulos revisados",
            "unit": "capítulos",
            "start_value": "0",
            "target_value": "4",
            "current_value": "1",
            "progress_mode": "manual",
            "confidence": "on_track",
        },
        format="json",
    )
    assert manual.status_code == 201, manual.data
    assert manual.data["progress_percent"] == 25.0

    derived = auth_client.post(
        "/api/key-results/",
        {
            "objective": objective.data["id"],
            "title": "Entregas concluídas",
            "progress_mode": "derived",
            "confidence": "at_risk",
        },
        format="json",
    )
    assert derived.status_code == 201

    todo = project.columns.get(slug="todo")
    task = auth_client.post(
        "/api/tasks/",
        {
            "project": project.id,
            "column": todo.id,
            "title": "Escrever capítulo",
            "owner": user.id,
            "key_result": derived.data["id"],
        },
        format="json",
    )
    assert task.status_code == 201
    refreshed = auth_client.get(f"/api/key-results/{derived.data['id']}/")
    assert refreshed.data["progress_percent"] == 0.0

    done = project.columns.get(slug="done")
    auth_client.post(
        f"/api/tasks/{task.data['id']}/move/",
        {"column": done.id, "position": 0},
        format="json",
    )
    refreshed = auth_client.get(f"/api/key-results/{derived.data['id']}/")
    assert refreshed.data["progress_percent"] == 100.0

    detail = auth_client.get(f"/api/objectives/{objective.data['id']}/")
    assert detail.data["progress_percent"] == 62.5


@pytest.mark.django_db
def test_confidence_change_is_kept_in_history(auth_client, user):
    objective = Objective.objects.create(owner=user, title="Meta pessoal")
    created = auth_client.post(
        "/api/key-results/",
        {"objective": objective.id, "title": "Hábito", "confidence": "on_track"},
        format="json",
    )
    auth_client.patch(
        f"/api/key-results/{created.data['id']}/",
        {"confidence": "off_track"},
        format="json",
    )
    history = auth_client.get(f"/api/key-results/{created.data['id']}/history/")
    assert history.status_code == 200
    assert any("confiança" in item["summary"] for item in history.data)


@pytest.mark.django_db
def test_other_user_cannot_read_objective_or_health(other_user, user, project):
    objective = Objective.objects.create(owner=user, title="Privado")
    KeyResult.objects.create(objective=objective, title="KR")
    client = APIClient()
    client.force_login(other_user)
    assert client.get(f"/api/objectives/{objective.id}/").status_code == 404
    assert client.get("/api/key-results/").data["results"] == []
    assert client.get(f"/api/projects/{project.id}/health/").status_code == 404
    created = client.post(
        "/api/key-results/",
        {"objective": objective.id, "title": "Invasão"},
        format="json",
    )
    assert created.status_code == 400


@pytest.mark.django_db
def test_health_rule_marks_overdue_and_blocked(auth_client, user, project):
    todo = project.columns.get(slug="todo")
    blocker = Task.objects.create(
        project=project, column=todo, title="Bloqueio", owner=user, due_date="2026-12-01"
    )
    dependent = Task.objects.create(
        project=project,
        column=todo,
        title="Dependente",
        owner=user,
        start_date="2026-12-02",
        due_date="2026-12-20",
    )
    dependent.blocked_by.add(blocker)

    health = auth_client.get(f"/api/projects/{project.id}/health/")
    assert health.status_code == 200
    assert health.data["status"] in ("at_risk", "critical")
    assert health.data["rule"]
    assert health.data["overdue_tasks"]
    assert health.data["blocked_tasks"]
    assert "throughput_weeks" in health.data

    summary = auth_client.get("/api/projects/health-summary/")
    assert summary.status_code == 200
    assert summary.data[0]["id"] == project.id

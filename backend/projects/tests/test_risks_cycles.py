import pytest
from rest_framework.test import APIClient

from projects.models import Cycle, RetroAction, Retrospective, Risk


@pytest.mark.django_db
def test_risk_quick_add_and_exposure(auth_client, user, project):
    created = auth_client.post(
        "/api/risks/",
        {"project": project.id, "title": "Atraso na revisão"},
        format="json",
    )
    assert created.status_code == 201, created.data
    assert created.data["exposure"] == 9
    assert created.data["owner"] == user.id

    updated = auth_client.patch(
        f"/api/risks/{created.data['id']}/",
        {"likelihood": "high", "impact": "high", "strategy": "mitigate"},
        format="json",
    )
    assert updated.status_code == 200
    assert updated.data["exposure"] == 25

    health = auth_client.get(f"/api/projects/{project.id}/health/")
    assert health.data["status"] in ("at_risk", "critical")
    assert any("exposição alta" in reason for reason in health.data["reasons"])
    assert "exposição alta" in health.data["rule"]


@pytest.mark.django_db
def test_other_user_cannot_see_risks(other_user, user, project):
    Risk.objects.create(project=project, title="Privado", owner=user)
    client = APIClient()
    client.force_login(other_user)
    listing = client.get(f"/api/risks/?project={project.id}")
    assert listing.status_code == 200
    assert listing.data["results"] == []
    created = client.post(
        "/api/risks/",
        {"project": project.id, "title": "Invasão"},
        format="json",
    )
    assert created.status_code in (400, 403, 404)


@pytest.mark.django_db
def test_cycle_close_suggests_carry_over(auth_client, user, project):
    project.uses_cycles = True
    project.save(update_fields=["uses_cycles"])
    cycle = auth_client.post(
        "/api/cycles/",
        {
            "project": project.id,
            "name": "Ciclo 1",
            "goal": "Fechar o capítulo",
            "starts_on": "2027-01-01",
            "ends_on": "2027-01-14",
            "status": "active",
        },
        format="json",
    )
    assert cycle.status_code == 201, cycle.data
    todo = project.columns.get(slug="todo")
    task = auth_client.post(
        "/api/tasks/",
        {
            "project": project.id,
            "column": todo.id,
            "title": "Rascunho",
            "owner": user.id,
            "cycle": cycle.data["id"],
        },
        format="json",
    )
    assert task.status_code == 201
    closed = auth_client.post(f"/api/cycles/{cycle.data['id']}/close/", {}, format="json")
    assert closed.status_code == 200
    assert closed.data["carry_over"][0]["title"] == "Rascunho"
    metrics = auth_client.get(f"/api/cycles/{cycle.data['id']}/metrics/")
    assert metrics.data["planned"] == 1
    assert metrics.data["completed"] == 0

    nxt = auth_client.post(
        "/api/cycles/",
        {
            "project": project.id,
            "name": "Ciclo 2",
            "starts_on": "2027-01-15",
            "ends_on": "2027-01-28",
            "status": "active",
        },
        format="json",
    )
    moved = auth_client.post(
        f"/api/cycles/{cycle.data['id']}/carry-over/",
        {"target_cycle": nxt.data["id"], "task_ids": [task.data["id"]]},
        format="json",
    )
    assert moved.status_code == 200
    assert moved.data["moved"] == 1


@pytest.mark.django_db
def test_retro_prefills_evidence_and_action_becomes_task(auth_client, user, project):
    facts = auth_client.get(f"/api/projects/{project.id}/retro-facts/")
    assert facts.status_code == 200
    assert "completed_tasks" in facts.data

    retro = auth_client.post(
        "/api/retrospectives/",
        {
            "project": project.id,
            "went_well": "Fluxo claro",
            "to_improve": "Revisão atrasou",
            "actions": "Revisar antes",
            "action_titles": ["Marcar revisão semanal"],
        },
        format="json",
    )
    assert retro.status_code == 201, retro.data
    assert retro.data["evidence"]["completed_tasks"] == 0
    action_id = retro.data["action_items"][0]["id"]
    task = auth_client.post(
        f"/api/retrospectives/{retro.data['id']}/actions/{action_id}/to-task/",
        {},
        format="json",
    )
    assert task.status_code == 201
    assert task.data["title"] == "Marcar revisão semanal"
    assert RetroAction.objects.get(pk=action_id).task_id == task.data["id"]


@pytest.mark.django_db
def test_other_user_cannot_close_cycle(other_user, user, project):
    cycle = Cycle.objects.create(
        project=project,
        name="Ciclo",
        starts_on="2027-01-01",
        ends_on="2027-01-10",
    )
    client = APIClient()
    client.force_login(other_user)
    response = client.post(f"/api/cycles/{cycle.id}/close/", {}, format="json")
    assert response.status_code == 404
    cycle.refresh_from_db()
    assert cycle.status != Cycle.Status.CLOSED
    assert Retrospective.objects.count() == 0

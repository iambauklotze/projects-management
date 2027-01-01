from datetime import date, timedelta

import pytest
from rest_framework.test import APIClient

from projects.models import Milestone, Task


def _task(auth_client, project, user, title, **extra):
    todo = project.columns.get(slug="todo")
    payload = {
        "project": project.id,
        "column": todo.id,
        "title": title,
        "owner": user.id,
        **extra,
    }
    response = auth_client.post("/api/tasks/", payload, format="json")
    assert response.status_code == 201, response.data
    return response.data


@pytest.mark.django_db
def test_create_task_assigns_rank_and_dates(auth_client, user, project):
    first = _task(auth_client, project, user, "Primeira", start_date="2027-01-02", due_date="2027-01-10")
    second = _task(auth_client, project, user, "Segunda")
    assert first["rank"] == 0
    assert second["rank"] == 1
    assert first["start_date"] == "2027-01-02"
    assert first["due_date"] == "2027-01-10"


@pytest.mark.django_db
def test_reorder_persists_rank(auth_client, user, project):
    a = _task(auth_client, project, user, "A")
    b = _task(auth_client, project, user, "B")
    c = _task(auth_client, project, user, "C")
    response = auth_client.post(
        "/api/tasks/reorder/",
        {"project": project.id, "ordered_ids": [c["id"], a["id"], b["id"]]},
        format="json",
    )
    assert response.status_code == 200
    ranks = {item["id"]: item["rank"] for item in response.data}
    assert ranks[c["id"]] == 0
    assert ranks[a["id"]] == 1
    assert ranks[b["id"]] == 2

    listed = auth_client.get(f"/api/tasks/?project={project.id}&ordering=rank")
    titles = [item["title"] for item in listed.data["results"]]
    assert titles[:3] == ["C", "A", "B"]


@pytest.mark.django_db
def test_reorder_rejects_foreign_project(other_user, project, user):
    task = Task.objects.create(
        project=project,
        column=project.columns.get(slug="todo"),
        title="Privada",
        owner=user,
    )
    client = APIClient()
    client.force_login(other_user)
    response = client.post(
        "/api/tasks/reorder/",
        {"project": project.id, "ordered_ids": [task.id]},
        format="json",
    )
    assert response.status_code in (403, 404)
    task.refresh_from_db()
    assert task.rank == 0


@pytest.mark.django_db
def test_date_range_filters(auth_client, user, project):
    _task(auth_client, project, user, "Janeiro", start_date="2027-01-05", due_date="2027-01-08")
    _task(auth_client, project, user, "Março", start_date="2027-03-01", due_date="2027-03-04")
    response = auth_client.get(
        f"/api/tasks/?project={project.id}&due_after=2027-01-01&due_before=2027-01-31"
    )
    titles = [item["title"] for item in response.data["results"]]
    assert titles == ["Janeiro"]

    milestone = Milestone.objects.create(
        project=project, title="Marco", due_date=date(2027, 1, 20)
    )
    marks = auth_client.get(
        f"/api/milestones/?project={project.id}&due_after=2027-01-01&due_before=2027-01-31"
    )
    assert marks.status_code == 200
    assert marks.data["results"][0]["id"] == milestone.id
    assert marks.data["results"][0]["project_category"] == "academic"


@pytest.mark.django_db
def test_schedule_conflict_when_task_starts_before_blocker_ends(auth_client, user, project):
    blocker = _task(
        auth_client,
        project,
        user,
        "Bloqueadora",
        start_date="2027-01-01",
        due_date="2027-01-10",
    )
    blocked = _task(
        auth_client,
        project,
        user,
        "Dependente",
        start_date="2027-01-05",
        due_date="2027-01-12",
        blocked_by_ids=[blocker["id"]],
    )
    assert blocked["has_schedule_conflict"] is True
    assert blocked["is_blocked"] is True

    ok = auth_client.patch(
        f"/api/tasks/{blocked['id']}/",
        {"start_date": "2027-01-11"},
        format="json",
    )
    assert ok.status_code == 200
    assert ok.data["has_schedule_conflict"] is False


@pytest.mark.django_db
def test_task_list_includes_project_category(auth_client, user, project):
    created = _task(auth_client, project, user, "Com categoria", due_date=str(date.today() + timedelta(days=2)))
    assert created["project_category"] == "academic"
    assert created["project_name"] == "TCC"

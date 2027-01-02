from datetime import date

import pytest

from projects.models import BoardColumn, Milestone, Task


@pytest.mark.django_db
def test_due_date_cannot_precede_start(auth_client, user, project):
    column = BoardColumn.objects.get(project=project, slug="todo")
    created = auth_client.post(
        "/api/tasks/",
        {
            "project": project.id,
            "column": column.id,
            "title": "Datas invertidas",
            "owner": user.id,
            "start_date": "2027-01-10",
            "due_date": "2027-01-08",
        },
        format="json",
    )
    assert created.status_code == 400
    assert "due_date" in created.data

    task = Task.objects.create(
        project=project,
        column=column,
        title="Prazo válido",
        owner=user,
        start_date=date(2027, 1, 10),
        due_date=date(2027, 1, 12),
    )
    patched = auth_client.patch(
        f"/api/tasks/{task.id}/",
        {"due_date": "2027-01-09"},
        format="json",
    )
    assert patched.status_code == 400


@pytest.mark.django_db
def test_calendar_load_counts_tasks_and_milestones(auth_client, user, project):
    column = BoardColumn.objects.get(project=project, slug="todo")
    Task.objects.create(
        project=project,
        column=column,
        title="Uma",
        owner=user,
        due_date=date(2027, 1, 15),
    )
    Task.objects.create(
        project=project,
        column=column,
        title="Outra",
        owner=user,
        due_date=date(2027, 1, 15),
    )
    Milestone.objects.create(project=project, title="Marco", due_date=date(2027, 1, 15))

    response = auth_client.get("/api/calendar/load/?start=2027-01-01&end=2027-01-31")
    assert response.status_code == 200
    assert response.data["days"]["2027-01-15"] == {"tasks": 2, "milestones": 1}

    missing = auth_client.get("/api/calendar/load/")
    assert missing.status_code == 400

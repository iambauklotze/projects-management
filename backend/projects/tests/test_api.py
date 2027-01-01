import pytest
from rest_framework.test import APIClient

from projects.models import Project, Task


@pytest.mark.django_db
def test_create_project_creates_default_columns(auth_client):
    response = auth_client.post(
        "/api/projects/",
        {
            "name": "App pessoal",
            "description": "Organizar estudos",
            "category": "personal",
            "status": "active",
        },
        format="json",
    )
    assert response.status_code == 201
    assert response.data["name"] == "App pessoal"
    slugs = [column["slug"] for column in response.data["columns"]]
    assert slugs == ["todo", "doing", "blocked", "done"]
    doing = next(column for column in response.data["columns"] if column["slug"] == "doing")
    assert doing["wip_limit"] == 3


@pytest.mark.django_db
def test_user_sees_only_own_projects(auth_client, user, other_user, project):
    Project.objects.create(owner=other_user, name="Segredo", category="professional")
    response = auth_client.get("/api/projects/")
    assert response.status_code == 200
    names = [item["name"] for item in response.data["results"]]
    assert names == ["TCC"]


@pytest.mark.django_db
def test_cannot_read_others_project(other_user, project):
    client = APIClient()
    client.force_login(other_user)
    response = client.get(f"/api/projects/{project.id}/")
    assert response.status_code == 404


@pytest.mark.django_db
def test_filter_projects_by_category(auth_client, user, project):
    Project.objects.create(owner=user, name="Freela", category="professional")
    response = auth_client.get("/api/projects/?category=academic")
    names = [item["name"] for item in response.data["results"]]
    assert names == ["TCC"]


@pytest.mark.django_db
def test_task_crud_and_checklist(auth_client, user, project):
    todo = project.columns.get(slug="todo")
    created = auth_client.post(
        "/api/tasks/",
        {
            "project": project.id,
            "column": todo.id,
            "title": "Escrever capítulo 1",
            "priority": "high",
            "owner": user.id,
        },
        format="json",
    )
    assert created.status_code == 201
    task_id = created.data["id"]
    assert created.data["started_at"] is None

    item = auth_client.post(
        "/api/checklist-items/",
        {"task": task_id, "title": "Rascunho", "position": 0},
        format="json",
    )
    assert item.status_code == 201

    doing = project.columns.get(slug="doing")
    moved = auth_client.post(
        f"/api/tasks/{task_id}/move/",
        {"column": doing.id, "position": 0},
        format="json",
    )
    assert moved.status_code == 200
    assert moved.data["started_at"] is not None
    assert moved.data["completed_at"] is None

    done = project.columns.get(slug="done")
    finished = auth_client.post(
        f"/api/tasks/{task_id}/move/",
        {"column": done.id, "position": 0},
        format="json",
    )
    assert finished.status_code == 200
    assert finished.data["completed_at"] is not None

    metrics = auth_client.get(f"/api/projects/{project.id}/metrics/")
    assert metrics.status_code == 200
    assert metrics.data["completed_tasks"] == 1
    assert metrics.data["blocked_tasks"] == 0
    assert metrics.data["progress_percent"] == 100.0
    assert metrics.data["lead_time_hours"] is not None


@pytest.mark.django_db
def test_wip_limit_blocks_move(auth_client, user, project):
    doing = project.columns.get(slug="doing")
    todo = project.columns.get(slug="todo")
    for index in range(3):
        Task.objects.create(
            project=project,
            column=doing,
            title=f"Em curso {index}",
            owner=user,
            position=index,
        )
    extra = Task.objects.create(
        project=project, column=todo, title="Nova", owner=user, position=0
    )
    response = auth_client.post(
        f"/api/tasks/{extra.id}/move/",
        {"column": doing.id, "position": 0},
        format="json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_history_is_read_only_and_lists_changes(auth_client, project):
    auth_client.patch(f"/api/projects/{project.id}/", {"name": "TCC revisado"}, format="json")
    history = auth_client.get(f"/api/projects/{project.id}/history/")
    assert history.status_code == 200
    assert any(entry["entity"] == "project" for entry in history.data)

    write = auth_client.post(f"/api/projects/{project.id}/history/", {}, format="json")
    assert write.status_code == 405


@pytest.mark.django_db
def test_cannot_create_task_on_foreign_project(other_user, project):
    client = APIClient()
    client.force_login(other_user)
    todo = project.columns.get(slug="todo")
    response = client.post(
        "/api/tasks/",
        {
            "project": project.id,
            "column": todo.id,
            "title": "Invasão",
            "owner": other_user.id,
        },
        format="json",
    )
    assert response.status_code in (400, 403, 404)


@pytest.mark.django_db
def test_milestone_and_objective(auth_client, project):
    objective = auth_client.post(
        "/api/objectives/",
        {"title": "Defender o TCC", "status": "active"},
        format="json",
    )
    assert objective.status_code == 201
    linked = auth_client.patch(
        f"/api/projects/{project.id}/",
        {"objective": objective.data["id"]},
        format="json",
    )
    assert linked.status_code == 200
    milestone = auth_client.post(
        "/api/milestones/",
        {"project": project.id, "title": "Entrega parcial", "position": 0},
        format="json",
    )
    assert milestone.status_code == 201

import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError

from projects.management.commands.seed_demo import DEMO_PASSWORD, DEMO_PROJECT_NAME, DEMO_USERNAME
from projects.models import Cycle, KeyResult, Objective, Project, Retrospective, Risk, Task

User = get_user_model()


@pytest.mark.django_db
def test_seed_demo_refuses_when_debug_is_false(settings):
    settings.DEBUG = False
    with pytest.raises(CommandError, match="DJANGO_DEBUG=true"):
        call_command("seed_demo")
    assert not User.objects.filter(username=DEMO_USERNAME).exists()


@pytest.mark.django_db
def test_seed_demo_is_idempotent(settings):
    settings.DEBUG = True
    call_command("seed_demo")
    call_command("seed_demo")

    users = User.objects.filter(username=DEMO_USERNAME)
    assert users.count() == 1
    user = users.get()
    assert user.first_name == "TESTE"
    assert user.check_password(DEMO_PASSWORD)
    assert not user.is_superuser

    projects = Project.objects.filter(owner=user, name=DEMO_PROJECT_NAME)
    assert projects.count() == 1
    project = projects.get()
    assert project.columns.count() == 4
    assert Task.objects.filter(project=project).count() == 3
    assert project.milestones.filter(title="Primeira entrega útil").exists()
    dependent = Task.objects.get(project=project, title="Anotar a próxima entrega")
    assert dependent.blocked_by.filter(title="Montar o quadro do projeto real").exists()
    assert dependent.start_date is not None
    assert Project.objects.filter(owner=user, name="[TESTE] TCC").exists()
    objective = Objective.objects.get(owner=user, title="[TESTE] Entregar com folga neste período")
    assert objective.linked_projects.count() == 2
    assert KeyResult.objects.filter(objective=objective).count() == 2
    assert Risk.objects.filter(project=project).count() == 2
    assert Cycle.objects.filter(project=project).count() == 2
    assert Retrospective.objects.filter(project=project).count() == 1

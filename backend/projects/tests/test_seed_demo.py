import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError

from projects.management.commands.seed_demo import DEMO_PASSWORD, DEMO_PROJECT_NAME, DEMO_USERNAME
from projects.models import Project, Task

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

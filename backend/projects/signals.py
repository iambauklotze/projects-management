from django.db.models.signals import post_save
from django.dispatch import receiver

from .models import DEFAULT_COLUMNS, BoardColumn, Project, ProjectMembership


@receiver(post_save, sender=Project)
def setup_new_project(sender, instance: Project, created: bool, **kwargs) -> None:
    if not created:
        return
    ProjectMembership.objects.get_or_create(
        project=instance,
        user=instance.owner,
        defaults={"role": ProjectMembership.Role.OWNER},
    )
    if not instance.columns.exists():
        BoardColumn.objects.bulk_create(
            [BoardColumn(project=instance, **column) for column in DEFAULT_COLUMNS]
        )

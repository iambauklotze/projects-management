from rest_framework.permissions import BasePermission, SAFE_METHODS

from .models import Project, ProjectMembership


def projects_for(user):
    if not user or not user.is_authenticated:
        return Project.objects.none()
    return Project.objects.filter(memberships__user=user).distinct()


def user_can_access_project(user, project_id) -> bool:
    if not user or not user.is_authenticated:
        return False
    return ProjectMembership.objects.filter(project_id=project_id, user=user).exists()


def user_can_write_project(user, project_id) -> bool:
    if not user or not user.is_authenticated:
        return False
    return ProjectMembership.objects.filter(
        project_id=project_id,
        user=user,
        role__in=[ProjectMembership.Role.OWNER, ProjectMembership.Role.MEMBER],
    ).exists()


class IsProjectMember(BasePermission):
    """Leitura para qualquer participante; escrita para dono e membro."""

    def has_object_permission(self, request, view, obj):
        project = obj if isinstance(obj, Project) else getattr(obj, "project", None)
        if project is None and hasattr(obj, "task"):
            project = obj.task.project
        if project is None:
            return False
        if request.method in SAFE_METHODS:
            return user_can_access_project(request.user, project.id)
        return user_can_write_project(request.user, project.id)

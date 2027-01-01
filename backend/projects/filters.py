import django_filters

from .models import Milestone, Project, Task


class ProjectFilter(django_filters.FilterSet):
    category = django_filters.CharFilter(field_name="category")
    status = django_filters.CharFilter(field_name="status")

    class Meta:
        model = Project
        fields = ("category", "status")


class TaskFilter(django_filters.FilterSet):
    project = django_filters.NumberFilter(field_name="project_id")
    column = django_filters.NumberFilter(field_name="column_id")
    priority = django_filters.CharFilter(field_name="priority")
    owner = django_filters.NumberFilter(field_name="owner_id")
    milestone = django_filters.NumberFilter(field_name="milestone_id")

    class Meta:
        model = Task
        fields = ("project", "column", "priority", "owner", "milestone")


class MilestoneFilter(django_filters.FilterSet):
    project = django_filters.NumberFilter(field_name="project_id")

    class Meta:
        model = Milestone
        fields = ("project",)

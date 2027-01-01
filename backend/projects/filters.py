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
    cycle = django_filters.NumberFilter(field_name="cycle_id")
    due_after = django_filters.DateFilter(field_name="due_date", lookup_expr="gte")
    due_before = django_filters.DateFilter(field_name="due_date", lookup_expr="lte")
    start_after = django_filters.DateFilter(field_name="start_date", lookup_expr="gte")
    start_before = django_filters.DateFilter(field_name="start_date", lookup_expr="lte")
    scheduled_from = django_filters.DateFilter(method="filter_scheduled_from")
    scheduled_to = django_filters.DateFilter(method="filter_scheduled_to")

    class Meta:
        model = Task
        fields = ("project", "column", "priority", "owner", "milestone")

    def filter_scheduled_from(self, queryset, name, value):
        # A barra entra no intervalo se o prazo ou o início ainda não ficou para trás.
        from django.db.models import Q

        return queryset.filter(Q(due_date__gte=value) | Q(start_date__gte=value))

    def filter_scheduled_to(self, queryset, name, value):
        from django.db.models import Q

        return queryset.filter(Q(start_date__lte=value) | Q(due_date__lte=value) | Q(start_date__isnull=True, due_date__lte=value))


class MilestoneFilter(django_filters.FilterSet):
    project = django_filters.NumberFilter(field_name="project_id")
    due_after = django_filters.DateFilter(field_name="due_date", lookup_expr="gte")
    due_before = django_filters.DateFilter(field_name="due_date", lookup_expr="lte")

    class Meta:
        model = Milestone
        fields = ("project",)

from django.contrib import admin
from simple_history.admin import SimpleHistoryAdmin

from .models import (
    BoardColumn,
    ChecklistItem,
    Cycle,
    Milestone,
    KeyResult,
    Objective,
    Project,
    ProjectMembership,
    Retrospective,
    Risk,
    Task,
)


class MembershipInline(admin.TabularInline):
    model = ProjectMembership
    extra = 0


class ColumnInline(admin.TabularInline):
    model = BoardColumn
    extra = 0


@admin.register(Project)
class ProjectAdmin(SimpleHistoryAdmin):
    list_display = ("name", "category", "status", "owner", "updated_at")
    list_filter = ("category", "status")
    search_fields = ("name", "description")
    inlines = [MembershipInline, ColumnInline]


@admin.register(Task)
class TaskAdmin(SimpleHistoryAdmin):
    list_display = ("title", "project", "column", "priority", "owner", "rank", "start_date", "due_date")
    list_filter = ("priority", "column")
    search_fields = ("title", "description")


@admin.register(Objective)
class ObjectiveAdmin(SimpleHistoryAdmin):
    list_display = ("title", "owner", "status", "start_date", "target_date")
    filter_horizontal = ("linked_projects",)


@admin.register(KeyResult)
class KeyResultAdmin(SimpleHistoryAdmin):
    list_display = ("title", "objective", "progress_mode", "confidence", "current_value", "target_value")


@admin.register(Milestone)
class MilestoneAdmin(SimpleHistoryAdmin):
    list_display = ("title", "project", "due_date", "completed_at")


@admin.register(Cycle)
class CycleAdmin(SimpleHistoryAdmin):
    list_display = ("name", "project", "starts_on", "ends_on", "status")


@admin.register(Risk)
class RiskAdmin(SimpleHistoryAdmin):
    list_display = ("title", "project", "likelihood", "impact", "status")


@admin.register(Retrospective)
class RetrospectiveAdmin(SimpleHistoryAdmin):
    list_display = ("project", "cycle", "created_by", "created_at")


admin.site.register(ChecklistItem)
admin.site.register(ProjectMembership)
admin.site.register(BoardColumn)

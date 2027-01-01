from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import serializers

from .models import (
    BoardColumn,
    ChecklistItem,
    Cycle,
    Milestone,
    Objective,
    Project,
    Retrospective,
    Risk,
    Task,
)
from .permissions import user_can_write_project

User = get_user_model()


class UserSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "username", "first_name")


class ObjectiveSerializer(serializers.ModelSerializer):
    class Meta:
        model = Objective
        fields = (
            "id",
            "title",
            "description",
            "status",
            "target_date",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("created_at", "updated_at")


class BoardColumnSerializer(serializers.ModelSerializer):
    task_count = serializers.IntegerField(source="tasks.count", read_only=True)

    class Meta:
        model = BoardColumn
        fields = (
            "id",
            "name",
            "slug",
            "position",
            "wip_limit",
            "is_done",
            "is_blocked",
            "task_count",
        )


class ChecklistItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChecklistItem
        fields = ("id", "task", "title", "is_done", "position", "created_at", "updated_at")
        read_only_fields = ("created_at", "updated_at")


class MilestoneSerializer(serializers.ModelSerializer):
    project_name = serializers.CharField(source="project.name", read_only=True)
    project_category = serializers.CharField(source="project.category", read_only=True)

    class Meta:
        model = Milestone
        fields = (
            "id",
            "project",
            "project_name",
            "project_category",
            "title",
            "description",
            "due_date",
            "completed_at",
            "position",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("created_at", "updated_at")


class CycleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Cycle
        fields = (
            "id",
            "project",
            "name",
            "goal",
            "starts_on",
            "ends_on",
            "status",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("created_at", "updated_at")


class RiskSerializer(serializers.ModelSerializer):
    owner_detail = UserSummarySerializer(source="owner", read_only=True)

    class Meta:
        model = Risk
        fields = (
            "id",
            "project",
            "title",
            "description",
            "likelihood",
            "impact",
            "mitigation",
            "status",
            "owner",
            "owner_detail",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("created_at", "updated_at")


class RetrospectiveSerializer(serializers.ModelSerializer):
    class Meta:
        model = Retrospective
        fields = (
            "id",
            "project",
            "cycle",
            "went_well",
            "to_improve",
            "actions",
            "created_by",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("created_by", "created_at", "updated_at")


class TaskSerializer(serializers.ModelSerializer):
    owner_detail = UserSummarySerializer(source="owner", read_only=True)
    checklist_items = ChecklistItemSerializer(many=True, read_only=True)
    blocked_by_ids = serializers.PrimaryKeyRelatedField(
        source="blocked_by",
        many=True,
        queryset=Task.objects.all(),
        required=False,
    )
    is_blocked = serializers.BooleanField(read_only=True)
    has_schedule_conflict = serializers.SerializerMethodField()
    checklist_progress = serializers.SerializerMethodField()
    project_name = serializers.CharField(source="project.name", read_only=True)
    project_category = serializers.CharField(source="project.category", read_only=True)
    milestone_title = serializers.CharField(source="milestone.title", read_only=True, allow_null=True)
    column_name = serializers.CharField(source="column.name", read_only=True)

    class Meta:
        model = Task
        fields = (
            "id",
            "project",
            "column",
            "title",
            "description",
            "priority",
            "owner",
            "owner_detail",
            "start_date",
            "due_date",
            "position",
            "rank",
            "cycle",
            "milestone",
            "milestone_title",
            "started_at",
            "completed_at",
            "blocked_by_ids",
            "is_blocked",
            "has_schedule_conflict",
            "project_name",
            "project_category",
            "column_name",
            "checklist_items",
            "checklist_progress",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("started_at", "completed_at", "created_at", "updated_at")

    def get_has_schedule_conflict(self, obj: Task) -> bool:
        start = obj.start_date or obj.due_date
        if not start:
            return False
        for blocker in obj.blocked_by.all():
            if blocker.completed_at:
                continue
            blocker_end = blocker.due_date or blocker.start_date
            if blocker_end and start < blocker_end:
                return True
        return False

    def get_checklist_progress(self, obj: Task) -> dict:
        items = list(obj.checklist_items.all())
        total = len(items)
        done = sum(1 for item in items if item.is_done)
        return {"done": done, "total": total}

    def validate(self, attrs):
        request = self.context["request"]
        project = attrs.get("project") or getattr(self.instance, "project", None)
        column = attrs.get("column") or getattr(self.instance, "column", None)

        if project and not user_can_write_project(request.user, project.id):
            raise serializers.ValidationError("Você não pode alterar este projeto.")

        if column and project and column.project_id != project.id:
            raise serializers.ValidationError("A coluna precisa pertencer ao mesmo projeto.")

        blocked_by = attrs.get("blocked_by")
        if blocked_by and self.instance:
            if any(task.id == self.instance.id for task in blocked_by):
                raise serializers.ValidationError("Uma tarefa não pode bloquear a si mesma.")
            if any(task.project_id != project.id for task in blocked_by):
                raise serializers.ValidationError("Dependências precisam ser do mesmo projeto.")

        if column and column.wip_limit:
            moving = self.instance is None or (
                self.instance.column_id != column.id
            )
            if moving:
                current = column.tasks.count()
                if current >= column.wip_limit:
                    raise serializers.ValidationError(
                        {
                            "column": (
                                f"A coluna “{column.name}” atingiu o limite de WIP "
                                f"({column.wip_limit})."
                            )
                        }
                    )
        return attrs

    def create(self, validated_data):
        blocked_by = validated_data.pop("blocked_by", [])
        request = self.context["request"]
        validated_data.setdefault("owner", request.user)
        if "column" not in validated_data:
            first_column = validated_data["project"].columns.order_by("position").first()
            validated_data["column"] = first_column
        if "position" not in validated_data:
            last = (
                Task.objects.filter(column=validated_data["column"])
                .order_by("-position")
                .first()
            )
            validated_data["position"] = (last.position + 1) if last else 0
        if "rank" not in validated_data:
            last_rank = (
                Task.objects.filter(project=validated_data["project"])
                .order_by("-rank")
                .first()
            )
            validated_data["rank"] = (last_rank.rank + 1) if last_rank else 0
        task = super().create(validated_data)
        if blocked_by:
            task.blocked_by.set(blocked_by)
        self._sync_flow_timestamps(task)
        task.save(update_fields=["started_at", "completed_at", "updated_at"])
        return task

    def update(self, instance, validated_data):
        blocked_by = validated_data.pop("blocked_by", None)
        task = super().update(instance, validated_data)
        if blocked_by is not None:
            task.blocked_by.set(blocked_by)
        self._sync_flow_timestamps(task)
        task.save(update_fields=["started_at", "completed_at", "updated_at"])
        return task

    def _sync_flow_timestamps(self, task: Task) -> None:
        column = task.column
        now = timezone.now()
        if column.is_done:
            if task.started_at is None:
                task.started_at = now
            if task.completed_at is None:
                task.completed_at = now
        else:
            task.completed_at = None
            if column.slug != "todo" and task.started_at is None:
                task.started_at = now


class ProjectSerializer(serializers.ModelSerializer):
    owner_detail = UserSummarySerializer(source="owner", read_only=True)
    objective_detail = ObjectiveSerializer(source="objective", read_only=True)
    columns = BoardColumnSerializer(many=True, read_only=True)
    members = serializers.SerializerMethodField()
    progress_percent = serializers.SerializerMethodField()
    task_counts = serializers.SerializerMethodField()

    def get_members(self, obj: Project) -> list[dict]:
        return [
            {
                "id": membership.user_id,
                "username": membership.user.username,
                "first_name": membership.user.first_name,
                "role": membership.role,
            }
            for membership in obj.memberships.select_related("user")
        ]

    class Meta:
        model = Project
        fields = (
            "id",
            "name",
            "description",
            "category",
            "status",
            "start_date",
            "due_date",
            "objective",
            "objective_detail",
            "uses_cycles",
            "owner",
            "owner_detail",
            "columns",
            "members",
            "progress_percent",
            "task_counts",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("owner", "created_at", "updated_at")

    def get_progress_percent(self, obj: Project) -> float:
        total = obj.tasks.count()
        if not total:
            return 0.0
        done = obj.tasks.filter(completed_at__isnull=False).count()
        return round((done / total) * 100, 1)

    def get_task_counts(self, obj: Project) -> dict:
        return {
            "total": obj.tasks.count(),
            "completed": obj.tasks.filter(completed_at__isnull=False).count(),
        }


class HistoryEntrySerializer(serializers.Serializer):
    id = serializers.IntegerField()
    entity = serializers.CharField()
    entity_id = serializers.IntegerField()
    title = serializers.CharField()
    history_type = serializers.CharField()
    history_date = serializers.DateTimeField()
    history_user = serializers.CharField(allow_null=True)
    summary = serializers.CharField()

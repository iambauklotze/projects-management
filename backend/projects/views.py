from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .filters import MilestoneFilter, ProjectFilter, TaskFilter
from .metrics import project_metrics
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
from .permissions import IsProjectMember, projects_for, user_can_write_project
from .realtime import broadcast_project_event
from .serializers import (
    BoardColumnSerializer,
    ChecklistItemSerializer,
    CycleSerializer,
    HistoryEntrySerializer,
    MilestoneSerializer,
    ObjectiveSerializer,
    ProjectSerializer,
    RetrospectiveSerializer,
    RiskSerializer,
    TaskSerializer,
)

HISTORY_LABELS = {"+": "criou", "~": "atualizou", "-": "removeu"}


def _history_user(record) -> str | None:
    user = getattr(record, "history_user", None)
    return user.username if user else None


class ProjectScopedMixin:
    project_field = "project"

    def get_project_queryset(self):
        return projects_for(self.request.user)


class ObjectiveViewSet(viewsets.ModelViewSet):
    serializer_class = ObjectiveSerializer
    search_fields = ("title", "description")
    ordering_fields = ("updated_at", "target_date", "title")

    def get_queryset(self):
        return Objective.objects.filter(owner=self.request.user)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class ProjectViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectSerializer
    permission_classes = [IsAuthenticated, IsProjectMember]
    filterset_class = ProjectFilter
    search_fields = ("name", "description")
    ordering_fields = ("updated_at", "name", "due_date")

    def get_queryset(self):
        return (
            projects_for(self.request.user)
            .select_related("owner", "objective")
            .prefetch_related("columns", "tasks", "memberships__user")
        )

    def perform_create(self, serializer):
        project = serializer.save(owner=self.request.user)
        broadcast_project_event(project.id, "project.created", ProjectSerializer(project).data)

    def perform_update(self, serializer):
        project = serializer.save()
        broadcast_project_event(project.id, "project.updated", ProjectSerializer(project).data)

    def perform_destroy(self, instance):
        project_id = instance.id
        instance.delete()
        broadcast_project_event(project_id, "project.deleted", {"id": project_id})

    @action(detail=True, methods=["get"])
    def metrics(self, request, pk=None):
        project = self.get_object()
        return Response(project_metrics(project))

    @action(detail=True, methods=["get"])
    def history(self, request, pk=None):
        project = self.get_object()
        entries = []

        for record in project.history.all()[:50]:
            entries.append(
                {
                    "id": record.history_id,
                    "entity": "project",
                    "entity_id": project.id,
                    "title": record.name,
                    "history_type": record.history_type,
                    "history_date": record.history_date,
                    "history_user": _history_user(record),
                    "summary": f"{HISTORY_LABELS.get(record.history_type, 'alterou')} o projeto",
                }
            )

        task_ids = list(project.tasks.values_list("id", flat=True))
        historical_tasks = Task.history.filter(id__in=task_ids).select_related("history_user")[:80]
        for record in historical_tasks:
            summary = f"{HISTORY_LABELS.get(record.history_type, 'alterou')} a tarefa “{record.title}”"
            previous = record.prev_record
            if record.history_type == "~" and previous and previous.column_id != record.column_id:
                summary = f"moveu a tarefa “{record.title}”"
            entries.append(
                {
                    "id": record.history_id,
                    "entity": "task",
                    "entity_id": record.id,
                    "title": record.title,
                    "history_type": record.history_type,
                    "history_date": record.history_date,
                    "history_user": _history_user(record),
                    "summary": summary,
                }
            )

        milestone_ids = list(project.milestones.values_list("id", flat=True))
        for record in Milestone.history.filter(id__in=milestone_ids).select_related("history_user")[:40]:
            entries.append(
                {
                    "id": record.history_id,
                    "entity": "milestone",
                    "entity_id": record.id,
                    "title": record.title,
                    "history_type": record.history_type,
                    "history_date": record.history_date,
                    "history_user": _history_user(record),
                    "summary": f"{HISTORY_LABELS.get(record.history_type, 'alterou')} o marco “{record.title}”",
                }
            )

        entries.sort(key=lambda item: item["history_date"], reverse=True)
        serializer = HistoryEntrySerializer(entries[:80], many=True)
        return Response(serializer.data)


class NestedProjectViewSet(ProjectScopedMixin, viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsProjectMember]

    def get_queryset(self):
        return self.queryset.filter(project__in=self.get_project_queryset())

    def _ensure_write(self, project):
        if not user_can_write_project(self.request.user, project.id):
            raise PermissionDenied("Você não pode alterar este projeto.")


class BoardColumnViewSet(NestedProjectViewSet):
    queryset = BoardColumn.objects.all()
    serializer_class = BoardColumnSerializer
    filterset_fields = ("project",)
    http_method_names = ["get", "patch", "head", "options"]

    def perform_update(self, serializer):
        column = serializer.save()
        broadcast_project_event(
            column.project_id, "column.updated", BoardColumnSerializer(column).data
        )


class TaskViewSet(NestedProjectViewSet):
    queryset = Task.objects.all()
    serializer_class = TaskSerializer
    filterset_class = TaskFilter
    search_fields = ("title", "description")
    ordering_fields = ("rank", "position", "priority", "due_date", "start_date", "updated_at")

    def get_queryset(self):
        return (
            super()
            .get_queryset()
            .select_related("owner", "column", "project", "milestone")
            .prefetch_related("checklist_items", "blocked_by")
        )

    def perform_create(self, serializer):
        project = serializer.validated_data["project"]
        self._ensure_write(project)
        task = serializer.save()
        broadcast_project_event(task.project_id, "task.created", TaskSerializer(task).data)

    def perform_update(self, serializer):
        self._ensure_write(serializer.instance.project)
        task = serializer.save()
        broadcast_project_event(task.project_id, "task.updated", TaskSerializer(task).data)

    def perform_destroy(self, instance):
        self._ensure_write(instance.project)
        payload = {"id": instance.id, "project": instance.project_id}
        project_id = instance.project_id
        instance.delete()
        broadcast_project_event(project_id, "task.deleted", payload)

    @action(detail=True, methods=["post"])
    def move(self, request, pk=None):
        task = self.get_object()
        self._ensure_write(task.project)
        column_id = request.data.get("column")
        position = request.data.get("position", task.position)
        serializer = self.get_serializer(
            task, data={"column": column_id, "position": position}, partial=True
        )
        serializer.is_valid(raise_exception=True)
        task = serializer.save()
        broadcast_project_event(task.project_id, "task.updated", TaskSerializer(task).data)
        return Response(TaskSerializer(task).data)

    @action(detail=False, methods=["post"])
    def reorder(self, request):
        project_id = request.data.get("project")
        ordered_ids = request.data.get("ordered_ids") or []
        if not project_id or not isinstance(ordered_ids, list) or not ordered_ids:
            return Response(
                {"detail": "Informe o projeto e a lista ordered_ids."},
                status=400,
            )
        project = self.get_project_queryset().filter(pk=project_id).first()
        if project is None:
            return Response({"detail": "Projeto não encontrado."}, status=404)
        self._ensure_write(project)

        tasks = {
            task.id: task
            for task in Task.objects.filter(project=project, id__in=ordered_ids)
        }
        if len(tasks) != len(set(ordered_ids)):
            return Response(
                {"detail": "Todas as tarefas precisam pertencer a este projeto."},
                status=400,
            )

        for index, task_id in enumerate(ordered_ids):
            task = tasks[task_id]
            if task.rank != index:
                task.rank = index
                task.save(update_fields=["rank", "updated_at"])

        refreshed = (
            Task.objects.filter(project=project)
            .select_related("owner", "column", "project", "milestone")
            .prefetch_related("checklist_items", "blocked_by")
            .order_by("rank", "id")
        )
        payload = TaskSerializer(refreshed, many=True).data
        broadcast_project_event(project.id, "task.reordered", {"project": project.id})
        return Response(payload)


class ChecklistItemViewSet(viewsets.ModelViewSet):
    serializer_class = ChecklistItemSerializer
    permission_classes = [IsAuthenticated, IsProjectMember]
    filterset_fields = ("task",)

    def get_queryset(self):
        return ChecklistItem.objects.filter(
            task__project__in=projects_for(self.request.user)
        ).select_related("task", "task__project")

    def perform_create(self, serializer):
        task = serializer.validated_data["task"]
        if not user_can_write_project(self.request.user, task.project_id):
            raise PermissionDenied("Você não pode alterar este projeto.")
        item = serializer.save()
        task = item.task
        broadcast_project_event(
            task.project_id, "task.updated", TaskSerializer(task).data
        )

    def perform_update(self, serializer):
        item = serializer.save()
        broadcast_project_event(
            item.task.project_id, "task.updated", TaskSerializer(item.task).data
        )

    def perform_destroy(self, instance):
        task = instance.task
        instance.delete()
        broadcast_project_event(task.project_id, "task.updated", TaskSerializer(task).data)


class MilestoneViewSet(NestedProjectViewSet):
    queryset = Milestone.objects.all()
    serializer_class = MilestoneSerializer
    filterset_class = MilestoneFilter

    def perform_create(self, serializer):
        project = serializer.validated_data["project"]
        self._ensure_write(project)
        milestone = serializer.save()
        broadcast_project_event(
            project.id, "milestone.updated", MilestoneSerializer(milestone).data
        )

    def perform_update(self, serializer):
        milestone = serializer.save()
        if milestone.completed_at is None and self.request.data.get("completed") is True:
            milestone.completed_at = timezone.now()
            milestone.save(update_fields=["completed_at", "updated_at"])
        broadcast_project_event(
            milestone.project_id, "milestone.updated", MilestoneSerializer(milestone).data
        )


class CycleViewSet(NestedProjectViewSet):
    queryset = Cycle.objects.all()
    serializer_class = CycleSerializer
    filterset_fields = ("project", "status")

    def perform_create(self, serializer):
        self._ensure_write(serializer.validated_data["project"])
        serializer.save()


class RiskViewSet(NestedProjectViewSet):
    queryset = Risk.objects.all()
    serializer_class = RiskSerializer
    filterset_fields = ("project", "status")

    def perform_create(self, serializer):
        project = serializer.validated_data["project"]
        self._ensure_write(project)
        serializer.save(owner=serializer.validated_data.get("owner") or self.request.user)


class RetrospectiveViewSet(NestedProjectViewSet):
    queryset = Retrospective.objects.all()
    serializer_class = RetrospectiveSerializer
    filterset_fields = ("project", "cycle")

    def perform_create(self, serializer):
        self._ensure_write(serializer.validated_data["project"])
        serializer.save(created_by=self.request.user)


class HealthView(APIView):
    authentication_classes = []
    permission_classes = []

    def get(self, request):
        return Response({"status": "ok"})

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    BoardColumnViewSet,
    ChecklistItemViewSet,
    CycleViewSet,
    CalendarLoadView,
    HealthView,
    KeyResultViewSet,
    MilestoneViewSet,
    ObjectiveViewSet,
    ProjectViewSet,
    RetrospectiveViewSet,
    RiskViewSet,
    TaskViewSet,
)

router = DefaultRouter()
router.register("objectives", ObjectiveViewSet, basename="objective")
router.register("key-results", KeyResultViewSet, basename="key-result")
router.register("projects", ProjectViewSet, basename="project")
router.register("columns", BoardColumnViewSet, basename="column")
router.register("tasks", TaskViewSet, basename="task")
router.register("checklist-items", ChecklistItemViewSet, basename="checklist-item")
router.register("milestones", MilestoneViewSet, basename="milestone")
router.register("cycles", CycleViewSet, basename="cycle")
router.register("risks", RiskViewSet, basename="risk")
router.register("retrospectives", RetrospectiveViewSet, basename="retrospective")

urlpatterns = [
    path("health/", HealthView.as_view(), name="health"),
    path("calendar/load/", CalendarLoadView.as_view(), name="calendar-load"),
    path("", include(router.urls)),
]

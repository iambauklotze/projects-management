"""Modelo de dados do Magnetar.

A fundação já contempla objetivos, marcos, colunas Kanban com limite de WIP,
dependências, checklist, ciclos opcionais, riscos e retrospectivas — mesmo que
a primeira interface cubra só o núcleo (projetos, quadro e tarefas).
"""

from django.conf import settings
from django.db import models
from simple_history.models import HistoricalRecords


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField("criado em", auto_now_add=True)
    updated_at = models.DateTimeField("atualizado em", auto_now=True)

    class Meta:
        abstract = True


class Objective(TimeStampedModel):
    """Objetivo no estilo OKR, ligado a um ou mais projetos."""

    class Status(models.TextChoices):
        DRAFT = "draft", "Rascunho"
        ACTIVE = "active", "Ativo"
        ACHIEVED = "achieved", "Alcançado"
        DROPPED = "dropped", "Abandonado"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="objectives",
        verbose_name="dono",
    )
    title = models.CharField("título", max_length=200)
    description = models.TextField("descrição", blank=True)
    status = models.CharField(
        "status", max_length=20, choices=Status.choices, default=Status.ACTIVE
    )
    start_date = models.DateField("início do período", null=True, blank=True)
    target_date = models.DateField("data-alvo", null=True, blank=True)
    linked_projects = models.ManyToManyField(
        "Project",
        blank=True,
        related_name="linked_objectives",
        verbose_name="projetos",
    )
    history = HistoricalRecords()

    class Meta:
        ordering = ["-updated_at"]
        verbose_name = "objetivo"
        verbose_name_plural = "objetivos"

    def __str__(self) -> str:
        return self.title


class KeyResult(TimeStampedModel):
    """Resultado mensurável de um objetivo. O progresso pode ser manual ou derivado."""

    class ProgressMode(models.TextChoices):
        MANUAL = "manual", "Valor atual"
        DERIVED = "derived", "Tarefas e marcos ligados"

    class Confidence(models.TextChoices):
        ON_TRACK = "on_track", "No caminho"
        AT_RISK = "at_risk", "Em risco"
        OFF_TRACK = "off_track", "Fora do caminho"

    objective = models.ForeignKey(
        Objective, on_delete=models.CASCADE, related_name="key_results"
    )
    title = models.CharField("título", max_length=200)
    unit = models.CharField("unidade", max_length=40, blank=True)
    start_value = models.DecimalField("valor inicial", max_digits=12, decimal_places=2, default=0)
    target_value = models.DecimalField("valor alvo", max_digits=12, decimal_places=2, default=100)
    current_value = models.DecimalField("valor atual", max_digits=12, decimal_places=2, default=0)
    progress_mode = models.CharField(
        "modo de progresso",
        max_length=20,
        choices=ProgressMode.choices,
        default=ProgressMode.MANUAL,
    )
    confidence = models.CharField(
        "confiança",
        max_length=20,
        choices=Confidence.choices,
        default=Confidence.ON_TRACK,
    )
    history = HistoricalRecords()

    class Meta:
        ordering = ["id"]
        verbose_name = "resultado-chave"
        verbose_name_plural = "resultados-chave"

    def __str__(self) -> str:
        return self.title


class Project(TimeStampedModel):
    class Category(models.TextChoices):
        ACADEMIC = "academic", "Acadêmico"
        PROFESSIONAL = "professional", "Profissional"
        PERSONAL = "personal", "Pessoal"

    class Status(models.TextChoices):
        PLANNING = "planning", "Planejamento"
        ACTIVE = "active", "Ativo"
        PAUSED = "paused", "Pausado"
        COMPLETED = "completed", "Concluído"
        CANCELLED = "cancelled", "Cancelado"

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="owned_projects",
        verbose_name="dono",
    )
    name = models.CharField("nome", max_length=200)
    description = models.TextField("descrição", blank=True)
    category = models.CharField(
        "categoria",
        max_length=20,
        choices=Category.choices,
        default=Category.PROFESSIONAL,
    )
    status = models.CharField(
        "status", max_length=20, choices=Status.choices, default=Status.ACTIVE
    )
    start_date = models.DateField("início", null=True, blank=True)
    due_date = models.DateField("prazo", null=True, blank=True)
    objective = models.ForeignKey(
        Objective,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="projects",
        verbose_name="objetivo",
    )
    uses_cycles = models.BooleanField(
        "usa ciclos curtos",
        default=False,
        help_text="Quando ativo, o projeto pode planejar em iterações opcionais.",
    )
    history = HistoricalRecords()

    class Meta:
        ordering = ["-updated_at"]
        verbose_name = "projeto"
        verbose_name_plural = "projetos"

    def __str__(self) -> str:
        return self.name


class ProjectMembership(TimeStampedModel):
    """Participação no projeto. No MVP só o dono entra; papéis virão depois."""

    class Role(models.TextChoices):
        OWNER = "owner", "Dono"
        MEMBER = "member", "Membro"
        VIEWER = "viewer", "Leitor"

    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, related_name="memberships"
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="project_memberships",
    )
    role = models.CharField("papel", max_length=20, choices=Role.choices, default=Role.OWNER)

    class Meta:
        unique_together = ("project", "user")
        verbose_name = "participação"
        verbose_name_plural = "participações"

    def __str__(self) -> str:
        return f"{self.user} @ {self.project} ({self.role})"


class Cycle(TimeStampedModel):
    """Iteração curta e opcional. Projetos podem viver só no fluxo contínuo."""

    class Status(models.TextChoices):
        PLANNED = "planned", "Planejado"
        ACTIVE = "active", "Ativo"
        CLOSED = "closed", "Encerrado"

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="cycles")
    name = models.CharField("nome", max_length=120)
    goal = models.CharField("meta do ciclo", max_length=255, blank=True)
    starts_on = models.DateField("início")
    ends_on = models.DateField("fim")
    status = models.CharField(
        "status", max_length=20, choices=Status.choices, default=Status.PLANNED
    )
    history = HistoricalRecords()

    class Meta:
        ordering = ["-starts_on"]
        verbose_name = "ciclo"
        verbose_name_plural = "ciclos"

    def __str__(self) -> str:
        return f"{self.project}: {self.name}"


class Milestone(TimeStampedModel):
    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, related_name="milestones"
    )
    title = models.CharField("título", max_length=200)
    description = models.TextField("descrição", blank=True)
    due_date = models.DateField("prazo", null=True, blank=True)
    completed_at = models.DateTimeField("concluído em", null=True, blank=True)
    position = models.PositiveIntegerField("posição", default=0)
    key_result = models.ForeignKey(
        "KeyResult",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="milestones",
        verbose_name="resultado-chave",
    )
    history = HistoricalRecords()

    class Meta:
        ordering = ["position", "due_date", "id"]
        verbose_name = "marco"
        verbose_name_plural = "marcos"

    def __str__(self) -> str:
        return self.title


class BoardColumn(TimeStampedModel):
    """Coluna do fluxo Kanban. O limite de WIP é opcional e explícito."""

    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, related_name="columns"
    )
    name = models.CharField("nome", max_length=80)
    slug = models.SlugField("identificador", max_length=80)
    position = models.PositiveIntegerField("posição", default=0)
    wip_limit = models.PositiveIntegerField(
        "limite de WIP",
        null=True,
        blank=True,
        help_text="Quantidade máxima de tarefas nesta coluna. Vazio = sem limite.",
    )
    is_done = models.BooleanField("coluna de conclusão", default=False)
    is_blocked = models.BooleanField("coluna de bloqueio", default=False)

    class Meta:
        ordering = ["position", "id"]
        unique_together = ("project", "slug")
        verbose_name = "coluna"
        verbose_name_plural = "colunas"

    def __str__(self) -> str:
        return f"{self.project}: {self.name}"


class Task(TimeStampedModel):
    class Priority(models.TextChoices):
        LOW = "low", "Baixa"
        MEDIUM = "medium", "Média"
        HIGH = "high", "Alta"
        URGENT = "urgent", "Urgente"

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="tasks")
    column = models.ForeignKey(
        BoardColumn, on_delete=models.PROTECT, related_name="tasks", verbose_name="coluna"
    )
    title = models.CharField("título", max_length=240)
    description = models.TextField("descrição", blank=True)
    priority = models.CharField(
        "prioridade",
        max_length=20,
        choices=Priority.choices,
        default=Priority.MEDIUM,
    )
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="owned_tasks",
        verbose_name="responsável",
        help_text="Uma tarefa tem um único responsável.",
    )
    start_date = models.DateField("início planejado", null=True, blank=True)
    due_date = models.DateField("prazo", null=True, blank=True)
    position = models.PositiveIntegerField("posição", default=0)
    rank = models.PositiveIntegerField(
        "ordem no backlog",
        default=0,
        help_text="Menor valor aparece primeiro na lista priorizada.",
    )
    cycle = models.ForeignKey(
        Cycle,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tasks",
    )
    milestone = models.ForeignKey(
        Milestone,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tasks",
    )
    key_result = models.ForeignKey(
        "KeyResult",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tasks",
        verbose_name="resultado-chave",
    )
    started_at = models.DateTimeField("iniciada em", null=True, blank=True)
    completed_at = models.DateTimeField("concluída em", null=True, blank=True)
    blocked_by = models.ManyToManyField(
        "self",
        symmetrical=False,
        blank=True,
        related_name="blocking",
        verbose_name="bloqueada por",
    )
    history = HistoricalRecords()

    class Meta:
        ordering = ["rank", "column__position", "position", "id"]
        verbose_name = "tarefa"
        verbose_name_plural = "tarefas"

    def __str__(self) -> str:
        return self.title

    @property
    def is_blocked(self) -> bool:
        if self.column.is_blocked:
            return True
        return self.blocked_by.filter(completed_at__isnull=True).exists()


class ChecklistItem(TimeStampedModel):
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="checklist_items")
    title = models.CharField("título", max_length=240)
    is_done = models.BooleanField("feito", default=False)
    position = models.PositiveIntegerField("posição", default=0)

    class Meta:
        ordering = ["position", "id"]
        verbose_name = "item de checklist"
        verbose_name_plural = "itens de checklist"

    def __str__(self) -> str:
        return self.title


class Risk(TimeStampedModel):
    class Level(models.TextChoices):
        LOW = "low", "Baixo"
        MEDIUM = "medium", "Médio"
        HIGH = "high", "Alto"

    class Status(models.TextChoices):
        OPEN = "open", "Aberto"
        MITIGATING = "mitigating", "Em mitigação"
        CLOSED = "closed", "Encerrado"
        MATERIALIZED = "materialized", "Materializado"

    class Strategy(models.TextChoices):
        AVOID = "avoid", "Evitar"
        MITIGATE = "mitigate", "Mitigar"
        TRANSFER = "transfer", "Transferir"
        ACCEPT = "accept", "Aceitar"

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="risks")
    title = models.CharField("título", max_length=200)
    description = models.TextField("descrição", blank=True)
    likelihood = models.CharField(
        "probabilidade", max_length=20, choices=Level.choices, default=Level.MEDIUM
    )
    impact = models.CharField(
        "impacto", max_length=20, choices=Level.choices, default=Level.MEDIUM
    )
    mitigation = models.TextField("mitigação", blank=True)
    strategy = models.CharField(
        "estratégia", max_length=20, choices=Strategy.choices, default=Strategy.MITIGATE
    )
    review_date = models.DateField("revisar em", null=True, blank=True)
    mitigation_tasks = models.ManyToManyField(
        "Task", blank=True, related_name="mitigated_risks", verbose_name="tarefas de mitigação"
    )
    status = models.CharField(
        "status", max_length=20, choices=Status.choices, default=Status.OPEN
    )
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="owned_risks",
        verbose_name="responsável",
    )
    history = HistoricalRecords()

    LEVEL_SCORE = {"low": 1, "medium": 3, "high": 5}

    @property
    def exposure(self) -> int:
        return self.LEVEL_SCORE.get(self.likelihood, 3) * self.LEVEL_SCORE.get(self.impact, 3)

    class Meta:
        ordering = ["-updated_at"]
        verbose_name = "risco"
        verbose_name_plural = "riscos"

    def __str__(self) -> str:
        return self.title


class Retrospective(TimeStampedModel):
    """Lições aprendidas de um projeto ou de um ciclo."""

    project = models.ForeignKey(
        Project, on_delete=models.CASCADE, related_name="retrospectives"
    )
    cycle = models.ForeignKey(
        Cycle,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="retrospectives",
    )
    went_well = models.TextField("o que funcionou", blank=True)
    to_improve = models.TextField("o que não funcionou", blank=True)
    actions = models.TextField("o que vamos mudar", blank=True)
    evidence = models.JSONField("fatos do período", default=dict, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="retrospectives",
    )
    history = HistoricalRecords()

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "retrospectiva"
        verbose_name_plural = "retrospectivas"

    def __str__(self) -> str:
        return f"Retrospectiva de {self.project}"


class RetroAction(TimeStampedModel):
    retrospective = models.ForeignKey(
        Retrospective, on_delete=models.CASCADE, related_name="action_items"
    )
    title = models.CharField("título", max_length=240)
    task = models.ForeignKey(
        "Task",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="retro_actions",
    )
    history = HistoricalRecords()

    class Meta:
        ordering = ["id"]
        verbose_name = "ação da retrospectiva"
        verbose_name_plural = "ações da retrospectiva"

    def __str__(self) -> str:
        return self.title


DEFAULT_COLUMNS = (
    {"name": "A fazer", "slug": "todo", "position": 0, "wip_limit": None, "is_done": False, "is_blocked": False},
    {"name": "Em andamento", "slug": "doing", "position": 1, "wip_limit": 3, "is_done": False, "is_blocked": False},
    {"name": "Bloqueado", "slug": "blocked", "position": 2, "wip_limit": None, "is_done": False, "is_blocked": True},
    {"name": "Concluído", "slug": "done", "position": 3, "wip_limit": None, "is_done": True, "is_blocked": False},
)

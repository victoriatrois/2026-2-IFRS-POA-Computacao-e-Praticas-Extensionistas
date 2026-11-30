package ifrs.edu.avaliacao_mnr.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonIgnore;
import ifrs.edu.avaliacao_mnr.enums.EventStatus;
import ifrs.edu.avaliacao_mnr.enums.TriageStatus;
import jakarta.persistence.*;
import org.hibernate.annotations.DynamicUpdate;

import java.time.LocalDate;
import java.time.OffsetDateTime;

@Entity
@Table(name = "events")
@DynamicUpdate
public class Event {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "date", nullable = false)
    private LocalDate date;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    private EventStatus status;

    @Enumerated(EnumType.STRING)
    @Column(name = "triage_status", nullable = false, length = 20)
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private TriageStatus triageStatus = TriageStatus.NOT_STARTED;

    @Column(name = "triage_heartbeat_at")
    @JsonIgnore
    private OffsetDateTime triageHeartbeatAt;

    @Column(name = "triage_attempt_id", length = 36)
    @JsonIgnore
    private String triageAttemptId;

    @Column(name = "evaluation_start_at")
    private OffsetDateTime evaluationStartAt;

    @JsonIgnore
    @Column(name = "auto_assigned_project_count")
    private Integer autoAssignedProjectCount;

    @JsonIgnore
    @Column(name = "auto_assignment_notice_dismissed", nullable = false)
    private boolean autoAssignmentNoticeDismissed;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = OffsetDateTime.now();
        }
    }

    public Event() {
    }

    public Event(String name, String description, LocalDate date, EventStatus status) {
        this.name = name;
        this.description = description;
        this.date = date;
        this.status = status;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public LocalDate getDate() {
        return date;
    }

    public void setDate(LocalDate date) {
        this.date = date;
    }

    public EventStatus getStatus() {
        return status;
    }

    public void setStatus(EventStatus status) {
        this.status = status;
    }

    public TriageStatus getTriageStatus() {
        return triageStatus;
    }

    public void setTriageStatus(TriageStatus triageStatus) {
        this.triageStatus = triageStatus;
    }

    public OffsetDateTime getEvaluationStartAt() {
        return evaluationStartAt;
    }

    public void setEvaluationStartAt(OffsetDateTime evaluationStartAt) {
        this.evaluationStartAt = evaluationStartAt;
    }

    public Integer getAutoAssignedProjectCount() {
        return autoAssignedProjectCount;
    }

    public void setAutoAssignedProjectCount(Integer autoAssignedProjectCount) {
        this.autoAssignedProjectCount = autoAssignedProjectCount;
    }

    public boolean isAutoAssignmentNoticeDismissed() {
        return autoAssignmentNoticeDismissed;
    }

    public void setAutoAssignmentNoticeDismissed(boolean dismissed) {
        this.autoAssignmentNoticeDismissed = dismissed;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(OffsetDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
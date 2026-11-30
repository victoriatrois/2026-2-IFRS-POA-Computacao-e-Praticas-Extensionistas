package ifrs.edu.avaliacao_mnr.repository;

import ifrs.edu.avaliacao_mnr.model.Project;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ProjectRepository extends JpaRepository<Project, Long> {
    Optional<Project> findByEventIdAndName(Long eventId, String name);

    Optional<Project> findByEventIdAndNameIgnoreCase(Long eventId, String name);

    List<Project> findByEventId(Long eventId);

    long countByEventIdAndMarkedForReviewTrue(Long eventId);

    @Query("""
        select count(p) from Project p where p.event.id = :eventId and not exists
        (select a.id from ProjectEvaluatorAssignment a where a.project = p)
        """)
    long countUnassignedByEventId(@Param("eventId") Long eventId);

    @Query("""
        select p from Project p where p.event.id = :eventId and not exists
        (select a.id from ProjectEvaluatorAssignment a where a.project = p)
        order by p.id
        """)
    List<Project> findUnassignedByEventId(@Param("eventId") Long eventId);

    // (Issue #44): versão paginada para o endpoint
    // GET /api/events/{eventId}/projects.
    Page<Project> findByEventId(Long eventId, Pageable pageable);
}
package ifrs.edu.avaliacao_mnr.repository;

import ifrs.edu.avaliacao_mnr.enums.EventStatus;
import ifrs.edu.avaliacao_mnr.enums.TriageStatus;
import ifrs.edu.avaliacao_mnr.model.Event;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.List;

@Repository
public interface EventRepository extends JpaRepository<Event, Long> {
    Optional<Event> findByName(String name);
    Optional<Event> findByNameIgnoreCase(String name);
    List<Event> findAllByStatus(EventStatus status);
    Optional<Event> findFirstByStatusOrderByDateDescIdDesc(EventStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from Event e where e.id = :id")
    Optional<Event> findByIdForUpdate(@Param("id") Long id);

    @Modifying
    @Query("""
        update Event e set e.triageStatus = :failed, e.triageHeartbeatAt = null, e.triageAttemptId = null
        where e.triageStatus = :processing and (e.triageHeartbeatAt is null or e.triageHeartbeatAt <= :cutoff)
        """)
    int expireTriage(@Param("processing") TriageStatus processing, @Param("failed") TriageStatus failed,
                     @Param("cutoff") OffsetDateTime cutoff);

    @Modifying
    @Query("""
        update Event e set e.triageStatus = :processing, e.triageHeartbeatAt = :now, e.triageAttemptId = :attempt
        where e.id = :id and e.triageStatus <> :processing
        """)
    int startTriage(@Param("id") Long id, @Param("attempt") String attempt,
                    @Param("now") OffsetDateTime now, @Param("processing") TriageStatus processing);

    @Modifying
    @Query("""
        update Event e set e.triageHeartbeatAt = :now
        where e.id = :id and e.triageStatus = :processing and e.triageAttemptId = :attempt
          and e.triageHeartbeatAt > :cutoff
        """)
    int heartbeatTriage(@Param("id") Long id, @Param("attempt") String attempt,
                        @Param("now") OffsetDateTime now, @Param("cutoff") OffsetDateTime cutoff,
                        @Param("processing") TriageStatus processing);

    @Modifying
    @Query("""
        update Event e set e.triageStatus = :status, e.triageHeartbeatAt = null, e.triageAttemptId = null
        where e.id = :id and e.triageStatus = :processing and e.triageAttemptId = :attempt
          and e.triageHeartbeatAt > :cutoff
        """)
    int finishTriage(@Param("id") Long id, @Param("attempt") String attempt,
                     @Param("status") TriageStatus status, @Param("cutoff") OffsetDateTime cutoff,
                     @Param("processing") TriageStatus processing);
}
package ifrs.edu.avaliacao_mnr.repository;

import ifrs.edu.avaliacao_mnr.enums.EventStatus;
import ifrs.edu.avaliacao_mnr.model.Event;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.List;

@Repository
public interface EventRepository extends JpaRepository<Event, Long> {
    Optional<Event> findByName(String name);
    Optional<Event> findByNameIgnoreCase(String name);
    List<Event> findAllByStatus(EventStatus status);
    Optional<Event> findFirstByStatusOrderByDateDescIdDesc(EventStatus status);
}
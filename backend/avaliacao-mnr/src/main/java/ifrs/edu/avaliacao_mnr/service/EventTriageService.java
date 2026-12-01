package ifrs.edu.avaliacao_mnr.service;

import ifrs.edu.avaliacao_mnr.enums.TriageStatus;
import ifrs.edu.avaliacao_mnr.repository.EventRepository;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.ScheduledThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

@Service
public class EventTriageService {
    private static final Logger log = LoggerFactory.getLogger(EventTriageService.class);
    private static final long EXPIRY_MINUTES = 10;
    private final EventRepository events;
    private final ScheduledThreadPoolExecutor heartbeats = new ScheduledThreadPoolExecutor(2);
    private final TransactionTemplate transactions;

    public EventTriageService(EventRepository events, PlatformTransactionManager manager) {
        this.events = events;
        this.transactions = new TransactionTemplate(manager);
        this.transactions.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        heartbeats.setRemoveOnCancelPolicy(true);
    }

    @Transactional
    public String begin(Long eventId) {
        OffsetDateTime now = now();
        expireAt(now);
        String attempt = UUID.randomUUID().toString();
        if (events.startTriage(eventId, attempt, now, TriageStatus.PROCESSING) != 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An import is already processing for this event");
        }
        return attempt;
    }

    public ScheduledFuture<?> startHeartbeat(Long eventId, String attempt) {
        return heartbeats.scheduleAtFixedRate(() -> {
            try {
                transactions.executeWithoutResult(status -> {
                    OffsetDateTime now = now();
                    if (events.heartbeatTriage(eventId, attempt, now, now.minusMinutes(EXPIRY_MINUTES),
                            TriageStatus.PROCESSING) != 1) {
                        log.warn("Triage heartbeat rejected for event {}", eventId);
                    }
                });
            } catch (RuntimeException e) {
                log.error("Triage heartbeat failed for event {}", eventId, e);
            }
        }, 30, 30, TimeUnit.SECONDS);
    }

    @Transactional
    public void complete(Long eventId, String attempt) {
        if (finish(eventId, attempt, TriageStatus.COMPLETED) != 1) {
            throw new IllegalStateException("Triage attempt expired or was superseded");
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void fail(Long eventId, String attempt) {
        if (finish(eventId, attempt, TriageStatus.FAILED) != 1) {
            log.warn("Could not mark triage attempt as failed for event {} because its lease was lost", eventId);
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void expire() {
        expireAt(now());
    }

    private void expireAt(OffsetDateTime now) {
        events.expireTriage(TriageStatus.PROCESSING, TriageStatus.FAILED, now.minusMinutes(EXPIRY_MINUTES));
    }

    private int finish(Long eventId, String attempt, TriageStatus status) {
        return events.finishTriage(eventId, attempt, status, now().minusMinutes(EXPIRY_MINUTES),
                TriageStatus.PROCESSING);
    }

    private static OffsetDateTime now() {
        return OffsetDateTime.now(ZoneOffset.UTC);
    }

    @PreDestroy
    void shutdown() {
        heartbeats.shutdown();
    }
}

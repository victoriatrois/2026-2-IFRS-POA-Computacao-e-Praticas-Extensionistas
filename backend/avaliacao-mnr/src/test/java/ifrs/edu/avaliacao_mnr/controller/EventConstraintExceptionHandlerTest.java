package ifrs.edu.avaliacao_mnr.controller;

import org.hibernate.exception.ConstraintViolationException;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;

import java.sql.SQLException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;

class EventConstraintExceptionHandlerTest {
    private final EventConstraintExceptionHandler handler = new EventConstraintExceptionHandler();

    @Test
    void mapsOnlySingleOpenEventConstraintToConflict() {
        DataIntegrityViolationException exception = violation("ux_events_single_open");
        var response = handler.handleIntegrityViolation(exception);
        assertEquals(HttpStatus.CONFLICT, response.getStatusCode());
        assertEquals("event_already_open", response.getBody().get("error"));
    }

    @Test
    void doesNotHideOtherIntegrityErrors() {
        DataIntegrityViolationException exception = violation("some_other_constraint");
        assertSame(exception, assertThrows(DataIntegrityViolationException.class,
                () -> handler.handleIntegrityViolation(exception)));
    }

    private DataIntegrityViolationException violation(String constraint) {
        return new DataIntegrityViolationException("database failure",
                new ConstraintViolationException("constraint failed", new SQLException(), constraint));
    }
}

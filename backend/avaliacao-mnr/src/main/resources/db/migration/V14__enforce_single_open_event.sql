UPDATE events
SET status = 'CLOSED'
WHERE status = 'OPEN'
  AND id <> (SELECT id FROM events WHERE status = 'OPEN' ORDER BY date DESC, id DESC LIMIT 1);

CREATE UNIQUE INDEX ux_events_single_open ON events (status) WHERE status = 'OPEN';

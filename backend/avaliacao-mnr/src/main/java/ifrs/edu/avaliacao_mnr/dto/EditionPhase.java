package ifrs.edu.avaliacao_mnr.dto;

import ifrs.edu.avaliacao_mnr.enums.EventPhase;
import ifrs.edu.avaliacao_mnr.enums.EventStatus;
import ifrs.edu.avaliacao_mnr.enums.PriorityAction;

import java.util.List;

public record EditionPhase (
    EventPhase phase,
    EventStatus eventStatus,
    String eventName,
    Integer editionYear,
    List<PriorityAction> priorityActions,
    List<HomeSection> homeSections) {}

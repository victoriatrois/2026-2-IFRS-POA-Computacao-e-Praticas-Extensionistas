package ifrs.edu.avaliacao_mnr.dto;

import ifrs.edu.avaliacao_mnr.enums.PriorityAction;

import java.util.List;

public record HomeSection (
    String icon,
    String title,
    String helpText,
    List<PriorityAction> priorityActions) {}

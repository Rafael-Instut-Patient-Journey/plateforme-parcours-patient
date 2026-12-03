import type { MilestoneQuestionnaire } from "../../../api/questionnaires";
import { formatDate } from "../../../lib/format";

/** The next milestone questionnaire still to come, if the pathway has one left. */
export function nextMilestone(list: MilestoneQuestionnaire[] | undefined): MilestoneQuestionnaire | undefined {
  return list?.find((m) => m.status === "upcoming");
}

/** "3 mars 2027" from a "YYYY-MM-DD" day: noon UTC keeps the day the same in Paris. */
export function formatMilestoneDay(day: string): string {
  return formatDate(`${day}T12:00:00Z`);
}

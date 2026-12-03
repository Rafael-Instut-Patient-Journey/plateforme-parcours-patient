import { describe, expect, it } from "vitest";

import type { EntryRequest } from "../api/patients";
import { suggestedStatus } from "./entryRequests";

function request(fields: Partial<EntryRequest>): EntryRequest {
  return {
    id: "r1",
    patient_id: "p1",
    patient_name: "Alex Synthetic",
    route: "partner_physician",
    referring_doctor: null,
    received_on: "2030-01-06",
    note: null,
    hdj_date: null,
    updated_at: "2030-01-08T09:00:00Z",
    status: "received",
    next_statuses: [],
    ...fields,
  } as EntryRequest;
}

describe("suggestedStatus", () => {
  it("picks the step the row names when the API allows it", () => {
    const allowed = ["awaiting_commission", "hdj_planned", "declined"] as EntryRequest["next_statuses"];

    expect(suggestedStatus(request({ route: "website", next_statuses: allowed }))).toBe("awaiting_commission");
    expect(suggestedStatus(request({ route: "partner_physician", next_statuses: allowed }))).toBe("hdj_planned");
    expect(
      suggestedStatus(
        request({ status: "hdj_planned", next_statuses: ["hdj_planned", "pathway_started", "withdrawn"] }),
      ),
    ).toBe("pathway_started");
  });

  it("falls back to the first allowed step, and to nothing when none is allowed", () => {
    expect(suggestedStatus(request({ route: "website", next_statuses: ["hdj_planned", "declined"] }))).toBe(
      "hdj_planned",
    );
    expect(suggestedStatus(request({ status: "declined", next_statuses: [] }))).toBe("");
  });
});

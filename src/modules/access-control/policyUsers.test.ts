import { describe, expect, it } from "vitest";
import { buildPolicyUserFields } from "@/modules/access-control/policyUsers";

describe("buildPolicyUserFields", () => {
  it("omits user fields when nothing is chosen and the rule never had them", () => {
    expect(
      buildPolicyUserFields({
        sourceUsers: [],
        destinationUsers: [],
        direction: "bi",
      }),
    ).toEqual({});
  });

  it("sends only the side that has users selected", () => {
    expect(
      buildPolicyUserFields({
        sourceUsers: ["user-1"],
        destinationUsers: [],
        direction: "in",
      }),
    ).toEqual({ sources_users: ["user-1"] });
  });

  it("swaps user sides for an outbound rule", () => {
    expect(
      buildPolicyUserFields({
        sourceUsers: ["user-src"],
        destinationUsers: ["user-dst"],
        direction: "out",
      }),
    ).toEqual({
      sources_users: ["user-dst"],
      destinations_users: ["user-src"],
    });
  });

  it("sends empty arrays to clear fields when the rule previously had users", () => {
    expect(
      buildPolicyUserFields({
        sourceUsers: [],
        destinationUsers: [],
        direction: "in",
        includeEmpty: true,
      }),
    ).toEqual({
      sources_users: [],
      destinations_users: [],
    });
  });
});

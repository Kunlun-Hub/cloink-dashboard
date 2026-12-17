import { PolicyRule } from "@/interfaces/Policy";

export type PolicyUserFields = Pick<
  PolicyRule,
  "sources_users" | "destinations_users"
>;

type Direction = "bi" | "in" | "out";

type Args = {
  sourceUsers?: string[] | null;
  destinationUsers?: string[] | null;
  // The editor lets the user pick a direction; "out" swaps the two sides
  // when the rule is saved, exactly like sources/destinations are swapped.
  direction: Direction;
  // Updates must clear users that were removed, so send the (possibly empty)
  // arrays when the stored rule already had the fields. Creates and drafts
  // leave them out when nothing is selected, keeping the payload unchanged
  // for servers that predate user-based rules.
  includeEmpty?: boolean;
};

// CLOINK: user-acl — builds the optional user fields of a policy rule. Shared
// by the draft payload (getPolicyData) and the save payload (submit) so both
// directions stay consistent.
export const buildPolicyUserFields = ({
  sourceUsers,
  destinationUsers,
  direction,
  includeEmpty = false,
}: Args): PolicyUserFields => {
  const sources = sourceUsers ?? [];
  const destinations = destinationUsers ?? [];

  const [resolvedSources, resolvedDestinations] =
    direction === "out" ? [destinations, sources] : [sources, destinations];

  const fields: PolicyUserFields = {};
  if (resolvedSources.length > 0 || includeEmpty) {
    fields.sources_users = [...resolvedSources];
  }
  if (resolvedDestinations.length > 0 || includeEmpty) {
    fields.destinations_users = [...resolvedDestinations];
  }
  return fields;
};

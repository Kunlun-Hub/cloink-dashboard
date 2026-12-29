import { Group } from "@/interfaces/Group";
import { PostureCheck } from "@/interfaces/PostureCheck";

export interface Policy {
  id?: string;
  name: string;
  description: string;
  enabled: boolean;
  query?: string;
  rules: PolicyRule[];
  source_posture_checks: string[] | PostureCheck[];
}

export interface PolicyRule {
  id?: string;
  name: string;
  description: string;
  enabled: boolean;
  sources: Group[] | string[] | null;
  destinations: Group[] | string[] | null;
  // CLOINK: user-acl — optional user ids the server resolves to the peers
  // owned by those users when it builds the network map. Absent on older
  // servers, which means "no user based sources/destinations".
  sources_users?: string[];
  destinations_users?: string[];
  bidirectional: boolean;
  action: string;
  protocol: Protocol;
  ports: string[];
  port_ranges?: PortRange[];
  sourceResource?: PolicyRuleResource;
  // CLOINK: policy-network-dest — legacy single destination target, kept for
  // policies created before destination_networks/destination_resources.
  destinationResource?: PolicyRuleResource;
  // CLOINK: policy-network-dest — destination network IDs whose enabled
  // resources are dynamically covered by the rule.
  destination_networks?: string[];
  // CLOINK: policy-network-dest — multiple destination resources (union with
  // destination_networks and destination groups).
  destination_resources?: PolicyRuleResource[];
  authorized_groups?: AuthorizedGroups;
}

export type AuthorizedGroups = Record<string, string[]>; // group_id, local machine usernames

export interface PortRange {
  start: number;
  end: number;
}

export interface PolicyRuleResource {
  id: string;
  type?: "domain" | "host" | "subnet" | "peer";
}

export type Protocol = "all" | "tcp" | "udp" | "icmp" | "netbird-ssh";

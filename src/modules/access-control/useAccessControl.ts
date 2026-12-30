import { notify } from "@components/Notification";
import { Direction } from "@components/ui/PolicyDirection";
import useFetchApi, { useApiCall } from "@utils/api";
import { merge, orderBy, uniqBy } from "lodash";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import { usePolicies } from "@/contexts/PoliciesProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { Group } from "@/interfaces/Group";
import {
  AuthorizedGroups,
  Policy,
  PolicyRule,
  PolicyRuleResource,
  PortRange,
  Protocol,
} from "@/interfaces/Policy";
import { PostureCheck } from "@/interfaces/PostureCheck";
import {
  getRuleDestinationNetworks,
  mergePolicyRuleResources,
} from "@/modules/access-control/policyTargets";
import { buildPolicyUserFields } from "@/modules/access-control/policyUsers";
import useGroupHelper from "@/modules/groups/useGroupHelper";
import { usePostureCheck } from "@/modules/posture-checks/usePostureCheck";

type Props = {
  policy?: Policy;
  postureCheckTemplates?: PostureCheck[];
  onSuccess?: (policy: Policy) => void;
  initialSourceGroups?: Group[] | string[];
  initialDestinationGroups?: Group[] | string[];
  initialName?: string;
  initialDescription?: string;
  initialProtocol?: Protocol;
  initialPorts?: number[];
  initialSourceResource?: PolicyRuleResource;
  initialDestinationResource?: PolicyRuleResource;
};

// TODO add reducer

export const useAccessControl = ({
  policy,
  postureCheckTemplates,
  initialSourceGroups,
  initialDestinationGroups,
  initialName,
  initialDescription,
  onSuccess,
  initialProtocol,
  initialPorts,
  initialSourceResource,
  initialDestinationResource,
}: Props = {}) => {
  const { t } = useI18n();
  const { data: allPostureChecks, isLoading: isPostureChecksLoading } =
    useFetchApi<PostureCheck[]>("/posture-checks");

  const [postureChecks, setPostureChecks] = useState<PostureCheck[]>([]);
  const postureChecksLoaded = useRef(false);

  const initialPostureChecks = useMemo(() => {
    const foundChecks =
      allPostureChecks?.filter((check) => {
        if (policy?.source_posture_checks) {
          if (
            policy.source_posture_checks.every((id) => typeof id === "string")
          ) {
            let checks = policy.source_posture_checks as string[];
            return checks.includes(check.id);
          } else {
            return policy.source_posture_checks.some((c) => {
              let policyCheck = c as PostureCheck;
              return policyCheck.id === check.id;
            });
          }
        }
        return false;
      }) || [];

    const templates = postureCheckTemplates || [];

    return merge(foundChecks, templates);
  }, [policy, allPostureChecks, postureCheckTemplates]);

  useEffect(() => {
    if (postureChecksLoaded.current) return;

    if (initialPostureChecks.length > 0) {
      postureChecksLoaded.current = true;
      setPostureChecks(initialPostureChecks);
    }
  }, [initialPostureChecks]);

  const { updatePolicy } = usePolicies();
  const firstRule = policy?.rules ? policy.rules[0] : undefined;

  const [enabled, setEnabled] = useState<boolean>(policy?.enabled ?? true);

  const [ports, setPorts] = useState<number[]>(() => {
    if (initialPorts) return initialPorts;
    if (!firstRule) return [];
    if (firstRule.ports == undefined) return [];
    if (firstRule.ports.length > 0) {
      return firstRule.ports.map((p) => Number(p));
    }
    return [];
  });

  const [portRanges, setPortRanges] = useState<PortRange[]>(() => {
    if (!firstRule) return [];
    if (firstRule.port_ranges == undefined) return [];
    if (firstRule.port_ranges.length > 0) {
      return firstRule.port_ranges;
    }
    return [];
  });

  const [protocol, setProtocol] = useState<Protocol>(
    firstRule ? firstRule.protocol : initialProtocol ?? "all",
  );
  const [direction, setDirection] = useState<Direction>(() => {
    if (!firstRule) return "bi";
    if (firstRule.bidirectional) return "bi";
    return "in";
  });
  const [name, setName] = useState(policy?.name || initialName || "");
  const [description, setDescription] = useState(
    policy?.description || initialDescription || "",
  );
  const { mutate } = useSWRConfig();

  const policyRequest = useApiCall<Policy>("/policies");

  const [
    sourceGroups,
    setSourceGroups,
    { getGroupsToUpdate: getSourceGroupsToUpdate },
  ] = useGroupHelper({
    initial: firstRule
      ? (firstRule.sources as Group[])
      : initialSourceGroups ?? [],
  });

  const [
    destinationGroups,
    setDestinationGroups,
    { getGroupsToUpdate: getDestinationGroupsToUpdate },
  ] = useGroupHelper({
    initial: firstRule
      ? (firstRule.destinations as Group[])
      : initialDestinationGroups ?? [],
  });

  // CLOINK: user-acl — selected users are kept as ids on the rule; the server
  // resolves them to their peers. Absent fields mean an older server.
  const [sourceUsers, setSourceUsers] = useState<string[]>(
    () => firstRule?.sources_users ?? [],
  );
  const [destinationUsers, setDestinationUsers] = useState<string[]>(
    () => firstRule?.destinations_users ?? [],
  );
  const hadUserFields =
    firstRule != null &&
    (firstRule.sources_users !== undefined ||
      firstRule.destinations_users !== undefined);

  const [sourceResource, setSourceResource] = useState(
    firstRule?.sourceResource ?? initialSourceResource,
  );

  // CLOINK: policy-network-dest — destination resources are multi-select and
  // may be combined with whole networks. A legacy policy's single
  // `destinationResource` is folded into the selection and preserved on save.
  const legacyDestinationResource = firstRule?.destinationResource;
  const [destinationResources, setDestinationResources] = useState<
    PolicyRuleResource[]
  >(() =>
    mergePolicyRuleResources(
      firstRule?.destination_resources,
      legacyDestinationResource ? [legacyDestinationResource] : undefined,
      initialDestinationResource ? [initialDestinationResource] : undefined,
    ),
  );
  const [destinationNetworks, setDestinationNetworks] = useState<string[]>(
    () => getRuleDestinationNetworks(firstRule),
  );

  const destinationResource =
    destinationResources.length === 1 ? destinationResources[0] : undefined;
  const setDestinationResource = (resource?: PolicyRuleResource) => {
    setDestinationResources(resource ? [resource] : []);
  };

  const [sshAccessType, setSshAccessType] = useState<"full" | "limited">(() => {
    if (protocol === "netbird-ssh") {
      return firstRule?.authorized_groups !== undefined &&
        Object.keys(firstRule?.authorized_groups).length > 0
        ? "limited"
        : "full";
    } else {
      return "full";
    }
  });

  const [sshAuthorizedGroups, setSshAuthorizedGroups] = useState<
    AuthorizedGroups | undefined
  >(firstRule?.authorized_groups);

  const { updateOrCreateAndNotify: checkToCreate } = usePostureCheck({});
  const createPostureChecksWithoutID = async () => {
    const checks = postureChecks.filter(
      (check) => check?.id === undefined || check?.id === "",
    );
    const createChecks = checks.map((check) => checkToCreate(check));
    return Promise.all(createChecks);
  };

  const getDestinationPayload = () => {
    const legacyStillSelected =
      !!legacyDestinationResource &&
      destinationResources.some(
        (resource) => resource.id === legacyDestinationResource.id,
      );
    const newResources = legacyStillSelected
      ? destinationResources.filter(
          (resource) => resource.id !== legacyDestinationResource.id,
        )
      : destinationResources;
    const hasNonPeerTarget =
      destinationNetworks.length > 0 ||
      destinationResources.some((resource) => resource.type !== "peer");
    const hasPeerTarget = destinationResources.some(
      (resource) => resource.type === "peer",
    );
    return {
      legacyDestinationResource: legacyStillSelected
        ? legacyDestinationResource
        : undefined,
      destination_resources: newResources,
      destination_networks: destinationNetworks,
      hasNonPeerTarget,
      hasPeerTarget,
    };
  };

  const getDestinationGroupsPayload = (
    destinations: (Group | string)[],
    payload: ReturnType<typeof getDestinationPayload>,
  ) => {
    if (payload.hasNonPeerTarget) return undefined;
    if (payload.hasPeerTarget) {
      return destinations.length > 0 ? destinations : undefined;
    }
    return destinations;
  };

  const getPolicyData = () => {
    let sources = sourceGroups;
    let destinations = destinationGroups;
    if (direction == "out") {
      const tmp = sourceGroups;
      sources = destinations;
      destinations = tmp;
    }

    const [newPorts, newPortRanges] = parseAccessControlPorts(
      ports,
      portRanges,
    );
    const destinationPayload = getDestinationPayload();

    // CLOINK: user-acl — drafts keep the selected users so the final save
    // still knows about them; netbird-ssh rules never carry users.
    const userFields =
      protocol === "netbird-ssh"
        ? {}
        : buildPolicyUserFields({
            sourceUsers,
            destinationUsers,
            direction,
            includeEmpty: hadUserFields,
          });

    return {
      name,
      description,
      enabled,
      source_posture_checks: postureChecks,
      rules: [
        {
          bidirectional: direction == "bi",
          description,
          name,
          // CLOINK: user-acl — a peer device combines with groups, so groups
          // stay in the payload; a network resource replaces them.
          // CLOINK: policy-network-dest — networks and multiple resources use
          // the destination target lists; the legacy single resource is kept
          // only when it came from the loaded policy.
          sources: groupsForPayload(sourceResource, sources),
          destinations: getDestinationGroupsPayload(
            destinations,
            destinationPayload,
          ),
          sourceResource: sourceResource || undefined,
          destinationResource: destinationPayload.legacyDestinationResource,
          destination_resources: destinationPayload.destination_resources,
          destination_networks: destinationPayload.destination_networks,
          action: "accept",
          protocol,
          enabled,
          ports: newPorts,
          port_ranges: newPortRanges,
          authorized_groups: sshAuthorizedGroups,
          ...userFields,
        },
      ],
    } as Policy;
  };

  const submit = async () => {
    const g1 = getSourceGroupsToUpdate();
    const g2 = getDestinationGroupsToUpdate();
    const createOrUpdateGroups = uniqBy([...g1, ...g2], "name").map(
      (g) => g.promise,
    );
    const groups = await Promise.all(
      createOrUpdateGroups.map((call) => call()),
    ).then((groups) => {
      mutate("/groups");
      return groups;
    });

    let hasError = false;
    let allChecks = postureChecks;
    await createPostureChecksWithoutID()
      .then((checks) => {
        allChecks = [...allChecks, ...(checks as PostureCheck[])];
      })
      .catch((e) => {
        hasError = true;
        console.error(e);
      });
    if (hasError) return;

    let sources = sourceGroups
      .map((g) => {
        const find = groups.find((group) => group.name === g.name);
        return find?.id;
      })
      .filter((g) => g !== undefined) as string[];
    let destinations = destinationGroups
      .map((g) => {
        const find = groups.find((group) => group.name === g.name);
        return find?.id;
      })
      .filter((g) => g !== undefined) as string[];

    if (direction == "out") {
      const tmp = sources;
      sources = destinations;
      destinations = tmp;
    }

    let [newPorts, newPortRanges] = parseAccessControlPorts(ports, portRanges);

    let authorizedGroups: AuthorizedGroups = {};
    if (protocol === "netbird-ssh") {
      newPorts = ["22"];
      newPortRanges = [];

      const isEmpty =
        !sshAuthorizedGroups ||
        Object.keys(sshAuthorizedGroups).length === 0 ||
        sshAccessType === "full";

      if (!isEmpty) {
        Object.entries(sshAuthorizedGroups).reduce(
          (acc, [groupName, usernames]) => {
            const group = groups?.find((group) => group.name === groupName);
            if (group?.id) {
              authorizedGroups[group.id] = usernames;
            }
            return acc;
          },
          {} as AuthorizedGroups,
        );
      } else {
        authorizedGroups = {};
      }
    }

    // CLOINK: user-acl — when the stored rule already had user fields, send
    // the possibly empty arrays so removing a user clears it server-side.
    // Rules that never had the fields keep today's payload untouched.
    const userFields =
      protocol === "netbird-ssh"
        ? {}
        : buildPolicyUserFields({
            sourceUsers,
            destinationUsers,
            direction,
            includeEmpty: hadUserFields,
          });
    const destinationPayload = getDestinationPayload();

    const policyObj = {
      name,
      description,
      enabled,
      source_posture_checks: postureChecks
        ? postureChecks.map((c) => c.id)
        : undefined,
      rules: [
        {
          bidirectional: direction == "bi",
          description,
          name,
          action: "accept",
          protocol,
          enabled,
          // CLOINK: user-acl — a peer device combines with groups, so groups
          // stay in the payload; a network resource replaces them.
          // CLOINK: policy-network-dest — networks and multiple resources use
          // the destination target lists; the legacy single resource is kept
          // only when it came from the loaded policy.
          sources: groupsForPayload(sourceResource, sources),
          destinations: getDestinationGroupsPayload(
            destinations,
            destinationPayload,
          ),
          sourceResource: sourceResource || undefined,
          destinationResource: destinationPayload.legacyDestinationResource,
          destination_resources: destinationPayload.destination_resources,
          destination_networks: destinationPayload.destination_networks,
          ports: newPorts,
          port_ranges: newPortRanges,
          authorized_groups:
            protocol === "netbird-ssh" ? authorizedGroups : undefined,
          ...userFields,
        },
      ],
    } as Policy;

    if (policy && policy?.id !== undefined) {
      updatePolicy(
        policy,
        policyObj,
        (p) => {
          mutate("/policies");
          onSuccess && onSuccess(p);
        },
        t("accessControl.policySaved"),
      );
    } else {
      notify({
        title: t("accessControl.createdTitle"),
        description: t("accessControl.createdDescription"),
        loadingMessage: t("accessControl.creating"),
        promise: policyRequest.post(policyObj).then((policy) => {
          mutate("/policies");
          onSuccess && onSuccess(policy);
        }),
      });
    }
  };

  const hasPortSupport = (p: Protocol) => p === "tcp" || p === "udp";
  const portDisabled = !hasPortSupport(protocol);

  const hasNonPeerDestinationTarget =
    destinationNetworks.length > 0 ||
    destinationResources.some((resource) => resource.type !== "peer");
  const hasPeerDestinationTarget = destinationResources.some(
    (resource) => resource.type === "peer",
  );

  const destinationHasResources = useMemo(() => {
    if (hasNonPeerDestinationTarget) return true;
    // CLOINK: policy-network-dest — a peer destination keeps the legacy peer
    // behaviour: it may coexist with groups, so group resource counts do not
    // force the one-way resource restriction.
    if (hasPeerDestinationTarget) return false;

    return destinationGroups.some((group) => {
      if (group.resources_count !== undefined) {
        return group.resources_count > 0;
      }
      if (group.resources && Array.isArray(group.resources)) {
        return group.resources.length > 0;
      }
      return false;
    });
  }, [destinationGroups, hasNonPeerDestinationTarget, hasPeerDestinationTarget]);

  const destinationOnlyResources = useMemo(() => {
    if (hasNonPeerDestinationTarget) return true;
    if (hasPeerDestinationTarget) return false;

    return (
      destinationGroups.length > 0 &&
      destinationGroups.every((group) => {
        const hasPeers =
          group.peers_count !== undefined
            ? group.peers_count > 0
            : group.peers &&
              Array.isArray(group.peers) &&
              group.peers.length > 0;
        const hasResources =
          group.resources_count !== undefined
            ? group.resources_count > 0
            : group.resources &&
              Array.isArray(group.resources) &&
              group.resources.length > 0;

        return hasResources && !hasPeers;
      })
    );
  }, [destinationGroups, hasNonPeerDestinationTarget, hasPeerDestinationTarget]);

  useEffect(() => {
    if (destinationOnlyResources && direction !== "in") {
      setDirection("in");
    }
  }, [destinationOnlyResources, direction, setDirection]);

  return {
    protocol,
    setProtocol,
    direction,
    setDirection,
    name,
    setName,
    description,
    setDescription,
    enabled,
    setEnabled,
    ports,
    setPorts,
    portRanges,
    setPortRanges,
    sourceGroups,
    setSourceGroups,
    destinationGroups,
    setDestinationGroups,
    // CLOINK: user-acl — user ids selected for each side of the rule.
    sourceUsers,
    setSourceUsers,
    destinationUsers,
    setDestinationUsers,
    postureChecks,
    setPostureChecks,
    submit,
    getPolicyData,
    portDisabled,
    isPostureChecksLoading,
    sourceResource,
    setSourceResource,
    destinationResource,
    setDestinationResource,
    // CLOINK: policy-network-dest — multi destination targets.
    destinationResources,
    setDestinationResources,
    destinationNetworks,
    setDestinationNetworks,
    destinationHasResources,
    destinationOnlyResources,
    hasPortSupport,
    sshAccessType,
    setSshAccessType,
    sshAuthorizedGroups,
    setSshAuthorizedGroups,
  } as const;
};

// CLOINK: user-acl — groups travel alongside a peer resource but not alongside
// a non-peer network resource, which replaces the group list.
const groupsForPayload = <T,>(
  resource: PolicyRuleResource | undefined,
  groups: T[],
): T[] | undefined => {
  if (!resource) return groups;
  if (resource.type !== "peer") return undefined;
  return groups.length > 0 ? groups : undefined;
};

const parseAccessControlPorts = (ports: number[], portRanges: PortRange[]) => {
  const hasRanges = portRanges.length > 0;
  const hasPorts = ports.length > 0;
  if (!hasPorts && !hasRanges) return [undefined, undefined];
  if (!hasRanges) return [ports.map(String), undefined];
  if (!hasPorts) return [undefined, portRanges];

  const portRangesFromPorts = ports.map((port) => ({
    start: port,
    end: port,
  })) as PortRange[];

  const allRanges = [...portRanges, ...portRangesFromPorts];
  return [undefined, allRanges];
};

export const parsePortsToStrings = (rule?: PolicyRule): string[] => {
  if (!rule) return [];
  const ports = rule?.ports ?? [];
  const portRanges =
    rule?.port_ranges?.map((r) => {
      if (r.start === r.end) return `${r.start}`;
      return `${r.start}-${r.end}`;
    }) ?? [];
  return orderBy(
    [...portRanges, ...ports],
    [(p) => Number(p.split("-")[0])],
    ["asc"],
  );
};

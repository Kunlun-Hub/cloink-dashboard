import Badge from "@components/Badge";
import { Checkbox } from "@components/Checkbox";
import { CommandItem } from "@components/Command";
import { DropdownInfoText } from "@components/DropdownInfoText";
import FullTooltip from "@components/FullTooltip";
import InlineLink from "@components/InlineLink";
import { Popover, PopoverContent, PopoverTrigger } from "@components/Popover";
import { Radio, RadioItem } from "@components/Radio";
import { ScrollArea } from "@components/ScrollArea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@components/Tabs";
import { AccessControlGroupCount } from "@components/ui/AccessControlGroupCount";
import {
  collapseBadges,
  collapseTargetBadges,
} from "@components/ui/collapseBadges";
import { CollapsedBadge } from "@components/ui/CollapsedBadge";
import GroupBadge from "@components/ui/GroupBadge";
import GroupBadgeWithEditPeers from "@components/ui/GroupBadgeWithEditPeers";
import ResourceBadge from "@components/ui/ResourceBadge";
import TextWithTooltip from "@components/ui/TextWithTooltip";
import TruncatedText from "@components/ui/TruncatedText";
import UserBadge, { userBadgeLabel } from "@components/ui/UserBadge";
import { VirtualScrollAreaList } from "@components/VirtualScrollAreaList";
import { useSearch } from "@hooks/useSearch";
import useSortedDropdownOptions from "@hooks/useSortedDropdownOptions";
import { IconArrowBack } from "@tabler/icons-react";
import useFetchApi from "@utils/api";
import { cn } from "@utils/helpers";
import { Command, CommandGroup, CommandInput, CommandList } from "cmdk";
import { orderBy, sortBy, trim, unionBy } from "lodash";
import {
  ChevronsUpDown,
  FolderGit2,
  GlobeIcon,
  Layers3,
  Layers3Icon,
  MonitorSmartphoneIcon,
  NetworkIcon,
  SearchIcon,
  ServerIcon,
  ShieldCheck,
  UsersIcon,
  WorkflowIcon,
  XIcon,
} from "lucide-react";
import * as React from "react";
import { Fragment, useEffect, useMemo, useState } from "react";
import Skeleton from "react-loading-skeleton";
import NetworkRoutesIcon from "@/assets/icons/NetworkRoutesIcon";
import { useGroups } from "@/contexts/GroupsProvider";
import { usePermissions } from "@/contexts/PermissionsProvider";
import { useUsers } from "@/contexts/UsersProvider";
import { useElementSize } from "@/hooks/useElementSize";
import { useI18n } from "@/i18n/I18nProvider";
import type { Group, GroupPeer, GroupResource } from "@/interfaces/Group";
import { Network, NetworkResource } from "@/interfaces/Network";
import type { Peer } from "@/interfaces/Peer";
import { Policy, PolicyRuleResource } from "@/interfaces/Policy";
import { User } from "@/interfaces/User";
import { PeerOperatingSystemIcon } from "@/modules/peers/PeerOperatingSystemIcon";
import {
  getPeerOwnerLabel,
  getPeerOwnerSearchText,
  withPeerOwner,
} from "@/modules/peers/peerOwner";
import { HorizontalUsersStack } from "@/modules/users/HorizontalUsersStack";
import { SmallUserAvatar } from "@/modules/users/SmallUserAvatar";
import { localizeGroupName } from "@/utils/serverLabels";

export type PeerGroupSelectorTab =
  | "peers"
  | "groups"
  | "resources"
  | "networks"
  | "clusters"
  // CLOINK: user-acl — user ids are a fourth kind of selectable side.
  | "users";

export const getOpeningTab = (params: {
  currentTab: PeerGroupSelectorTab;
  hasResource: boolean;
  resourceType?: "peer" | string;
  hasSelectedCluster: boolean;
  showClusters: boolean;
  showPeers: boolean;
  showResources: boolean;
  hideGroupsTab: boolean;
  showUsers?: boolean;
  showNetworks?: boolean;
  hasNetworks?: boolean;
  tabOrder?: PeerGroupSelectorTab[];
  initialTab?: PeerGroupSelectorTab;
}): PeerGroupSelectorTab => {
  const {
    currentTab,
    hasResource,
    resourceType,
    hasSelectedCluster,
    showClusters,
    showPeers,
    showResources,
    hideGroupsTab,
    showUsers = false,
    showNetworks = false,
    hasNetworks = false,
    tabOrder,
    initialTab,
  } = params;

  const renderable = (tab: PeerGroupSelectorTab): boolean => {
    if (tabOrder && !tabOrder.includes(tab)) return false;
    if (tab === "groups") return !hideGroupsTab;
    if (tab === "peers") return showPeers;
    if (tab === "resources") return showResources;
    if (tab === "networks") return showNetworks;
    if (tab === "users") return showUsers;
    return showClusters;
  };

  const defaultTab = (): PeerGroupSelectorTab => {
    if (initialTab) return initialTab;
    if (tabOrder?.[0]) return tabOrder[0];
    if (hideGroupsTab)
      return showPeers
        ? "peers"
        : showResources
          ? "resources"
          : showNetworks
            ? "networks"
            : showUsers
              ? "users"
              : "resources";
    return "groups";
  };

  if (hasResource) {
    if (resourceType === "peer") return showPeers ? "peers" : defaultTab();
    return showResources ? "resources" : defaultTab();
  }
  if (hasNetworks && showNetworks) return "networks";
  if (hasSelectedCluster && showClusters) return "clusters";
  if (renderable(currentTab)) return currentTab;
  if (initialTab && renderable(initialTab)) return initialTab;
  return defaultTab();
};

export type ClusterOption = {
  /** Apex domain; also what downstream stores in target_id / proxy_cluster. */
  domain: string;
  /** Human-friendly label; falls back to domain. */
  label?: string;
};

const groupsSearchPredicate = (item: Group, query: string) => {
  const lowerCaseQuery = query.toLowerCase();
  if (item.name.toLowerCase().includes(lowerCaseQuery)) return true;
  return item?.id?.toLowerCase().includes(lowerCaseQuery) ?? false;
};

// CLOINK: user-acl — service users own no personal peers, so they are not
// offered as policy sources/destinations.
export const getSelectableUsers = (users?: User[]) =>
  orderBy(
    (users ?? []).filter((user) => !user.is_service_user),
    ["name"],
  );

export const usersSearchPredicate = (item: User, query: string) => {
  const lowerCaseQuery = query.toLowerCase();
  if (item.name?.toLowerCase().includes(lowerCaseQuery)) return true;
  return item.email?.toLowerCase().includes(lowerCaseQuery) ?? false;
};

interface MultiSelectProps {
  values: Group[];
  onChange: React.Dispatch<React.SetStateAction<Group[]>>;
  peer?: Peer;
  max?: number;
  disabled?: boolean;
  popoverWidth?: "auto" | number;
  hideAllGroup?: boolean;
  showPeerCount?: boolean;
  disableInlineRemoveGroup?: boolean;
  saveGroupAssignments?: boolean;
  showRoutes?: boolean;
  disabledGroups?: Group[];
  "data-testid"?: string;
  showResourceCounter?: boolean;
  showResources?: boolean;
  showPeers?: boolean;
  showPeerCounter?: boolean;
  hideGroupsTab?: boolean;
  tabOrder?: PeerGroupSelectorTab[];
  // Tab the dropdown opens on; unlike tabOrder it doesn't reorder triggers.
  initialTab?: PeerGroupSelectorTab;
  closeOnSelect?: boolean;
  showClusters?: boolean;
  /** Clusters offered in the Clusters tab. When empty the tab is hidden. */
  clusters?: ClusterOption[];
  selectedCluster?: string;
  onClusterChange?: (cluster?: string) => void;
  resource?: PolicyRuleResource;
  onResourceChange?: (resource?: PolicyRuleResource) => void;
  // CLOINK: policy-network-dest — multi-select destination resources and
  // whole networks. Passing onSelectedResourcesChange enables multi mode;
  // omitting them keeps the single resource selector used by the source side.
  selectedResources?: PolicyRuleResource[];
  onSelectedResourcesChange?: React.Dispatch<
    React.SetStateAction<PolicyRuleResource[]>
  >;
  selectedNetworks?: string[];
  onSelectedNetworksChange?: React.Dispatch<React.SetStateAction<string[]>>;
  showNetworks?: boolean;
  // CLOINK: policy-network-dest — networks pending deletion (control center
  // draft) stay hidden from the picker until the changeset is deployed/discarded.
  hiddenNetworkIds?: string[];
  placeholder?: React.ReactNode | string;
  customTrigger?: React.ReactNode;
  align?: "start" | "end";
  side?: "top" | "bottom";
  users?: User[];
  // CLOINK: user-acl — adds a Users tab that stores user ids separately from
  // groups, so the server can resolve them to their peers.
  showUsersTab?: boolean;
  selectedUsers?: string[];
  onSelectedUsersChange?: React.Dispatch<React.SetStateAction<string[]>>;
  placeholderForSearch?: string;
  resourceIds?: string[];
  // Limit the Groups tab to these ids (names for draft groups). Also
  // disables inline group creation.
  groupIds?: string[];
  additionalResources?: NetworkResource[];
  // Extra peers alongside the fetched ones (e.g. draft placeholder peers).
  additionalPeers?: Peer[];
  policies?: Policy[];
}
export function PeerGroupSelector({
  onChange,
  values,
  peer = undefined,
  max,
  disabled = false,
  popoverWidth = "auto",
  hideAllGroup = false,
  showPeerCount = false,
  disableInlineRemoveGroup = false,
  saveGroupAssignments = true,
  showRoutes = false,
  disabledGroups,
  "data-testid": dataTestId = "group-selector-dropdown",
  showResourceCounter = true,
  showResources = false,
  showPeers = false,
  showPeerCounter = true,
  hideGroupsTab = false,
  tabOrder,
  initialTab,
  closeOnSelect = false,
  resource,
  onResourceChange,
  selectedResources,
  onSelectedResourcesChange,
  selectedNetworks,
  onSelectedNetworksChange,
  showNetworks = false,
  hiddenNetworkIds,
  placeholder,
  customTrigger,
  align = "start",
  side = "bottom",
  users,
  showUsersTab = false,
  selectedUsers,
  onSelectedUsersChange,
  placeholderForSearch,
  resourceIds,
  groupIds,
  additionalResources,
  additionalPeers,
  policies,
  showClusters = false,
  clusters,
  selectedCluster,
  onClusterChange,
}: Readonly<MultiSelectProps>) {
  const { t } = useI18n();
  // Network resources sit behind the networks permission; callers without
  // it (e.g. agent_network_admin opening the policy modal) get a plain
  // group selector instead of a 403.
  const { permission } = usePermissions();
  const { users: allUsers, isLoading: isUsersLoading } = useUsers();
  const selectableUsers = useMemo(
    () => getSelectableUsers(allUsers),
    [allUsers],
  );
  const selectedUserIds = useMemo(
    () => selectedUsers ?? [],
    [selectedUsers],
  );
  const selectedUserList = useMemo(
    () =>
      selectedUserIds.map((id) => ({
        id,
        user: allUsers?.find((user) => user.id === id),
      })),
    [selectedUserIds, allUsers],
  );

  // CLOINK: user-acl — the trigger keeps at most 4 badges (2 groups + up to
  // 3 users, capped at 4) and expands to the full, removable list on +N.
  const [expandedSelection, setExpandedSelection] = useState(false);
  const collapsibleUsers = showUsersTab ? selectedUserList : [];
  const collapsedSelection = collapseBadges(values, collapsibleUsers);
  const visibleGroups = expandedSelection
    ? values
    : collapsedSelection.visibleGroups;
  const visibleUsers = expandedSelection
    ? collapsibleUsers
    : collapsedSelection.visibleUsers;
  const hiddenSelectionCount = expandedSelection
    ? 0
    : collapsedSelection.hiddenCount;
  const hiddenSelectionNames = expandedSelection
    ? []
    : [
        ...collapsedSelection.hiddenGroups.map((group) =>
          localizeGroupName(group.name, t),
        ),
        ...collapsedSelection.hiddenUsers.map(({ id, user }) =>
          userBadgeLabel(user, id),
        ),
      ];
  const { data: fetchedResources, isLoading: isResourcesLoading } = useFetchApi<
    NetworkResource[]
  >("/networks/resources", false, true, !!permission?.networks?.read);
  const { data: fetchedNetworks, isLoading: isNetworksLoading } = useFetchApi<
    Network[]
  >(
    "/networks",
    false,
    true,
    !!permission?.networks?.read && showNetworks,
  );
  const availableNetworks = useMemo(
    () =>
      fetchedNetworks?.filter(
        (network) =>
          !hiddenNetworkIds?.includes(network.id),
      ),
    [fetchedNetworks, hiddenNetworkIds],
  );

  const multiResourceMode = onSelectedResourcesChange != null;
  const selectedResourceList = selectedResources ?? [];
  const selectedNetworkIds = selectedNetworks ?? [];

  const resources = useMemo(() => {
    if (!additionalResources?.length) return fetchedResources;
    const additional = additionalResources.filter(
      (ar) => !fetchedResources?.some((r) => r.id === ar.id),
    );
    return [...(fetchedResources || []), ...additional];
  }, [fetchedResources, additionalResources]);

  const { data: fetchedPeers, isLoading: isPeersLoading } =
    useFetchApi<Peer[]>("/peers");

  const peers = useMemo(() => {
    if (!additionalPeers?.length) {
      return fetchedPeers?.map((peer) => withPeerOwner(peer, allUsers));
    }
    const additional = additionalPeers.filter(
      (ap) => !fetchedPeers?.some((p) => p.id === ap.id),
    );
    return [...(fetchedPeers || []), ...additional].map((peer) =>
      withPeerOwner(peer, allUsers),
    );
  }, [fetchedPeers, additionalPeers, allUsers]);

  const { groups, dropdownOptions, setDropdownOptions, addDropdownOptions } =
    useGroups();

  const resourceLabel = (ruleResource: PolicyRuleResource) => {
    if (ruleResource.type === "peer") {
      return (
        peers?.find((peer) => peer.id === ruleResource.id)?.name ??
        ruleResource.id
      );
    }
    return (
      resources?.find((resource) => resource.id === ruleResource.id)?.name ??
      ruleResource.id
    );
  };
  const networkLabel = (networkId: string) =>
    fetchedNetworks?.find((network) => network.id === networkId)?.name ??
    networkId;

  const targetEntries = useMemo(
    () => [
      ...selectedNetworkIds.map((id) => ({
        kind: "network" as const,
        id,
        name: networkLabel(id),
      })),
      ...selectedResourceList.map((ruleResource) => ({
        kind: "resource" as const,
        id: ruleResource.id,
        name: resourceLabel(ruleResource),
        ruleResource,
      })),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedNetworkIds, selectedResourceList, resources, peers, fetchedNetworks],
  );
  const collapsedTargets = collapseTargetBadges(targetEntries, 2);
  const visibleTargets = expandedSelection
    ? targetEntries
    : collapsedTargets.visible;
  const hiddenTargets = expandedSelection ? [] : collapsedTargets.hidden;
  const totalHiddenCount = hiddenSelectionCount + hiddenTargets.length;
  const totalHiddenNames = [
    ...hiddenSelectionNames,
    ...hiddenTargets.map((entry) => entry.name),
  ];

  const clearExclusiveDestinationTargets = () => {
    if (
      onSelectedResourcesChange &&
      selectedResourceList.some((item) => item.type !== "peer")
    ) {
      onSelectedResourcesChange((previous) =>
        previous.filter((item) => item.type === "peer"),
      );
    } else if (resource && resource.type !== "peer") {
      onResourceChange?.(undefined);
    }
    if (onSelectedNetworksChange && selectedNetworkIds.length > 0) {
      onSelectedNetworksChange([]);
    }
  };

  const searchRef = React.useRef<HTMLInputElement>(null);

  const [inputRef, { width }] = useElementSize<
    HTMLButtonElement | HTMLSpanElement
  >();

  const [open, setOpen] = useState(false);

  const visibleDropdownOptions = useMemo(() => {
    let options = hideAllGroup
      ? dropdownOptions.filter((g) => g.name !== "All")
      : dropdownOptions;
    if (groupIds) {
      options = options.filter((g) => groupIds.includes(g.id ?? g.name));
    }
    return options;
  }, [dropdownOptions, hideAllGroup, groupIds]);

  const sortedDropdownOptions = useSortedDropdownOptions(
    visibleDropdownOptions,
    values,
    open,
  );

  const [filteredGroups, search, setSearch] = useSearch(
    sortedDropdownOptions,
    groupsSearchPredicate,
    { filter: true, debounce: 150 },
  );

  useEffect(() => {
    if (!groups) return;
    const sortedGroups = sortBy([...groups], "name");

    const clientGroups = dropdownOptions.filter(
      (group) => group.keepClientState,
    );
    let uniqueGroups = unionBy(sortedGroups, dropdownOptions, "name");
    uniqueGroups = unionBy(clientGroups, uniqueGroups, "name");

    setDropdownOptions(uniqueGroups);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups]);

  const toggleGroupByName = (name: string) => {
    const isSelected = values.find((group) => group.name == name) != undefined;
    if (isSelected) {
      deselectGroup(name);
    } else {
      selectGroup(name);
    }
  };

  const selectGroup = (name: string) => {
    // CLOINK: user-acl — groups coexist with users and a single peer device;
    // only non-peer network/resource targets replace the selected groups.
    clearExclusiveDestinationTargets();
    const group = groups?.find((group) => group.name == name);
    const option = dropdownOptions.find((option) => option.name == name);
    const groupPeers: GroupPeer[] | undefined =
      (group?.peers as GroupPeer[]) || [];
    const groupResources: GroupResource[] | undefined =
      (group?.resources as GroupResource[]) || [];

    if (peer) {
      const peerInGroup = groupPeers?.find((p) => p?.id === peer?.id);
      if (!peerInGroup) {
        groupPeers?.push({
          id: peer?.id as string,
          name: peer?.name,
        });
      }
    }

    if (!group && !option) {
      addDropdownOptions([
        { name: name, peers: groupPeers, resources: groupResources },
      ]);
    }

    if (max == 1 && values.length == 1) {
      onChange([
        {
          name: name,
          id: group?.id,
          peers: groupPeers,
          resources: groupResources,
        },
      ]);
    } else {
      onChange((previous) => [
        ...previous,
        {
          name: name,
          id: group?.id,
          peers: groupPeers,
          resources: groupResources,
        },
      ]);
    }

    if (max == 1) setOpen(false);
  };

  const deselectGroup = (name: string) => {
    onChange((previous) => {
      return previous.filter((group) => group.name != name);
    });
  };

  const searchedGroupNotFound = useMemo(() => {
    const isSearching = search.length > 0;
    const groupDoesNotExist =
      dropdownOptions.filter((item) => item.name == trim(search)).length == 0;
    const isAllGroup = search.toLowerCase() == "all";
    return isSearching && groupDoesNotExist && !isAllGroup && !groupIds;
  }, [search, dropdownOptions, groupIds]);

  const [slice, setSlice] = useState(10);

  const getDefaultTab = (): PeerGroupSelectorTab => {
    if (initialTab) return initialTab;
    if (tabOrder?.[0]) return tabOrder[0];
    if (hideGroupsTab)
      return showPeers
        ? "peers"
        : showResources
          ? "resources"
          : showNetworks
            ? "networks"
            : showUsersTab
              ? "users"
              : "resources";
    return "groups";
  };

  const [tab, setTab] = useState<PeerGroupSelectorTab>(getDefaultTab);

  useEffect(() => {
    if (open) {
      setTimeout(() => {
        setSlice(dropdownOptions.length);
      }, 100);
    } else {
      setSlice(10);
    }
  }, [open, dropdownOptions]);

  const onPeerAssignmentChange = (oldGroup: Group, newGroup: Group) => {
    const filtered = values.filter((group) => group.name !== oldGroup.name);
    const union = unionBy([newGroup], filtered, "name");
    onChange(union);
  };

  useEffect(() => {
    setSearch("");
    setTimeout(() => {
      searchRef.current?.focus();
    }, 0);
  }, [tab]);

  const searchPlaceholder = useMemo(() => {
    if (tab === "groups")
      return placeholderForSearch ?? t("peerGroupSelector.searchGroups");
    if (tab === "resources") return t("peerGroupSelector.searchResource");
    if (tab === "networks") return t("peerGroupSelector.searchNetwork");
    if (tab === "peers") return t("peerGroupSelector.searchPeer");
    if (tab === "users") return t("peerGroupSelector.searchUser");
    if (tab === "clusters") return t("peerGroupSelector.searchCluster");
    return t("peerGroupSelector.search");
  }, [tab, placeholderForSearch, t]);

  const filteredClusters = useMemo(() => {
    if (!clusters || clusters.length === 0) return [];
    if (!search) return clusters;
    const q = search.toLowerCase();
    return clusters.filter(
      (c) =>
        c.domain.toLowerCase().includes(q) ||
        c.label?.toLowerCase().includes(q),
    );
  }, [clusters, search]);

  const selectCluster = (cluster?: ClusterOption) => {
    onClusterChange?.(cluster?.domain);
    onChange([]);
    // CLOINK: user-acl — a cluster replaces whatever side was selected.
    onSelectedUsersChange?.([]);
    clearExclusiveDestinationTargets();
    if (closeOnSelect) {
      setOpen(false);
    }
  };

  const toRuleResource = (networkResource: NetworkResource): PolicyRuleResource => ({
    id: networkResource.id,
    type: networkResource.type,
  });

  const toggleMultiResource = (next: PolicyRuleResource) => {
    if (!onSelectedResourcesChange) return;
    const exists = selectedResourceList.some((item) => item.id === next.id);
    // CLOINK: policy-network-dest — non-peer resources replace groups/users;
    // a peer device still combines with groups and users.
    if (!exists && next.type !== "peer") {
      onChange([]);
      onSelectedUsersChange?.([]);
      if (resource && resource.type !== "peer") {
        onResourceChange?.(undefined);
      }
    }
    onSelectedResourcesChange((previous) => {
      const without = previous.filter((item) => item.id !== next.id);
      return exists ? without : [...without, next];
    });
    if (!exists && closeOnSelect) {
      setOpen(false);
    }
  };

  const removeMultiResource = (id: string) => {
    onSelectedResourcesChange?.((previous) =>
      previous.filter((item) => item.id !== id),
    );
  };

  const selectResource = (networkResource?: NetworkResource) => {
    if (onSelectedResourcesChange) {
      if (networkResource) toggleMultiResource(toRuleResource(networkResource));
      return;
    }
    onResourceChange?.(
      networkResource ? toRuleResource(networkResource) : undefined,
    );
    // CLOINK: user-acl — a non-peer network resource replaces groups/users.
    // Removing a resource badge only clears the resource so groups/users stay.
    if (networkResource) {
      onChange([]);
      onSelectedUsersChange?.([]);
    }
    if (closeOnSelect) {
      setOpen(false);
    }
  };

  const selectPeer = (peer?: Peer) => {
    if (!peer?.id) return;
    if (onSelectedResourcesChange) {
      toggleMultiResource({ id: peer.id, type: "peer" });
      return;
    }
    onResourceChange?.({
      id: peer.id,
      type: "peer",
    });
    // CLOINK: user-acl — a device peer combines with groups and users instead
    // of replacing them.
    if (closeOnSelect) {
      setOpen(false);
    }
  };

  const toggleNetwork = (networkId: string) => {
    if (!onSelectedNetworksChange) return;
    const exists = selectedNetworkIds.includes(networkId);
    // Selecting a network is a non-peer destination target: it replaces
    // groups/users, while other networks and resources stack with it.
    if (!exists) {
      onChange([]);
      onSelectedUsersChange?.([]);
      if (resource && resource.type !== "peer") {
        onResourceChange?.(undefined);
      }
    }
    onSelectedNetworksChange((previous) =>
      previous.includes(networkId)
        ? previous.filter((id) => id !== networkId)
        : [...previous, networkId],
    );
    if (!exists && closeOnSelect) {
      setOpen(false);
    }
  };

  const removeNetwork = (networkId: string) => {
    onSelectedNetworksChange?.((previous) =>
      previous.filter((id) => id !== networkId),
    );
  };

  const toggleUser = (user: User) => {
    if (!user.id || !onSelectedUsersChange) return;
    const id = user.id;
    const isSelected = selectedUserIds.includes(id);
    // CLOINK: user-acl — users coexist with groups and a single peer device;
    // only non-peer network/resource targets are exclusive with them.
    if (!isSelected) clearExclusiveDestinationTargets();
    onSelectedUsersChange((previous) =>
      previous.includes(id)
        ? previous.filter((userId) => userId !== id)
        : [...previous, id],
    );
  };

  return (
    <Popover
      open={open}
      onOpenChange={(isOpen) => {
        if (isOpen) {
          setTab(
            getOpeningTab({
              currentTab: tab,
              hasResource: !!resource || selectedResourceList.length > 0,
              resourceType: resource?.type ?? selectedResourceList[0]?.type,
              hasSelectedCluster: !!selectedCluster,
              showClusters,
              showPeers,
              showResources,
              showUsers: showUsersTab,
              showNetworks,
              hasNetworks: selectedNetworkIds.length > 0,
              hideGroupsTab,
              tabOrder,
              initialTab,
            }),
          );
        }
        setOpen(isOpen);
        // CLOINK: user-acl — collapse the selected badges again on close.
        if (!isOpen) setExpandedSelection(false);
        if (!isOpen && search.length > 0) {
          setTimeout(() => {
            setSearch("");
          }, 200);
        }
      }}
    >
      <PopoverTrigger asChild>
        {customTrigger ? (
          <div ref={inputRef} className={"w-full"}>
            {customTrigger}
          </div>
        ) : (
          <button
            className={cn(
              "min-h-[46px] w-full relative items-center group",
              "border border-neutral-200 dark:border-nb-gray-700 justify-between py-2 px-3",
              "rounded-md bg-white text-sm dark:bg-nb-gray-900/40 flex dark:text-neutral-400/70 text-neutral-500 cursor-pointer enabled:hover:bg-nb-gray-900 enabled:hover:border-nb-gray-600 dark:enabled:hover:bg-nb-gray-900/50 dark:enabled:hover:border-nb-gray-700",
              "disabled:pointer-events-none disabled:opacity-60 transition-all",
            )}
            disabled={disabled}
            data-testid={dataTestId}
            ref={inputRef}
          >
            <div
              className={
                "flex items-center gap-2 border-nb-gray-700 flex-wrap h-full"
              }
            >
              {visibleTargets.map((entry) =>
                entry.kind === "network" ? (
                  <ResourceBadge
                    key={`network-${entry.id}`}
                    className={"py-[3px]"}
                    network={
                      fetchedNetworks?.find((n) => n.id === entry.id) ?? {
                        id: entry.id,
                        name: entry.name,
                      }
                    }
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      removeNetwork(entry.id);
                    }}
                    showX={true}
                  />
                ) : (
                  <ResourceBadge
                    key={`resource-${entry.id}`}
                    className={"py-[3px]"}
                    resource={
                      entry.ruleResource.type === "peer"
                        ? undefined
                        : resources?.find((r) => r.id === entry.id) ??
                          ({
                            id: entry.id,
                            name: entry.name,
                            type: entry.ruleResource.type,
                            enabled: true,
                            address: "",
                          } as NetworkResource)
                    }
                    peer={
                      entry.ruleResource.type === "peer"
                        ? peers?.find((p) => p.id === entry.id) ?? {
                            id: entry.id,
                            name: entry.name,
                            ip: "",
                            os: "",
                          } as Peer
                        : undefined
                    }
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      removeMultiResource(entry.id);
                    }}
                    showX={true}
                  />
                ),
              )}
              {!multiResourceMode && resource && (
                <ResourceBadge
                  className={"py-[3px]"}
                  resource={
                    resources?.find((r) => r.id === resource.id) ??
                    ({
                      id: resource.id,
                      name: resource.id,
                      type: resource.type,
                    } as NetworkResource)
                  }
                  peer={peers?.find((p) => p.id === resource.id)}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    selectResource();
                  }}
                  showX={true}
                />
              )}
              {selectedCluster && (
                <Badge
                  useHover={true}
                  data-cy={"cluster-badge"}
                  variant={"gray-ghost"}
                  className={"py-[3px] transition-all group whitespace-nowrap"}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onClusterChange?.(undefined);
                  }}
                >
                  <ServerIcon size={12} className={"shrink-0"} />
                  <TruncatedText
                    text={
                      (clusters ?? []).find((c) => c.domain === selectedCluster)
                        ?.label ?? selectedCluster
                    }
                    maxChars={20}
                  />
                  <XIcon
                    size={12}
                    className={
                      "cursor-pointer group-hover:text-nb-gray-100 transition-all shrink-0"
                    }
                  />
                </Badge>
              )}
              {visibleGroups.map((group) => {
                return (
                  <div
                    key={group.name}
                    className={cn(
                      showPeerCount
                        ? "flex gap-x-1 gap-y-2 items-center justify-between w-full"
                        : "",
                    )}
                  >
                    {showPeerCount ? (
                      <GroupBadgeWithEditPeers
                        className={"py-[3px]"}
                        group={group}
                        key={group.name}
                        showNewBadge={true}
                        onPeerAssignmentChange={onPeerAssignmentChange}
                        useSave={saveGroupAssignments}
                      />
                    ) : (
                      <GroupBadge
                        className={"py-[3px]"}
                        group={group}
                        key={group.name}
                        showNewBadge={true}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (disableInlineRemoveGroup) return;
                          if (peer != undefined && group.name == "All") return;
                          toggleGroupByName(group.name);
                        }}
                        showX={
                          peer != undefined
                            ? group.name !== "All"
                            : !disableInlineRemoveGroup
                        }
                      />
                    )}
                  </div>
                );
              })}

              {showUsersTab &&
                visibleUsers.map(({ id, user }) => (
                  <UserBadge
                    key={id}
                    user={user}
                    userId={id}
                    className={"py-[3px]"}
                    showX={!disableInlineRemoveGroup}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (disableInlineRemoveGroup) return;
                      onSelectedUsersChange?.((previous) =>
                        previous.filter((userId) => userId !== id),
                      );
                    }}
                  />
                ))}

              {totalHiddenCount > 0 && (
                <CollapsedBadge
                  count={totalHiddenCount}
                  names={totalHiddenNames}
                  className={"py-[3px]"}
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedSelection(true);
                  }}
                />
              )}

              {values.length == 0 &&
                collapsibleUsers.length == 0 &&
                !resource &&
                targetEntries.length == 0 &&
                !selectedCluster && (
                  <span
                    className={cn(typeof placeholder === "string" && "pl-1")}
                  >
                    {placeholder ?? t("peerGroupSelector.addOrSelectGroups")}
                  </span>
                )}
            </div>

            <div className={"pl-2"} data-testid={`${dataTestId}-open-close`}>
              <ChevronsUpDown
                size={18}
                className={
                  "shrink-0 group-hover:text-nb-gray-300 transition-all"
                }
              />
            </div>
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent
        className="w-full p-0 shadow-sm dark:shadow-nb-gray-950"
        style={{
          width: popoverWidth === "auto" ? width : popoverWidth,
        }}
        align={align}
        side={side}
        sideOffset={10}
      >
        <Command className={"w-full flex"} loop shouldFilter={false}>
          <CommandList className={"w-full"}>
            <div className={"relative"}>
              <CommandInput
                data-testid={`${dataTestId}-search`}
                className={cn(
                  "min-h-[42px] w-full relative",
                  "border-b-0 border-t-0 border-r-0 border-l-0 border-neutral-200 dark:border-nb-gray-700 items-center",
                  "bg-transparent text-sm outline-none focus-visible:outline-none ring-0 focus-visible:ring-0",
                  "dark:placeholder:text-nb-gray-400 font-light placeholder:text-neutral-500 pl-10",
                )}
                ref={searchRef}
                value={search}
                onValueChange={setSearch}
                placeholder={searchPlaceholder}
              />
              <div
                className={
                  "absolute left-0 top-0 h-full flex items-center pl-4"
                }
              >
                <div className={"flex items-center"}>
                  <SearchIcon size={14} />
                </div>
              </div>
              <div
                className={
                  "absolute right-0 top-0 h-full flex items-center pr-4"
                }
              >
                <div
                  className={
                    "flex items-center bg-nb-gray-800 py-1 px-1.5 rounded-[4px] border border-nb-gray-500"
                  }
                >
                  <IconArrowBack size={10} />
                </div>
              </div>
            </div>

            <Tabs
              defaultValue={
                tabOrder?.[0] ??
                (hideGroupsTab
                  ? showPeers
                    ? "peers"
                    : showResources
                      ? "resources"
                      : showNetworks
                        ? "networks"
                        : showUsersTab
                          ? "users"
                          : "resources"
                  : "groups")
              }
              value={tab}
              onValueChange={(v) => setTab(v as PeerGroupSelectorTab)}
            >
              <TabTriggers
                searchRef={searchRef}
                showPeers={showPeers}
                showResources={showResources}
                showClusters={showClusters}
                showUsers={showUsersTab}
                showNetworks={showNetworks}
                hideGroupsTab={hideGroupsTab}
                tabOrder={tabOrder}
              />
              <TabsContent value={"groups"} className={"p-0 my-0"}>
                <CommandGroup>
                  <ScrollArea
                    className={cn(
                      "max-h-[195px] flex flex-col gap-1 pl-2 py-2 pr-3",
                      filteredGroups.length == 0 && !search && "py-0",
                    )}
                  >
                    {searchedGroupNotFound && (
                      <CommandItem
                        key={search}
                        onSelect={() => {
                          toggleGroupByName(search);
                          searchRef.current?.focus();
                        }}
                        value={search}
                        onClick={(e) => e.preventDefault()}
                      >
                        <Badge variant={"gray-ghost"} className={"h-7"}>
                          <FolderGit2 size={12} className={"shrink-0"} />
                          {search}
                        </Badge>
                        <div
                          className={"text-neutral-500 dark:text-nb-gray-300"}
                        >
                          {t("peerGroupSelector.addGroupByPressingPrefix")}{" "}
                          <span className={"font-bold text-netbird"}>
                            {t("peerGroupSelector.enterKey")}
                          </span>{" "}
                          {t("peerGroupSelector.addGroupByPressingSuffix")}
                        </div>
                      </CommandItem>
                    )}

                    {groupIds && filteredGroups.length === 0 && (
                      <DropdownInfoText
                        className={"mt-5 mb-5 max-w-sm mx-auto"}
                      >
                        {search !== ""
                          ? t("peerGroupSelector.noGroupsMatchingSearch")
                          : t("peerGroupSelector.noGroupsWithResources")}
                      </DropdownInfoText>
                    )}

                    {filteredGroups.slice(0, slice).map((option) => {
                      const isSelected =
                        values.find((group) => group.name == option.name) !=
                        undefined;
                      const isDisabled = disabledGroups
                        ? disabledGroups?.findIndex(
                            (g) => g.id === option.id,
                          ) !== -1
                        : false;

                      if (hideAllGroup && option?.name === "All") return;

                      return (
                        <FullTooltip
                          content={
                            <div className={"text-xs max-w-xs"}>
                              {t("peerGroupSelector.routingPeerGroupDisabled")}
                            </div>
                          }
                          disabled={!isDisabled}
                          className={"w-full block"}
                          key={option.name}
                        >
                          <CommandItem
                            key={option.name}
                            value={option.name + option.id}
                            disabled={isDisabled}
                            onSelect={() => {
                              if (peer != undefined && option.name == "All")
                                return;
                              if (isDisabled) return;
                              toggleGroupByName(option.name);
                              searchRef.current?.focus();
                            }}
                            className={cn(isDisabled && "opacity-40")}
                            onClick={(e) => e.preventDefault()}
                          >
                            <div className={"flex items-center gap-2"}>
                              <GroupBadge
                                group={option}
                                showNewBadge={true}
                                className={"h-7"}
                              />
                            </div>

                            <div className={"flex items-center gap-4"}>
                              {option?.id && showRoutes && (
                                <AccessControlGroupCount group_id={option.id} />
                              )}

                              {showResourceCounter && (
                                <ResourcesCounter group={option} />
                              )}

                              {policies && (
                                <PolicyCounter
                                  group={option}
                                  policies={policies}
                                />
                              )}

                              <div className={"flex gap-4 items-center"}>
                                {!users ? (
                                  showPeerCounter && (
                                    <PeerCounter
                                      group={option}
                                      showResourceCounter={showResourceCounter}
                                    />
                                  )
                                ) : (
                                  <UsersCounter
                                    group={option}
                                    users={users}
                                    selected={isSelected}
                                  />
                                )}
                                <Checkbox checked={isSelected} />
                              </div>
                            </div>
                          </CommandItem>
                        </FullTooltip>
                      );
                    })}
                  </ScrollArea>
                </CommandGroup>
              </TabsContent>
              {showResources && (
                <TabsContent value={"resources"} className={"p-0 my-0"}>
                  <ResourcesList
                    search={search}
                    resources={
                      resourceIds
                        ? resources?.filter((r) => resourceIds.includes(r.id))
                        : resources
                    }
                    isLoading={isResourcesLoading}
                    value={resource}
                    selected={selectedResourceList}
                    multiple={multiResourceMode}
                    onChange={selectResource}
                  />
                </TabsContent>
              )}
              {showNetworks && (
                <TabsContent value={"networks"} className={"p-0 my-0"}>
                  <NetworksList
                    search={search}
                    networks={availableNetworks}
                    isLoading={isNetworksLoading}
                    selected={selectedNetworkIds}
                    onChange={toggleNetwork}
                  />
                </TabsContent>
              )}
              {showPeers && (
                <TabsContent value={"peers"} className={"p-0 my-0"}>
                  <PeersList
                    search={search}
                    peers={peers}
                    isLoading={isPeersLoading}
                    value={resource}
                    selected={selectedResourceList}
                    multiple={multiResourceMode}
                    onChange={selectPeer}
                  />
                </TabsContent>
              )}
              {showUsersTab && (
                <TabsContent value={"users"} className={"p-0 my-0"}>
                  <UsersList
                    search={search}
                    users={selectableUsers}
                    isLoading={isUsersLoading}
                    selected={selectedUserIds}
                    onChange={toggleUser}
                  />
                </TabsContent>
              )}
              {showClusters && (
                <TabsContent value={"clusters"} className={"p-0 my-0"}>
                  <ClustersList
                    clusters={filteredClusters}
                    value={selectedCluster}
                    onChange={selectCluster}
                  />
                </TabsContent>
              )}
            </Tabs>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

const TabTriggers = ({
  searchRef,
  showResources = false,
  showPeers = false,
  showClusters = false,
  showUsers = false,
  showNetworks = false,
  hideGroupsTab = false,
  tabOrder,
}: {
  searchRef: React.MutableRefObject<HTMLInputElement | null>;
  showResources?: boolean;
  showPeers?: boolean;
  showClusters?: boolean;
  showUsers?: boolean;
  showNetworks?: boolean;
  hideGroupsTab?: boolean;
  tabOrder?: PeerGroupSelectorTab[];
}) => {
  const { t } = useI18n();
  const tabCount =
    (!hideGroupsTab ? 1 : 0) +
    (showResources ? 1 : 0) +
    (showNetworks ? 1 : 0) +
    (showPeers ? 1 : 0) +
    (showUsers ? 1 : 0) +
    (showClusters ? 1 : 0);
  if (tabCount <= 1) return null;

  const groupsTab = !hideGroupsTab && (
    <TabsTrigger
      key="groups"
      value={"groups"}
      className={"text-[.8rem] font-normal"}
      onClick={() => searchRef.current?.focus()}
    >
      <FolderGit2
        className={
          "text-nb-gray-500 group-data-[state=active]/trigger:text-netbird transition-all"
        }
        size={14}
      />
      {t("groups.title")}
    </TabsTrigger>
  );

  const resourcesTab = showResources && (
    <TabsTrigger
      key="resources"
      value={"resources"}
      className={"text-[.8rem] font-normal"}
      onClick={() => searchRef.current?.focus()}
    >
      <Layers3Icon
        className={
          "text-nb-gray-500 group-data-[state=active]/trigger:text-netbird transition-all"
        }
        size={14}
      />
      {t("networkDetails.resources")}
    </TabsTrigger>
  );

  const networksTab = showNetworks && (
    <TabsTrigger
      key="networks"
      value={"networks"}
      className={"text-[.8rem] font-normal"}
      onClick={() => searchRef.current?.focus()}
    >
      <NetworkRoutesIcon
        className={
          "text-nb-gray-500 group-data-[state=active]/trigger:text-netbird transition-all"
        }
        size={14}
      />
      {t("networks.title")}
    </TabsTrigger>
  );

  const peersTab = showPeers && (
    <TabsTrigger
      key="peers"
      value={"peers"}
      className={"text-[.8rem] font-normal"}
      onClick={() => searchRef.current?.focus()}
    >
      <MonitorSmartphoneIcon
        className={
          "text-nb-gray-500 group-data-[state=active]/trigger:text-netbird transition-all"
        }
        size={14}
      />
      {t("peers.title")}
    </TabsTrigger>
  );

  // CLOINK: user-acl — the Users tab stores user ids on the rule instead of
  // groups.
  const usersTab = showUsers && (
    <TabsTrigger
      key="users"
      value={"users"}
      className={"text-[.8rem] font-normal"}
      onClick={() => searchRef.current?.focus()}
    >
      <UsersIcon
        className={
          "text-nb-gray-500 group-data-[state=active]/trigger:text-netbird transition-all"
        }
        size={14}
      />
      {t("users.title")}
    </TabsTrigger>
  );

  const clustersTab = showClusters && (
    <TabsTrigger
      key="clusters"
      value={"clusters"}
      className={"text-[.8rem] font-normal"}
      onClick={() => searchRef.current?.focus()}
    >
      <ServerIcon
        className={
          "text-nb-gray-500 group-data-[state=active]/trigger:text-netbird transition-all"
        }
        size={14}
      />
      {t("reverseProxy.proxyClusters")}
    </TabsTrigger>
  );

  const tabMap: Record<PeerGroupSelectorTab, React.ReactNode> = {
    groups: groupsTab,
    peers: peersTab,
    resources: resourcesTab,
    networks: networksTab,
    clusters: clustersTab,
    users: usersTab,
  };

  if (tabOrder) {
    return (
      <TabsList justify={"start"} className={"px-3"}>
        {tabOrder.map((tab) => tabMap[tab])}
      </TabsList>
    );
  }

  return (
    <TabsList justify={"start"} className={"px-3"}>
      {groupsTab}
      {resourcesTab}
      {networksTab}
      {peersTab}
      {usersTab}
      {clustersTab}
    </TabsList>
  );
};

const UsersCounter = ({
  group,
  users,
  selected,
}: {
  group: Group;
  users: User[];
  selected: boolean;
}) => {
  const { t } = useI18n();
  const usersOfGroup =
    users?.filter((user) => user.auto_groups.includes(group.id as string)) ||
    [];

  if (usersOfGroup.length === 0)
    return (
      <span
        className={"group-hover/user-stack:text-nb-gray-200 text-nb-gray-300"}
      >
        {t("peerGroupSelector.zeroUsers")}
      </span>
    );

  return (
    <HorizontalUsersStack
      users={usersOfGroup}
      max={3}
      avatarClassName={cn(
        "border-nb-gray-920",
        "bg-nb-gray-800 group-hover/user-stack:bg-nb-gray-700",
        "group-hover/command-item:border-nb-gray-910",
      )}
    />
  );
};

const PeerCounter = ({
  group,
  showResourceCounter,
}: {
  group: Group;
  showResourceCounter?: boolean;
}) => {
  const { t } = useI18n();
  const peerCount = group.peers?.length ?? group?.peers_count ?? 0;
  const resourcesCount = group?.resources_count ?? 0;
  const hidePeerCounter =
    showResourceCounter && peerCount === 0 && resourcesCount > 0;

  return (
    <div
      className={cn(
        "text-neutral-500 dark:text-nb-gray-300 font-medium flex items-center gap-2",
        hidePeerCounter && "hidden",
      )}
    >
      <MonitorSmartphoneIcon size={14} className={"shrink-0"} />
      {t("routeGroup.peerCount", { count: peerCount })}
    </div>
  );
};

const ResourcesCounter = ({ group }: { group: Group }) => {
  const { t } = useI18n();

  return group?.resources_count && group.resources_count > 0 ? (
    <div
      className={
        "text-nb-gray-300 font-medium flex items-center gap-2 transition-all"
      }
    >
      <Layers3 size={14} className={"shrink-0"} />
      {t("peerGroupSelector.resourceCount", { count: group.resources_count })}
    </div>
  ) : null;
};

const PolicyCounter = ({
  group,
  policies,
}: {
  group: Group;
  policies: Policy[];
}) => {
  const count = useMemo(() => {
    if (!group.id) return 0;
    return policies.filter((policy) => {
      const destinations = policy.rules?.[0]?.destinations as
        | (Group | string)[]
        | undefined;
      return destinations?.some((d) =>
        typeof d === "string" ? d === group.id : d.id === group.id,
      );
    }).length;
  }, [group.id, policies]);

  if (count === 0) return null;

  const { t } = useI18n();

  return (
    <div
      className={
        "text-nb-gray-300 font-medium flex items-center gap-2 transition-all"
      }
    >
      <ShieldCheck size={14} className={"shrink-0"} />
      {count} {count === 1 ? t("peerGroupSelector.policy") : t("peerGroupSelector.policies")}
    </div>
  );
};

const resourcesSearchPredicate = (item: NetworkResource, query: string) => {
  const lowerCaseQuery = query.toLowerCase();
  if (item.name.toLowerCase().includes(lowerCaseQuery)) return true;
  return item.address.toLowerCase().includes(lowerCaseQuery);
};

const ResourcesList = ({
  search,
  resources,
  isLoading,
  value,
  selected = [],
  multiple = false,
  onChange,
}: {
  search: string;
  resources?: NetworkResource[];
  isLoading: boolean;
  value?: PolicyRuleResource;
  selected?: PolicyRuleResource[];
  multiple?: boolean;
  onChange: (resource: NetworkResource) => void;
}) => {
  const { t } = useI18n();
  const [filteredItems, _, setSearch] = useSearch(
    resources || [],
    resourcesSearchPredicate,
    { filter: true, debounce: 150 },
  );

  useEffect(() => {
    setSearch(search);
  }, [search, setSearch]);

  if (isLoading) {
    return (
      <div className={"max-h-[195px] flex flex-col gap-1 py-2 px-2"}>
        <Skeleton height={42} className={"rounded-md"} />
        <Skeleton height={42} className={"rounded-md"} />
        <Skeleton height={42} className={"rounded-md"} />
        <Skeleton height={42} className={"rounded-md"} />
      </div>
    );
  }

  if (search != "" && filteredItems.length == 0) {
    return (
      <DropdownInfoText className={"mt-5 max-w-sm mx-auto"}>
        {t("peerGroupSelector.noMatchingResources")}
      </DropdownInfoText>
    );
  }

  if (search == "" && filteredItems.length == 0) {
    return (
      <DropdownInfoText className={"mt-5 max-w-sm mx-auto"}>
        {t("peerGroupSelector.noResourcesAvailable")} <br />
        {t("peerGroupSelector.toAddResourcesPrefix")}{" "}
        <InlineLink href={"/networks"}>
          {t("peerGroupSelector.goToNetworksToAdd")}
        </InlineLink>{" "}
        {t("peerGroupSelector.toAddResourcesSuffix")}
      </DropdownInfoText>
    );
  }

  const list = (
    <VirtualScrollAreaList
      items={filteredItems}
      onSelect={onChange}
      estimatedItemHeight={42}
      itemClassName={"dark:aria-selected:bg-nb-gray-800/20"}
      renderItem={(res) => {
        const isSelected = multiple
          ? selected.some((item) => item.id === res.id)
          : value?.id === res.id;
        return (
          <Fragment key={res.id}>
            <div className={"flex items-center gap-2"}>
              <Badge
                useHover={true}
                data-testid={"group-badge"}
                variant={"gray-ghost"}
                className={cn("transition-all group whitespace-nowrap h-7")}
                onClick={(e) => {
                  e.preventDefault();
                }}
              >
                {/* Draft resources without an address have no type yet. */}
                {(res.type === "host" || !res.type) && (
                  <WorkflowIcon size={12} className={"shrink-0"} />
                )}
                {res.type === "domain" && (
                  <GlobeIcon size={12} className={"shrink-0"} />
                )}
                {res.type === "subnet" && (
                  <NetworkIcon size={12} className={"shrink-0"} />
                )}

                <TextWithTooltip text={res?.name || ""} maxChars={20} />
              </Badge>
            </div>

            <div className={"flex items-center gap-5"}>
              <div
                className={
                  "text-neutral-500 dark:text-nb-gray-300 font-medium flex items-center gap-2"
                }
              >
                {res.address}
                {multiple ? <Checkbox checked={isSelected} /> : <RadioItem value={res.id} />}
              </div>
            </div>
          </Fragment>
        );
      }}
    />
  );

  return multiple ? (
    list
  ) : (
    <Radio defaultValue={value?.id} name={"resource"} value={value?.id}>
      {list}
    </Radio>
  );
};

const ClustersList = ({
  clusters,
  value,
  onChange,
}: {
  clusters: ClusterOption[];
  value?: string;
  onChange: (cluster?: ClusterOption) => void;
}) => {
  const { t } = useI18n();

  if (clusters.length === 0) {
    return (
      <DropdownInfoText className={"mt-5 max-w-sm mx-auto"}>
        {t("peerGroupSelector.noClustersPrefix")}{" "}
        <InlineLink href={"/reverse-proxy/custom-domains"}>
          {t("nav.customDomains")}
        </InlineLink>{" "}
        {t("peerGroupSelector.noClustersSuffix")}
      </DropdownInfoText>
    );
  }

  return (
    <Radio defaultValue={value} name={"cluster"} value={value}>
      <ScrollArea className={"max-h-[195px] flex flex-col gap-1 py-2 px-2"}>
        {clusters.map((c) => (
          <CommandItem
            key={c.domain}
            value={c.domain}
            onSelect={() => onChange(c)}
            onClick={(e) => e.preventDefault()}
          >
            <div className={"flex items-center gap-2"}>
              <Badge
                useHover={false}
                variant={"gray-ghost"}
                className={cn(
                  "transition-all group whitespace-nowrap h-7 px-2",
                )}
                onClick={(e) => {
                  e.preventDefault();
                }}
              >
                <ServerIcon size={12} className={"shrink-0"} />
                <TextWithTooltip text={c.label ?? c.domain} maxChars={32} />
              </Badge>
            </div>
            <div
              className={
                "text-neutral-500 dark:text-nb-gray-300 font-medium flex items-center gap-2"
              }
            >
              {c.label && c.label !== c.domain ? c.domain : null}
              <RadioItem value={c.domain} />
            </div>
          </CommandItem>
        ))}
      </ScrollArea>
    </Radio>
  );
};

const peersSearchPredicate = (item: Peer, query: string) => {
  const lowerCaseQuery = query.toLowerCase();
  if (item.name.toLowerCase().includes(lowerCaseQuery)) return true;
  if (item.ip.toLowerCase().includes(lowerCaseQuery)) return true;
  if (getPeerOwnerSearchText(item).toLowerCase().includes(lowerCaseQuery))
    return true;
  return item.ipv6?.toLowerCase().includes(lowerCaseQuery) ?? false;
};

const PeersList = ({
  search,
  peers,
  isLoading,
  value,
  selected = [],
  multiple = false,
  onChange,
}: {
  search: string;
  peers?: Peer[];
  isLoading: boolean;
  value?: PolicyRuleResource;
  selected?: PolicyRuleResource[];
  multiple?: boolean;
  onChange: (peer: Peer) => void;
}) => {
  const { t } = useI18n();
  const [filteredItems, _, setSearch] = useSearch(
    peers || [],
    peersSearchPredicate,
    { filter: true, debounce: 150 },
  );

  useEffect(() => {
    setSearch(search);
  }, [search, setSearch]);

  if (isLoading) {
    return (
      <div className={"max-h-[195px] flex flex-col gap-1 py-2 px-2"}>
        <Skeleton height={42} className={"rounded-md"} />
        <Skeleton height={42} className={"rounded-md"} />
        <Skeleton height={42} className={"rounded-md"} />
        <Skeleton height={42} className={"rounded-md"} />
      </div>
    );
  }

  if (search != "" && filteredItems.length == 0) {
    return (
      <DropdownInfoText className={"mt-5 max-w-sm mx-auto"}>
        {t("peerGroupSelector.noMatchingPeers")}
      </DropdownInfoText>
    );
  }

  if (search == "" && filteredItems.length == 0) {
    return (
      <DropdownInfoText className={"mt-5 max-w-sm mx-auto"}>
        {t("peerGroupSelector.noPeersAvailable")} <br />
        {t("peerGroupSelector.toAddPeersPrefix")}{" "}
        <InlineLink href={"/peers"}>
          {t("peerGroupSelector.goToPeersToAdd")}
        </InlineLink>{" "}
        {t("peerGroupSelector.toAddPeersSuffix")}
      </DropdownInfoText>
    );
  }

  const list = (
    <VirtualScrollAreaList
      items={filteredItems}
      onSelect={onChange}
      estimatedItemHeight={52}
      itemClassName={"dark:aria-selected:bg-nb-gray-800/20"}
      renderItem={(res) => {
        if (!res?.id) return;
        const owner = getPeerOwnerLabel(res);
        const isSelected = multiple
          ? selected.some((item) => item.id === res.id)
          : value?.id === res.id;

        return (
          <Fragment key={res.id}>
            <div className={"flex items-center gap-2"}>
              <Badge
                useHover={false}
                data-testid={"group-badge"}
                variant={"gray-ghost"}
                className={cn(
                  "transition-all group whitespace-nowrap min-h-7 h-auto py-1 px-2",
                )}
                onClick={(e) => {
                  e.preventDefault();
                }}
              >
                <PeerOperatingSystemIcon os={res.os} />
                <div className={"flex min-w-0 flex-col leading-tight"}>
                  <TruncatedText text={res?.name || ""} maxWidth={"270px"} />
                  {owner && (
                    <span
                      className={
                        "max-w-[270px] truncate text-[10px] font-normal text-nb-gray-500"
                      }
                    >
                      {owner}
                    </span>
                  )}
                </div>
              </Badge>
            </div>

            <div className={"flex items-center gap-5"}>
              <div
                className={
                  "text-neutral-500 dark:text-nb-gray-300 font-medium flex items-center gap-2"
                }
              >
                {res.ip}
                {multiple ? <Checkbox checked={isSelected} /> : <RadioItem value={res.id} />}
              </div>
            </div>
          </Fragment>
        );
      }}
    />
  );

  return multiple ? (
    list
  ) : (
    <Radio defaultValue={value?.id} name={"peer"} value={value?.id}>
      {list}
    </Radio>
  );
};

const networksSearchPredicate = (item: Network, query: string) => {
  const lowerCaseQuery = query.toLowerCase();
  if (item.name?.toLowerCase().includes(lowerCaseQuery)) return true;
  if (item.description?.toLowerCase().includes(lowerCaseQuery)) return true;
  return item.id?.toLowerCase().includes(lowerCaseQuery) ?? false;
};

// CLOINK: policy-network-dest — selecting a whole network targets every
// enabled resource in it (including resources added later).
const NetworksList = ({
  search,
  networks,
  isLoading,
  selected,
  onChange,
}: {
  search: string;
  networks?: Network[];
  isLoading: boolean;
  selected: string[];
  onChange: (networkId: string) => void;
}) => {
  const { t } = useI18n();
  const [filteredItems, _, setSearch] = useSearch(
    networks || [],
    networksSearchPredicate,
    { filter: true, debounce: 150 },
  );

  useEffect(() => {
    setSearch(search);
  }, [search, setSearch]);

  if (isLoading) {
    return (
      <div className={"max-h-[195px] flex flex-col gap-1 py-2 px-2"}>
        <Skeleton height={42} className={"rounded-md"} />
        <Skeleton height={42} className={"rounded-md"} />
        <Skeleton height={42} className={"rounded-md"} />
      </div>
    );
  }

  if (search != "" && filteredItems.length == 0) {
    return (
      <DropdownInfoText className={"mt-5 max-w-sm mx-auto"}>
        {t("peerGroupSelector.noMatchingNetworks")}
      </DropdownInfoText>
    );
  }

  if (search == "" && filteredItems.length == 0) {
    return (
      <DropdownInfoText className={"mt-5 max-w-sm mx-auto"}>
        {t("peerGroupSelector.noNetworksAvailable")}
      </DropdownInfoText>
    );
  }

  return (
    <div>
      <div
        className={
          "px-4 pt-2 pb-1 text-xs text-neutral-500 dark:text-nb-gray-400"
        }
        data-testid={"networks-target-hint"}
      >
        {t("peerGroupSelector.networkTargetHint")}
      </div>
      <VirtualScrollAreaList
        items={filteredItems}
        onSelect={(network) => network?.id && onChange(network.id)}
        estimatedItemHeight={42}
        itemClassName={"dark:aria-selected:bg-nb-gray-800/20"}
        renderItem={(network) => {
          const isSelected = !!network.id && selected.includes(network.id);
          return (
            <Fragment key={network.id}>
              <div className={"flex items-center gap-2"}>
                <Badge
                  useHover={true}
                  data-testid={"group-badge"}
                  variant={"gray-ghost"}
                  className={cn(
                    "transition-all group whitespace-nowrap h-7",
                  )}
                  onClick={(e) => {
                    e.preventDefault();
                  }}
                >
                  <NetworkRoutesIcon size={12} className={"shrink-0"} />
                  <TextWithTooltip text={network.name || ""} maxChars={20} />
                </Badge>
              </div>
              <div className={"flex items-center gap-5"}>
                <div
                  className={
                    "text-neutral-500 dark:text-nb-gray-300 font-medium flex items-center gap-2"
                  }
                >
                  {network.resources?.length
                    ? t("peerGroupSelector.resourceCount", {
                        count: network.resources.length,
                      })
                    : undefined}
                  <Checkbox checked={isSelected} />
                </div>
              </div>
            </Fragment>
          );
        }}
      />
    </div>
  );
};

// CLOINK: user-acl — users are toggled like groups: the selection is a list
// of ids stored on the rule, shown with a checkbox and a removable badge.
const UsersList = ({
  search,
  users,
  isLoading,
  selected,
  onChange,
}: {
  search: string;
  users: User[];
  isLoading: boolean;
  selected: string[];
  onChange: (user: User) => void;
}) => {
  const { t } = useI18n();
  const [filteredItems, _, setSearch] = useSearch(
    users,
    usersSearchPredicate,
    { filter: true, debounce: 150 },
  );

  useEffect(() => {
    setSearch(search);
  }, [search, setSearch]);

  if (isLoading) {
    return (
      <div className={"max-h-[195px] flex flex-col gap-1 py-2 px-2"}>
        <Skeleton height={42} className={"rounded-md"} />
        <Skeleton height={42} className={"rounded-md"} />
        <Skeleton height={42} className={"rounded-md"} />
        <Skeleton height={42} className={"rounded-md"} />
      </div>
    );
  }

  if (search != "" && filteredItems.length == 0) {
    return (
      <DropdownInfoText className={"mt-5 max-w-sm mx-auto"}>
        {t("peerGroupSelector.noMatchingUsers")}
      </DropdownInfoText>
    );
  }

  if (search == "" && filteredItems.length == 0) {
    return (
      <DropdownInfoText className={"mt-5 max-w-sm mx-auto"}>
        {t("peerGroupSelector.noUsersAvailable")}
      </DropdownInfoText>
    );
  }

  return (
    <CommandGroup>
      <ScrollArea
        className={"max-h-[195px] flex flex-col gap-1 pl-2 py-2 pr-3"}
      >
        {filteredItems.map((user) => {
          const isSelected = selected.includes(user.id);
          return (
            <CommandItem
              key={user.id}
              value={`${user.id} ${user.name ?? ""} ${user.email ?? ""}`}
              onSelect={() => onChange(user)}
              onClick={(e) => e.preventDefault()}
            >
              <div className={"flex items-center gap-2 min-w-0"}>
                <SmallUserAvatar
                  size={"sm"}
                  name={user.name}
                  email={user.email}
                  id={user.id}
                />
                <div
                  className={
                    "flex min-w-0 flex-col leading-tight text-neutral-500 dark:text-nb-gray-300"
                  }
                >
                  <TruncatedText
                    text={user.name || user.id}
                    maxWidth={"270px"}
                  />
                  {user.email && (
                    <span
                      className={
                        "max-w-[270px] truncate text-[10px] font-normal text-nb-gray-500"
                      }
                    >
                      {user.email}
                    </span>
                  )}
                </div>
              </div>

              <div className={"flex items-center gap-4"}>
                <Checkbox checked={isSelected} />
              </div>
            </CommandItem>
          );
        })}
      </ScrollArea>
    </CommandGroup>
  );
};

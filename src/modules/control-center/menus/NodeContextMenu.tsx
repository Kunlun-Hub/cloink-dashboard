import { Modal } from "@components/modal/Modal";
import { notify } from "@components/Notification";
import { GroupBadgeIcon } from "@components/ui/GroupBadgeIcon";
import { useApiCall } from "@utils/api";
import { cn } from "@utils/helpers";
import { Node } from "@xyflow/react";
import {
  CircleMinusIcon,
  EyeIcon,
  FocusIcon,
  PencilLineIcon,
  PowerIcon,
  PowerOffIcon,
  Share2Icon,
  SquarePenIcon,
  TrashIcon,
  WorkflowIcon,
} from "lucide-react";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { mutate } from "swr";
import { useDialog } from "@/contexts/DialogProvider";
import { usePermissions } from "@/contexts/PermissionsProvider";
import { usePolicies } from "@/contexts/PoliciesProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { Group, GroupIssued } from "@/interfaces/Group";
import { Network, NetworkResource } from "@/interfaces/Network";
import { Peer } from "@/interfaces/Peer";
import { Policy } from "@/interfaces/Policy";
import { useAIProviders } from "@/modules/agent-network/AIProvidersProvider";
import {
  useCanvasState,
  useControlCenterUI,
  useDestinationGroup,
} from "@/modules/control-center/contexts/ControlCenterContext";
import { useControlCenterPolicy } from "@/modules/control-center/contexts/ControlCenterPolicyModals";
import { useDraftChangeset } from "@/modules/control-center/draft/DraftChangesetContext";
import { useDraftMode } from "@/modules/control-center/draft/DraftModeContext";
import { GroupRenameModal } from "@/modules/control-center/draft/modals/GroupRenameModal";
import { useCanDeleteGroup } from "@/modules/control-center/hooks/useCanDeleteGroup";
import { useControlCenterData } from "@/modules/control-center/hooks/useControlCenterData";
import { useDeleteNetwork } from "@/modules/control-center/hooks/useDeleteNetwork";
import {
  canRenameGroup,
  getNodeGroup,
  isAllGroup,
  isGroupNode,
  isNewGroup,
  useDraftGroupActions,
} from "@/modules/control-center/hooks/useDraftGroupActions";
import { useDraftNodeActions } from "@/modules/control-center/hooks/useDraftNodeActions";
import { useDraftNodeCreation } from "@/modules/control-center/hooks/useDraftNodeCreation";
import { useEdgeAwareMenuPosition } from "@/modules/control-center/hooks/useEdgeAwareMenuPosition";
import { useNodeRemoval } from "@/modules/control-center/hooks/useNodeRemoval";
import { menuItemSlug } from "@/modules/control-center/menus/menuItemTestId";
import { getNodeRect } from "@/modules/control-center/utils/canvas-transition";
import {
  getPlaceholderPeer,
  getResourceNodeEnabled,
  isDraftNetworkNode,
  isFocusWorthy,
  isFrameNode,
  PLACEHOLDER_BASE_NAMES,
} from "@/modules/control-center/utils/helpers";
import { canRenamePeerNode } from "@/modules/control-center/utils/node-capabilities";
import { EditPeerNameModal } from "@/modules/peers/EditPeerNameModal";

type MenuPosition = {
  x: number;
  y: number;
};

type MenuItem = {
  id: string;
  label: string;
  icon: React.ReactNode;
  onClick?: () => void;
  danger?: boolean;
};

interface NodeContextMenuProps {
  position: MenuPosition | null;
  nodeId: string;
  // Closes just the menu, keeping any panel it opened.
  onClose: () => void;
  onDismiss: () => void;
}

export const NodeContextMenu = ({
  position,
  nodeId,
  onClose,
  onDismiss,
}: NodeContextMenuProps) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const menuPosition = useEdgeAwareMenuPosition(position, menuRef);
  const {
    nodes,
    edges,
    setNodes,
    setEdges,
    setSelectedDestinationGroup,
    refreshLiveViewRef,
    setLiveResourceEditor,
  } = useCanvasState();
  const { focusedNodeId, setFocusedNodeId, setSelectedPeerPanel } =
    useDestinationGroup();
  const { updatePolicy, serializeRules, deletePolicy } = usePolicies();
  const groupRequest = useApiCall<Group>("/groups", true);
  const peerRequest = useApiCall<Peer>("/peers", true);
  const resourceRequest = useApiCall<NetworkResource>("/networks", true);
  const { permission } = usePermissions();
  const {
    isDraft,
    setResourceEditor,
    setRoutingPeerModal,
    setNetworkEditor,
    setDrillDownNetworkNodeId,
  } = useDraftMode();
  const { onNetworkSelect } = useControlCenterUI();
  const {
    setSelectedPolicy,
    setPolicyModalOpen,
    openProvider,
    openAgentPolicy,
  } = useControlCenterPolicy();
  const {
    toggleProvider,
    deleteProvider: deleteAgentProvider,
    togglePolicy: toggleAgentPolicy,
    deletePolicy: deleteAgentPolicy,
  } = useAIProviders();
  const { groups, policies } = useControlCenterData();
  const { canDeleteGroup } = useCanDeleteGroup();
  const {
    changes,
    trackSetPolicyEnabled,
    trackDeletePolicy,
    trackUpdateProvider,
    trackDeleteProvider,
    trackUpdateAgentPolicy,
    trackDeleteAgentPolicy,
  } = useDraftChangeset();
  const { confirm } = useDialog();
  const { t } = useI18n();
  const {
    renameGroup,
    removeGroup,
    confirmAndDeleteGroups,
    removeNodeWithEdges,
  } = useDraftGroupActions();
  const { addResourceGroupToFrame } = useDraftNodeCreation();
  const deleteNetwork = useDeleteNetwork();

  // The rename target outlives both the menu closing (position → null) and the
  // modal's close animation; clearing it early flips the title back mid-fade.
  const [renameTarget, setRenameTarget] = useState<Node | null>(null);
  const [renameOpen, setRenameOpen] = useState(false);
  const openRename = useCallback((target: Node) => {
    setRenameTarget(target);
    setRenameOpen(true);
  }, []);
  const isPlaceholderRename = !!renameTarget?.data?.placeholderKind;
  const placeholderCurrentName =
    (renameTarget?.data?.placeholderName as string) ||
    PLACEHOLDER_BASE_NAMES[renameTarget?.data?.placeholderKind as string] ||
    t("controlCenter.entity.peer");
  const isResourceRename = !!renameTarget?.id.startsWith("resource-new-");
  const resourceCurrentName =
    (renameTarget?.data?.resource as { name?: string } | undefined)?.name ?? "";
  // Draft resource names must stay unique across the other draft resources.
  const resourceTakenNames = useMemo(
    () =>
      nodes
        .filter(
          (n) => n.id.startsWith("resource-new-") && n.id !== renameTarget?.id,
        )
        .map((n) => (n.data?.resource as { name?: string } | undefined)?.name)
        .filter(Boolean) as string[],
    [nodes, renameTarget],
  );

  // Placeholder names must stay unique across the draft peers on the canvas.
  const placeholderTakenNames = useMemo(
    () =>
      nodes
        .filter((n) => n.id !== renameTarget?.id)
        .map((n) => getPlaceholderPeer(n)?.name)
        .filter(Boolean) as string[],
    [nodes, renameTarget],
  );

  // Group names must be unique across API and draft groups (name-based matching
  // becomes ambiguous otherwise); "All" is reserved for the system group.
  const groupTakenNames = useMemo(() => {
    const currentGroup = getNodeGroup(renameTarget ?? undefined);
    const names = new Set<string>(["All"]);
    groups?.forEach((g) => names.add(g.name));
    nodes.forEach((n) => {
      const g = getNodeGroup(n);
      if (g?.name && g.name !== currentGroup?.name) names.add(g.name);
    });
    names.delete(currentGroup?.name ?? "");
    return Array.from(names);
  }, [groups, nodes, renameTarget]);

  const {
    renamePlaceholder,
    renameResource,
    setResourceEnabled,
    isResourceEnabled,
    deleteResource: applyDeleteResource,
  } = useDraftNodeActions();

  const toggleResourceEnabled = useCallback(
    (id: string) => setResourceEnabled(id, !isResourceEnabled(id)),
    [setResourceEnabled, isResourceEnabled],
  );

  const deleteResource = useCallback(
    async (id: string) => {
      const target = nodes.find((n) => n.id === id);
      const resourceName =
        (target?.data as { resource?: NetworkResource })?.resource?.name ??
        t("controlCenter.template.resource");
      const choice = await confirm({
        title: t("controlCenter.draft.deleteResourceTitle", {
          name: resourceName,
        }),
        description: t("controlCenter.draft.markedForDeletionDescription"),
        confirmText: t("common.delete"),
        cancelText: t("common.cancel"),
        type: "danger",
        dismissOnOutsideClick: true,
      });
      if (!choice) return;
      applyDeleteResource(id);
    },
    [nodes, confirm, applyDeleteResource, t],
  );

  const node = useMemo(
    () => nodes.find((n) => n.id === nodeId),
    [nodes, nodeId],
  );

  const handleRemove = useCallback(() => {
    removeNodeWithEdges(nodeId);
  }, [nodeId, removeNodeWithEdges]);

  const nodePolicy = node?.data?.policy as Policy | undefined;
  const policyClientId = nodeId.startsWith("policy-")
    ? nodeId.replace("policy-", "")
    : "";
  const policyEnabled = nodePolicy?.rules?.[0]?.enabled ?? nodePolicy?.enabled;
  // A deletion-emptied policy keeps its node, so Disable stays reachable — and
  // trackSetPolicyEnabled refuses it. The item goes rather than flipping the canvas alone.
  const policyMarkedForDeletion =
    !!policyClientId &&
    changes.some(
      (c) => c.type === "delete-policy" && c.policyId === policyClientId,
    );

  const handleTogglePolicy = useCallback(() => {
    if (!nodePolicy) return;
    const enabled = !policyEnabled;
    const originalEnabled =
      policies?.find((p) => p.id === nodePolicy.id)?.enabled ?? !enabled;

    trackSetPolicyEnabled({
      policyId: policyClientId,
      name: nodePolicy.name ?? t("controlCenter.template.policy"),
      enabled,
      originalEnabled,
      policy: nodePolicy,
    });

    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== nodeId) return n;
        const policy = n.data.policy as Policy;
        return {
          ...n,
          data: {
            ...n.data,
            policy: {
              ...policy,
              enabled,
              rules: policy.rules?.map((r) => ({ ...r, enabled })),
            },
          },
        };
      }),
    );
    setEdges((prev) =>
      prev.map((e) =>
        e.source === nodeId || e.target === nodeId
          ? { ...e, data: { ...e.data, enabled } }
          : e,
      ),
    );
  }, [
    nodePolicy,
    policyEnabled,
    policies,
    policyClientId,
    nodeId,
    trackSetPolicyEnabled,
    setNodes,
    setEdges,
    t,
  ]);

  const { removePolicyFromCanvas } = useNodeRemoval();
  const handleRemovePolicyFromCanvas = useCallback(() => {
    if (node) removePolicyFromCanvas(node);
  }, [node, removePolicyFromCanvas]);

  const handleDeletePolicy = useCallback(async () => {
    if (!nodePolicy) return;
    const policyName = nodePolicy.name ?? t("controlCenter.template.policy");
    const choice = await confirm({
      title: t("controlCenter.draft.deletePolicyTitle", { name: policyName }),
      description: t("controlCenter.draft.markedForDeletionDescription"),
      confirmText: t("common.delete"),
      cancelText: t("common.cancel"),
      type: "danger",
      dismissOnOutsideClick: true,
    });
    if (!choice) return;
    trackDeletePolicy({
      policyId: policyClientId,
      name: policyName,
    });
    removeNodeWithEdges(nodeId);
  }, [
    nodePolicy,
    policyClientId,
    nodeId,
    confirm,
    trackDeletePolicy,
    removeNodeWithEdges,
    t,
  ]);

  // The canvas node's policy may predate the last save; the SWR list is fresher.
  const livePolicy = useMemo(
    () =>
      (nodePolicy?.id && policies?.find((p) => p.id === nodePolicy.id)) ||
      nodePolicy,
    [policies, nodePolicy],
  );

  // The "you are in live mode" confirmation is deferred to the modal's Save.
  const handleLiveEditPolicy = useCallback(() => {
    if (!livePolicy?.id) return;
    setSelectedPolicy(livePolicy.id);
    setPolicyModalOpen(true);
  }, [livePolicy, setSelectedPolicy, setPolicyModalOpen]);

  const handleViewNetworkDetails = useCallback(
    (frameNode: Node) => {
      if (isDraft) {
        setDrillDownNetworkNodeId(frameNode.id);
      } else {
        onNetworkSelect(
          frameNode.id.replace("network-", ""),
          getNodeRect(frameNode),
        );
      }
    },
    [isDraft, setDrillDownNetworkNodeId, onNetworkSelect],
  );

  const handleLiveTogglePolicy = useCallback(async () => {
    if (!livePolicy?.id) return;
    const enabled = !(livePolicy.enabled ?? true);
    const policyName = livePolicy.name ?? t("controlCenter.template.policy");
    const choice = await confirm({
      title: enabled
        ? t("controlCenter.live.enablePolicyTitle", { name: policyName })
        : t("controlCenter.live.disablePolicyTitle", { name: policyName }),
      description: enabled
        ? t("controlCenter.live.enablePolicyDescription")
        : t("controlCenter.live.disablePolicyDescription"),
      confirmText: enabled ? t("common.enable") : t("common.disable"),
      cancelText: t("common.cancel"),
      type: "warning",
      dismissOnOutsideClick: true,
    });
    if (!choice) return;
    updatePolicy(
      livePolicy,
      { enabled, rules: serializeRules(livePolicy.rules, enabled) },
      (p) => {
        mutate("/policies");
        refreshLiveViewRef.current(p);
      },
      enabled
        ? t("controlCenter.live.policyEnabledSuccess")
        : t("controlCenter.live.policyDisabledSuccess"),
    );
  }, [
    livePolicy,
    confirm,
    updatePolicy,
    serializeRules,
    refreshLiveViewRef,
    t,
  ]);

  const liveResourceOf = useCallback((n: Node) => {
    const resource = (n.data as { resource?: NetworkResource })?.resource;
    const networkId =
      (n.data as { draftNetwork?: { networkId?: string } })?.draftNetwork
        ?.networkId ?? n.parentId?.replace("network-", "");
    return resource?.id && networkId ? { resource, networkId } : null;
  }, []);

  const handleLiveEditResource = useCallback(
    async (n: Node) => {
      const ref = liveResourceOf(n);
      if (!ref) return;
      const choice = await confirm({
        title: t("controlCenter.live.editResourceTitle", {
          name: ref.resource.name ?? t("controlCenter.template.resource"),
        }),
        description: t("controlCenter.live.saveChangesDescription"),
        confirmText: t("common.edit"),
        cancelText: t("common.cancel"),
        type: "warning",
        dismissOnOutsideClick: true,
      });
      if (!choice) return;
      setLiveResourceEditor({
        resourceId: ref.resource.id!,
        networkId: ref.networkId,
      });
    },
    [liveResourceOf, confirm, setLiveResourceEditor, t],
  );

  const handleLiveToggleResource = useCallback(
    async (n: Node) => {
      const ref = liveResourceOf(n);
      if (!ref) return;
      const enabled = !(ref.resource.enabled ?? true);
      const resourceName =
        ref.resource.name ?? t("controlCenter.template.resource");
      const choice = await confirm({
        title: enabled
          ? t("controlCenter.live.enableResourceTitle", { name: resourceName })
          : t("controlCenter.live.disableResourceTitle", {
              name: resourceName,
            }),
        description: enabled
          ? t("controlCenter.live.enableResourceDescription")
          : t("controlCenter.live.disableResourceDescription"),
        confirmText: enabled ? t("common.enable") : t("common.disable"),
        cancelText: t("common.cancel"),
        type: "warning",
        dismissOnOutsideClick: true,
      });
      if (!choice) return;
      const toIds = (list?: (string | { id?: string })[]) =>
        (list ?? []).map((x) => (typeof x === "string" ? x : x.id ?? ""));
      const updated = await resourceRequest.put(
        {
          name: ref.resource.name,
          description: ref.resource.description ?? "",
          address: ref.resource.address,
          groups: toIds(ref.resource.groups as (string | { id?: string })[]),
          enabled,
        },
        `/${ref.networkId}/resources/${ref.resource.id}`,
      );
      setNodes((prev) =>
        prev.map((node) => {
          const res = node.data?.resource as { id?: string } | undefined;
          if (!res || res.id !== ref.resource.id) return node;
          return {
            ...node,
            data: {
              ...node.data,
              resource: updated ?? { ...ref.resource, enabled },
              enabled,
            },
          };
        }),
      );
      await mutate("/networks/resources");
    },
    [liveResourceOf, confirm, resourceRequest, setNodes, t],
  );

  const focusItems = useCallback(
    (n: Node): MenuItem[] => {
      if (focusedNodeId === n.id) return [];
      if (!isFocusWorthy(n.id, nodes, edges)) return [];
      return [
        {
          id: "Focus",
          label: t("controlCenter.nodeMenu.focus"),
          icon: <FocusIcon size={14} />,
          onClick: () => setFocusedNodeId(n.id),
        },
      ];
    },
    [nodes, edges, focusedNodeId, setFocusedNodeId, t],
  );

  const isAgentNode = useCallback(
    (n: Node) => n.type === "providerNode" || n.type === "agentPolicyNode",
    [],
  );

  const agentItems = useCallback(
    (n: Node): MenuItem[] => {
      const isProvider = n.type === "providerNode";
      const data = n.data as { id?: string; name?: string; enabled?: boolean };
      const recordId = data?.id;
      if (!recordId) return [];
      const isNew = recordId.startsWith("new-");
      const permKey = isProvider
        ? "agent_network.providers"
        : "agent_network.policies";
      const mayWrite = isNew
        ? !!permission?.[permKey]?.create
        : !!permission?.[permKey]?.update;
      const mayDelete = !!permission?.[permKey]?.delete;
      const enabled = data?.enabled !== false;
      const label =
        data?.name ??
        (isProvider
          ? t("controlCenter.template.agentProvider")
          : t("controlCenter.entity.agentPolicy"));

      const items: MenuItem[] = [];
      if (mayWrite) {
        items.push({
          id: "Edit",
          label: t("common.edit"),
          icon: <SquarePenIcon size={14} />,
          onClick: () =>
            isProvider ? openProvider(recordId) : openAgentPolicy(recordId),
        });
        items.push({
          id: enabled ? "Disable" : "Enable",
          label: enabled ? t("common.disable") : t("common.enable"),
          icon: enabled ? <PowerOffIcon size={14} /> : <PowerIcon size={14} />,
          onClick: () => {
            const syncEdges = () =>
              setEdges((prev) =>
                prev.map((e) =>
                  e.source === n.id || e.target === n.id
                    ? { ...e, data: { ...e.data, enabled: !enabled } }
                    : e,
                ),
              );
            const syncNode = () =>
              setNodes((prev) =>
                prev.map((x) =>
                  x.id === n.id
                    ? { ...x, data: { ...x.data, enabled: !enabled } }
                    : x,
                ),
              );
            if (isDraft) {
              if (isProvider) {
                trackUpdateProvider({
                  providerId: recordId,
                  name: label,
                  updates: { enabled: !enabled },
                  origin: "toggle",
                });
              } else {
                trackUpdateAgentPolicy({
                  agentPolicyId: recordId,
                  name: label,
                  policy: { enabled: !enabled },
                  origin: "toggle",
                });
              }
              syncNode();
              syncEdges();
              return;
            }
            // Live: the canvas follows the account, so it may only move once
            // the PUT lands — a refused toggle must leave it as it was.
            void (async () => {
              const ok = await (isProvider
                ? toggleProvider(recordId)
                : toggleAgentPolicy(recordId));
              if (!ok) return;
              syncNode();
              syncEdges();
            })();
          },
        });
      }
      if (mayDelete || (isNew && mayWrite)) {
        items.push({
          id: isNew ? "Remove" : "Delete",
          label: isNew ? t("common.remove") : t("common.delete"),
          icon: isNew ? <CircleMinusIcon size={14} /> : <TrashIcon size={14} />,
          danger: !isNew,
          onClick: () => {
            void (async () => {
              if (!isNew) {
                const choice = await confirm({
                  title: t("controlCenter.deleteEntityTitle", { name: label }),
                  description: isDraft
                    ? t("controlCenter.draft.deleteAgentEntityDescription", {
                        name: label,
                      })
                    : t("controlCenter.live.deleteAgentEntityDescription", {
                        name: label,
                      }),
                  confirmText: t("common.delete"),
                  cancelText: t("common.cancel"),
                  type: "danger",
                });
                if (!choice) return;
              }
              if (isDraft) {
                if (isProvider) {
                  trackDeleteProvider({ providerId: recordId, name: label });
                } else {
                  trackDeleteAgentPolicy({
                    agentPolicyId: recordId,
                    name: label,
                  });
                }
              } else {
                const ok = await (isProvider
                  ? deleteAgentProvider(recordId)
                  : deleteAgentPolicy(recordId));
                // A refused DELETE leaves the record on the account; taking the
                // node off the canvas would claim it is gone.
                if (!ok) return;
              }
              removeNodeWithEdges(n.id);
            })();
          },
        });
      }
      return items;
    },
    [
      permission,
      isDraft,
      openProvider,
      openAgentPolicy,
      toggleProvider,
      toggleAgentPolicy,
      deleteAgentProvider,
      deleteAgentPolicy,
      trackUpdateProvider,
      trackUpdateAgentPolicy,
      trackDeleteProvider,
      trackDeleteAgentPolicy,
      confirm,
      setNodes,
      setEdges,
      removeNodeWithEdges,
      t,
    ],
  );

  const [peerRenameTarget, setPeerRenameTarget] = useState<Peer | null>(null);

  const handleLiveDeletePolicy = useCallback(async () => {
    if (!livePolicy?.id) return;
    const choice = await confirm({
      title: t("policies.deleteTitle", {
        name: livePolicy.name ?? t("controlCenter.template.policy"),
      }),
      description: t("policies.deleteDescription"),
      confirmText: t("common.delete"),
      cancelText: t("common.cancel"),
      type: "danger",
    });
    if (!choice) return;
    await deletePolicy(livePolicy, () => removeNodeWithEdges(nodeId));
  }, [livePolicy, confirm, deletePolicy, removeNodeWithEdges, nodeId, t]);

  const handleLiveDeletePeer = useCallback(
    async (peer: Peer) => {
      const choice = await confirm({
        title: t("peer.deleteTitle", { name: peer.name }),
        description: t("peer.deleteDescription"),
        confirmText: t("common.delete"),
        cancelText: t("common.cancel"),
        type: "danger",
      });
      if (!choice) return;
      notify({
        title: peer.name,
        description: t("peer.deleteSuccess"),
        loadingMessage: t("peer.deleteLoading"),
        promise: peerRequest.del({}, `/${peer.id}`).then(() => {
          mutate("/peers");
          mutate("/groups");
          removeNodeWithEdges(nodeId);
        }),
      });
    },
    [confirm, peerRequest, removeNodeWithEdges, nodeId, t],
  );

  // A placeholder's group assignments become the setup key's auto-groups.
  const peerDetailsItems = useCallback(
    (n: Node): MenuItem[] => {
      const isPeer =
        n.type === "peerNode" ||
        n.type === "sourcePeerNode" ||
        n.type === "expandedGroupPeer";
      const peerId =
        (n.data as { peer?: { id?: string } })?.peer?.id ??
        getPlaceholderPeer(n)?.id;
      if (!isPeer || !peerId) return [];
      const items: MenuItem[] = [
        {
          id: "View Details",
          label: t("actions.viewDetails"),
          icon: <EyeIcon size={14} />,
          onClick: () => {
            setSelectedDestinationGroup("");
            setSelectedPeerPanel(peerId);
          },
        },
      ];
      // Peer names aren't draft-managed: renaming an existing peer is a real PUT.
      const realPeer = (n.data as { peer?: Peer })?.peer;
      if (realPeer?.id && permission.peers.update) {
        items.push({
          id: "Rename",
          label: t("actions.rename"),
          icon: <PencilLineIcon size={14} />,
          onClick: () => setPeerRenameTarget(realPeer),
        });
      }
      // Draft mode manages peers on the canvas (Remove), never a real delete.
      if (!isDraft && realPeer?.id && permission.peers.delete) {
        items.push({
          id: "Delete",
          label: t("common.delete"),
          icon: <TrashIcon size={14} />,
          danger: true,
          onClick: () => void handleLiveDeletePeer(realPeer),
        });
      }
      return items;
    },
    [
      setSelectedDestinationGroup,
      setSelectedPeerPanel,
      permission,
      isDraft,
      handleLiveDeletePeer,
      t,
    ],
  );

  const renameLivePeer = useCallback(
    async (peer: Peer, name: string) => {
      await peerRequest.put(
        {
          name,
          ssh_enabled: peer.ssh_enabled,
          login_expiration_enabled: peer.login_expiration_enabled,
          inactivity_expiration_enabled: peer.inactivity_expiration_enabled,
        },
        `/${peer.id}`,
      );
      setNodes((prev) =>
        prev.map((n) => {
          const p = (n.data as { peer?: Peer })?.peer;
          if (!p || p.id !== peer.id) return n;
          return { ...n, data: { ...n.data, peer: { ...p, name } } };
        }),
      );
      await mutate("/peers");
    },
    [peerRequest, setNodes],
  );

  const handleLiveRenameGroup = useCallback(
    async (target: Node) => {
      const group = getNodeGroup(target);
      if (!group?.id) return;
      const choice = await confirm({
        title: t("controlCenter.live.renameGroupTitle", { name: group.name }),
        description: t("controlCenter.live.saveChangesDescription"),
        confirmText: t("actions.rename"),
        cancelText: t("common.cancel"),
        type: "warning",
        dismissOnOutsideClick: true,
      });
      if (!choice) return;
      openRename(target);
    },
    [confirm, openRename, t],
  );

  const liveRenameGroup = useCallback(
    async (target: Node, name: string) => {
      const groupId = getNodeGroup(target)?.id;
      const group = groups?.find((g) => g.id === groupId);
      if (!group?.id) return;
      const toIds = (list?: (string | { id?: string })[]) =>
        (list ?? []).map((x) => (typeof x === "string" ? x : x.id ?? ""));
      // The group PUT wants resources as {id, type} objects and rejects bare
      // id strings ("could not parse json").
      await groupRequest.put(
        { name, peers: toIds(group.peers), resources: group.resources },
        `/${group.id}`,
      );
      setNodes((prev) =>
        prev.map((n) => {
          const g = getNodeGroup(n);
          if (!g || g.id !== group.id) return n;
          return { ...n, data: { ...n.data, group: { ...g, name } } };
        }),
      );
      await mutate("/groups");
    },
    [groups, groupRequest, setNodes],
  );

  const items: MenuItem[] = useMemo(() => {
    // Always mounted and subscribed to the canvas nodes: rebuilding while
    // closed would rescan every node and edge on every drag frame.
    if (!position) return [];
    if (!node) return [];

    // Live actions hit the real account immediately, behind confirmations;
    // they never go through the changeset.
    if (!isDraft) {
      if (node.type === "policyNode") {
        if (!nodePolicy?.id) return [];
        const enabled = livePolicy?.enabled ?? true;
        const items: MenuItem[] = [...focusItems(node)];
        if (permission.policies.update) {
          items.push(
            {
              id: "Edit",
              label: t("common.edit"),
              icon: <SquarePenIcon size={14} />,
              onClick: () => void handleLiveEditPolicy(),
            },
            {
              id: enabled ? "Disable" : "Enable",
              label: enabled ? t("common.disable") : t("common.enable"),
              icon: enabled ? (
                <PowerOffIcon size={14} />
              ) : (
                <PowerIcon size={14} />
              ),
              onClick: () => void handleLiveTogglePolicy(),
            },
          );
        }
        if (permission.policies.delete) {
          items.push({
            id: "Delete",
            label: t("common.delete"),
            icon: <TrashIcon size={14} />,
            danger: true,
            onClick: () => void handleLiveDeletePolicy(),
          });
        }
        return items;
      }
      if (isAgentNode(node)) {
        return [...focusItems(node), ...agentItems(node)];
      }
      if (isGroupNode(node)) {
        const group = getNodeGroup(node);
        const items: MenuItem[] = [
          ...focusItems(node),
          {
            id: "View Details",
            label: t("actions.viewDetails"),
            icon: <EyeIcon size={14} />,
            onClick: () => setSelectedDestinationGroup(group?.id || node.id),
          },
        ];
        if (
          !isAllGroup(group) &&
          canRenameGroup(group) &&
          permission.groups.update
        ) {
          items.push({
            id: "Rename",
            label: t("actions.rename"),
            icon: <PencilLineIcon size={14} />,
            onClick: () => void handleLiveRenameGroup(node),
          });
        }
        return items;
      }
      const isResourceNode =
        node.type === "resourceNode" || node.type === "destinationResourceNode";
      if (isResourceNode && liveResourceOf(node)) {
        const resEnabled =
          (node.data as { resource?: { enabled?: boolean } })?.resource
            ?.enabled ?? true;
        const items: MenuItem[] = [...focusItems(node)];
        if (permission.networks.update) {
          items.push(
            {
              id: "Edit",
              label: t("common.edit"),
              icon: <SquarePenIcon size={14} />,
              onClick: () => void handleLiveEditResource(node),
            },
            {
              id: resEnabled ? "Disable" : "Enable",
              label: resEnabled ? t("common.disable") : t("common.enable"),
              icon: resEnabled ? (
                <PowerOffIcon size={14} />
              ) : (
                <PowerIcon size={14} />
              ),
              onClick: () => void handleLiveToggleResource(node),
            },
          );
        }
        return items;
      }
      // Passing the real `network`, not a networkNodeId, routes the
      // routing-peer modal to its live POST path.
      if (node.type === "networkNode" && isFrameNode(node)) {
        const liveNetwork = (node.data as { network?: Network })?.network;
        if (!liveNetwork?.id) return [];
        const items: MenuItem[] = [
          {
            id: "View Details",
            label: t("actions.viewDetails"),
            icon: <EyeIcon size={14} />,
            onClick: () => handleViewNetworkDetails(node),
          },
          ...focusItems(node),
        ];
        if (permission.networks.update) {
          items.push(
            {
              id: "Add Resource",
              label: t("controlCenter.addResource"),
              icon: <WorkflowIcon size={14} />,
              onClick: () =>
                setResourceEditor({ createInNetworkNodeId: nodeId }),
            },
            {
              id: "Add Routing Peer",
              label: t("networks.addRoutingPeer"),
              icon: <Share2Icon size={14} />,
              onClick: () => setRoutingPeerModal({ network: liveNetwork }),
            },
          );
        }
        if (permission.networks.delete) {
          items.push({
            id: "Delete",
            label: t("common.delete"),
            icon: <TrashIcon size={14} />,
            danger: true,
            onClick: () => void deleteNetwork(nodeId),
          });
        }
        return items;
      }
      return [...focusItems(node), ...peerDetailsItems(node)];
    }

    if (isGroupNode(node)) {
      const group = getNodeGroup(node);
      const focus = focusItems(node);
      const remove: MenuItem = {
        id: "Remove",
        label: t("common.remove"),
        icon: <CircleMinusIcon size={14} />,
        onClick: () => removeGroup(node),
      };
      const edit: MenuItem = {
        id: "View Details",
        label: t("actions.viewDetails"),
        icon: <EyeIcon size={14} />,
        onClick: () => setSelectedDestinationGroup(group?.id || node.id),
      };
      if (isAllGroup(group)) return [...focus, edit, remove];

      const items: MenuItem[] = [...focus, edit];
      // A draft group's rename deploys inside its own create, so it needs `create`;
      // the live branch checks `update` for an existing group.
      const mayRename =
        canRenameGroup(group) &&
        (isNewGroup(group)
          ? permission.groups.create
          : permission.groups.update);
      if (mayRename) {
        items.push({
          id: "Rename",
          label: t("actions.rename"),
          icon: <PencilLineIcon size={14} />,
          onClick: () => openRename(node),
        });
      }
      items.push(remove);
      if (!isNewGroup(group) && canDeleteGroup(group)) {
        items.push({
          id: "Delete",
          label: t("common.delete"),
          icon: <TrashIcon size={14} />,
          onClick: () => void confirmAndDeleteGroups([node]),
          danger: true,
        });
      }
      return items;
    }

    if (isAgentNode(node)) {
      return [...focusItems(node), ...agentItems(node)];
    }

    if (node.type === "policyNode") {
      // Draft is deferred, not exempt: Approve & Deploy sends the same calls the live
      // branch gates. A DRAFT policy has no API object yet, so it needs `create`.
      const isDraftPolicy = nodeId.startsWith("policy-new-");
      const mayWrite = isDraftPolicy
        ? permission.policies.create
        : permission.policies.update;
      return [
        ...focusItems(node),
        ...(mayWrite
          ? [
              {
                id: "Edit",
                label: t("common.edit"),
                icon: <SquarePenIcon size={14} />,
                onClick: () => {
                  setSelectedPolicy(policyClientId);
                  setPolicyModalOpen(true);
                },
              },
            ]
          : []),
        ...(policyMarkedForDeletion || !mayWrite
          ? []
          : [
              {
                id: policyEnabled ? "Disable" : "Enable",
                label: policyEnabled
                  ? t("common.disable")
                  : t("common.enable"),
                icon: policyEnabled ? (
                  <PowerOffIcon size={14} />
                ) : (
                  <PowerIcon size={14} />
                ),
                onClick: handleTogglePolicy,
              },
            ]),
        // Off the canvas an existing policy deploys as a deletion, so it gets
        // Delete and its confirmation rather than a silent Remove.
        ...(isDraftPolicy
          ? mayWrite
            ? [
                {
                  id: "Remove",
                  label: t("common.remove"),
                  icon: <CircleMinusIcon size={14} />,
                  onClick: () => void handleRemovePolicyFromCanvas(),
                },
              ]
            : []
          : permission.policies.delete
          ? [
              {
                id: "Delete",
                label: t("common.delete"),
                icon: <TrashIcon size={14} />,
                onClick: handleDeletePolicy,
                danger: true,
              },
            ]
          : []),
      ];
    }

    // A user-device select node with a peer chosen is that peer already, so it
    // falls through to the plain Remove below.
    if (canRenamePeerNode(node)) {
      return [
        ...focusItems(node),
        ...peerDetailsItems(node),
        {
          id: "Rename",
          label: t("actions.rename"),
          icon: <PencilLineIcon size={14} />,
          onClick: () => openRename(node),
        },
        {
          id: "Remove",
          label: t("common.remove"),
          icon: <CircleMinusIcon size={14} />,
          onClick: handleRemove,
        },
      ];
    }

    // Edit is draft-only: v1 doesn't rename existing networks.
    if (node.type === "networkNode" && isFrameNode(node)) {
      const draftNetwork = isDraftNetworkNode(node);
      const mayWrite = draftNetwork
        ? permission.networks.create
        : permission.networks.update;
      return [
        {
          id: "View Details",
          label: t("actions.viewDetails"),
          icon: <EyeIcon size={14} />,
          onClick: () => handleViewNetworkDetails(node),
        },
        ...focusItems(node),
        ...(draftNetwork && mayWrite
          ? [
              {
                id: "Edit",
                label: t("common.edit"),
                icon: <SquarePenIcon size={14} />,
                onClick: () => setNetworkEditor({ networkNodeId: nodeId }),
              },
            ]
          : []),
        ...(mayWrite
          ? [
              {
                id: "Add Resource",
                label: t("controlCenter.addResource"),
                icon: <WorkflowIcon size={14} />,
                // The row is created into the frame only on save.
                onClick: () =>
                  setResourceEditor({ createInNetworkNodeId: nodeId }),
              },
              {
                id: "Add Resource Group",
                label: t("controlCenter.nodeMenu.addResourceGroup"),
                icon: <GroupBadgeIcon size={14} />,
                onClick: () => addResourceGroupToFrame(nodeId),
              },
              {
                id: "Add Routing Peer",
                label: t("networks.addRoutingPeer"),
                icon: <Share2Icon size={14} />,
                onClick: () => setRoutingPeerModal({ networkNodeId: nodeId }),
              },
            ]
          : []),
        // Remove cancels a draft network's pending create; Delete marks an
        // existing one for removal on deploy.
        ...(draftNetwork
          ? mayWrite
            ? [
                {
                  id: "Remove",
                  label: t("common.remove"),
                  icon: <CircleMinusIcon size={14} />,
                  onClick: handleRemove,
                },
              ]
            : []
          : permission.networks.delete
          ? [
              {
                id: "Delete",
                label: t("common.delete"),
                icon: <TrashIcon size={14} />,
                danger: true,
                onClick: () => deleteNetwork(nodeId),
              },
            ]
          : []),
      ];
    }

    // resourceGroupNode isn't in GROUP_NODE_TYPES, so a folded existing group
    // would otherwise fall through to the remove-only default.
    if (
      nodeId.startsWith("resourcegroup-new-") ||
      node.type === "resourceGroupNode"
    ) {
      const isNewResourceGroup = nodeId.startsWith("resourcegroup-new-");
      const items: MenuItem[] = [];
      const mayRename =
        (isNewResourceGroup || canRenameGroup(getNodeGroup(node))) &&
        (isNewResourceGroup
          ? permission.groups.create
          : permission.groups.update);
      if (mayRename) {
        items.push({
          id: "Rename",
          label: t("actions.rename"),
          icon: <PencilLineIcon size={14} />,
          onClick: () => openRename(node),
        });
      }
      items.push({
        id: "Remove",
        label: t("common.remove"),
        icon: <CircleMinusIcon size={14} />,
        onClick: handleRemove,
      });
      return items;
    }

    // An existing resource inside a network can only be Deleted, never removed
    // from the canvas; draft and standalone resources are Removed.
    if (node.type === "resourceNode") {
      const isDraftRes = nodeId.startsWith("resource-new-");
      const isFramed = !!node.parentId?.startsWith("network-");
      const resEnabled = getResourceNodeEnabled(node);
      // Resources live under a network, so they carry the networks permission.
      const mayWrite = isDraftRes
        ? permission.networks.create
        : permission.networks.update;
      const items: MenuItem[] = [...focusItems(node)];
      if (mayWrite) {
        items.push({
          id: "Edit",
          label: t("common.edit"),
          icon: <SquarePenIcon size={14} />,
          onClick: () => setResourceEditor({ nodeId }),
        });
      }
      if (isDraftRes && mayWrite) {
        items.push({
          id: "Rename",
          label: t("actions.rename"),
          icon: <PencilLineIcon size={14} />,
          onClick: () => openRename(node),
        });
      }
      if (mayWrite) {
        items.push({
          id: resEnabled ? "Disable" : "Enable",
          label: resEnabled ? t("common.disable") : t("common.enable"),
          icon: resEnabled ? (
            <PowerOffIcon size={14} />
          ) : (
            <PowerIcon size={14} />
          ),
          onClick: () => toggleResourceEnabled(nodeId),
        });
      }
      if (!isDraftRes && isFramed) {
        if (permission.networks.delete) {
          items.push({
            id: "Delete",
            label: t("common.delete"),
            icon: <TrashIcon size={14} />,
            onClick: () => deleteResource(nodeId),
            danger: true,
          });
        }
      } else if (mayWrite) {
        items.push({
          id: "Remove",
          label: t("common.remove"),
          icon: <CircleMinusIcon size={14} />,
          onClick: handleRemove,
        });
      }
      return items;
    }

    return [
      ...focusItems(node),
      ...peerDetailsItems(node),
      {
        id: "Remove",
        label: t("common.remove"),
        icon: <CircleMinusIcon size={14} />,
        onClick: handleRemove,
      },
    ];
  }, [
    position,
    isDraft,
    node,
    focusItems,
    peerDetailsItems,
    liveResourceOf,
    handleLiveEditResource,
    handleLiveToggleResource,
    handleLiveRenameGroup,
    nodeId,
    nodePolicy,
    livePolicy,
    permission.policies.create,
    permission.policies.update,
    permission.policies.delete,
    permission.groups.create,
    permission.groups.update,
    permission.networks.create,
    permission.networks.update,
    permission.networks.delete,
    handleLiveEditPolicy,
    handleViewNetworkDetails,
    handleLiveTogglePolicy,
    handleLiveDeletePolicy,
    deleteNetwork,
    policyEnabled,
    policyMarkedForDeletion,
    handleRemove,
    removeGroup,
    setSelectedDestinationGroup,
    confirmAndDeleteGroups,
    canDeleteGroup,
    agentItems,
    handleTogglePolicy,
    handleDeletePolicy,
    handleRemovePolicyFromCanvas,
    setRoutingPeerModal,
    setResourceEditor,
    setNetworkEditor,
    setSelectedPolicy,
    setPolicyModalOpen,
    openRename,
    toggleResourceEnabled,
    deleteResource,
    addResourceGroupToFrame,
    t,
  ]);

  useEffect(() => {
    if (!position) return;
    document.addEventListener("click", onDismiss);
    document.addEventListener("scroll", onDismiss, true);
    return () => {
      document.removeEventListener("click", onDismiss);
      document.removeEventListener("scroll", onDismiss, true);
    };
  }, [position, onDismiss]);

  return (
    <>
      {position && items.length > 0 && (
        <div
          ref={menuRef}
          data-testid="cc-node-context-menu"
          className="fixed z-50 min-w-[180px] rounded-md border border-nb-gray-900 bg-nb-gray-940 p-1 shadow-lg animate-in fade-in-0 zoom-in-95"
          style={{
            top: (menuPosition ?? position).y,
            left: (menuPosition ?? position).x,
          }}
        >
          {items.map((item, i) => (
            <React.Fragment key={item.id}>
              {item.danger && i > 0 && !items[i - 1].danger && (
                <div className={"-mx-1 my-1 h-px bg-nb-gray-910"} />
              )}
              <button
                data-testid={`cc-menu-${menuItemSlug(item.id)}`}
                onClick={(e) => {
                  // The document listener would dismiss the panel this item
                  // may have just opened.
                  e.stopPropagation();
                  item.onClick?.();
                  onClose();
                }}
                className={cn(
                  "flex w-full items-center gap-3 rounded-md px-3 py-1.5 text-sm transition-colors cursor-pointer",
                  item.danger
                    ? "text-red-500 hover:bg-red-900/20 hover:text-red-500"
                    : "text-nb-gray-300 hover:bg-nb-gray-900 hover:text-nb-gray-50 dark:hover:text-gray-50",
                )}
              >
                {item.icon}
                {item.label}
              </button>
            </React.Fragment>
          ))}
        </div>
      )}

      <GroupRenameModal
        open={renameOpen}
        onOpenChange={setRenameOpen}
        title={
          isPlaceholderRename
            ? t("controlCenter.draft.renamePeer")
            : isResourceRename
            ? t("controlCenter.draft.renameResource")
            : undefined
        }
        description={
          isPlaceholderRename
            ? t("controlCenter.draft.peerNameDescription")
            : isResourceRename
            ? t("controlCenter.draft.resourceNameDescription")
            : undefined
        }
        inputPlaceholder={
          isPlaceholderRename
            ? t("controlCenter.draft.peerNamePlaceholder")
            : isResourceRename
            ? t("controlCenter.draft.resourceNamePlaceholder")
            : undefined
        }
        currentName={
          isPlaceholderRename
            ? placeholderCurrentName
            : isResourceRename
            ? resourceCurrentName
            : getNodeGroup(renameTarget ?? undefined)?.name ?? ""
        }
        takenNames={
          isPlaceholderRename
            ? placeholderTakenNames
            : isResourceRename
            ? resourceTakenNames
            : groupTakenNames
        }
        duplicateError={
          isPlaceholderRename || isResourceRename
            ? t("controlCenter.draft.nameTakenError")
            : undefined
        }
        onRename={(name) => {
          if (renameTarget) {
            if (isPlaceholderRename) renamePlaceholder(renameTarget.id, name);
            else if (isResourceRename) renameResource(renameTarget.id, name);
            else if (!isDraft) void liveRenameGroup(renameTarget, name);
            else renameGroup(renameTarget, name);
          }
          setRenameOpen(false);
        }}
      />

      <Modal
        open={!!peerRenameTarget}
        onOpenChange={(open) => !open && setPeerRenameTarget(null)}
      >
        {peerRenameTarget && (
          <EditPeerNameModal
            peer={peerRenameTarget}
            initialName={peerRenameTarget.name ?? ""}
            onSuccess={(name) => {
              void renameLivePeer(peerRenameTarget, name);
              setPeerRenameTarget(null);
            }}
          />
        )}
      </Modal>
    </>
  );
};

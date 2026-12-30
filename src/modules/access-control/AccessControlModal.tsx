"use client";

import Button from "@components/Button";
import { Callout } from "@components/Callout";
import FancyToggleSwitch from "@components/FancyToggleSwitch";
import HelpText from "@components/HelpText";
import { HelpTooltip } from "@components/HelpTooltip";
import { Input } from "@components/Input";
import { Label } from "@components/Label";
import {
  Modal,
  ModalClose,
  ModalContent,
  ModalFooter,
  ModalTrigger,
} from "@components/modal/Modal";
import ModalHeader from "@components/modal/ModalHeader";
import { PeerGroupSelector } from "@components/PeerGroupSelector";
import { PortSelector } from "@components/PortSelector";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@components/Select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@components/Tabs";
import { Textarea } from "@components/Textarea";
import PolicyDirection from "@components/ui/PolicyDirection";
import { cn } from "@utils/helpers";
import {
  AlertCircleIcon,
  ArrowRightLeft,
  FolderDown,
  FolderInput,
  PlusCircle,
  Power,
  Share2,
  Shield,
  SquareTerminalIcon,
  Text,
} from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import AccessControlIcon from "@/assets/icons/AccessControlIcon";
import { usePermissions } from "@/contexts/PermissionsProvider";
import { useUsers } from "@/contexts/UsersProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { Group } from "@/interfaces/Group";
import { NetworkResource } from "@/interfaces/Network";
import { Peer } from "@/interfaces/Peer";
import { Policy, PolicyRuleResource, Protocol } from "@/interfaces/Policy";
import { PostureCheck } from "@/interfaces/PostureCheck";
import { SSHAccessType } from "@/modules/access-control/ssh/SSHAccessType";
import { SSHAuthorizedGroups } from "@/modules/access-control/ssh/SSHAuthorizedGroups";
import { useAccessControl } from "@/modules/access-control/useAccessControl";
import { PostureCheckTab } from "@/modules/posture-checks/ui/PostureCheckTab";
import { PostureCheckTabTrigger } from "@/modules/posture-checks/ui/PostureCheckTabTrigger";

type Props = {
  children?: React.ReactNode;
};

type UpdateModalProps = {
  policy: Policy;
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  cell?: string;
  postureCheckTemplates?: PostureCheck[];
  onSuccess?: (policy: Policy) => void;
  useSave?: boolean;
  onBeforeSave?: () => Promise<boolean> | boolean;
  allowEditPeers?: boolean;
  additionalPeers?: Peer[];
  additionalResources?: NetworkResource[];
  hiddenNetworkIds?: string[];
};

export default function AccessControlModal({ children }: Readonly<Props>) {
  const [modal, setModal] = useState(false);

  return (
    <Modal open={modal} onOpenChange={setModal} key={modal ? 1 : 0}>
      {children && <ModalTrigger asChild>{children}</ModalTrigger>}
      {modal && <AccessControlModalContent onSuccess={() => setModal(false)} />}
    </Modal>
  );
}

export function AccessControlUpdateModal({
  policy,
  open,
  onOpenChange,
  cell,
  postureCheckTemplates,
  onSuccess,
  useSave = true,
  onBeforeSave,
  allowEditPeers,
  additionalPeers,
  additionalResources,
  hiddenNetworkIds,
}: Readonly<UpdateModalProps>) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} key={open ? 1 : 0}>
      {open && (
        <AccessControlModalContent
          onSuccess={(p) => {
            onOpenChange && onOpenChange(false);
            onSuccess && onSuccess(p);
          }}
          policy={policy}
          cell={cell}
          postureCheckTemplates={postureCheckTemplates}
          useSave={useSave}
          onBeforeSave={onBeforeSave}
          allowEditPeers={allowEditPeers}
          additionalPeers={additionalPeers}
          additionalResources={additionalResources}
          hiddenNetworkIds={hiddenNetworkIds}
        />
      )}
    </Modal>
  );
}

type ModalProps = {
  onSuccess?: (p: Policy) => void;
  policy?: Policy;
  initialSourceGroups?: Group[] | string[];
  initialDestinationGroups?: Group[] | string[];
  initialName?: string;
  initialDescription?: string;
  cell?: string;
  postureCheckTemplates?: PostureCheck[];
  useSave?: boolean;
  // Return false to abort the save (useSave mode only).
  onBeforeSave?: () => Promise<boolean> | boolean;
  allowEditPeers?: boolean;
  initialProtocol?: Protocol;
  initialPorts?: number[];
  initialSourceResource?: PolicyRuleResource;
  initialDestinationResource?: PolicyRuleResource;
  hiddenNetworkIds?: string[];
  initialTab?: string;
  disableDestinationSelector?: boolean;
  additionalResources?: NetworkResource[];
  // Draft-only placeholder peers, not installed yet.
  additionalPeers?: Peer[];
  // Set when the policy is drawn onto a network in the draft canvas: the
  // destination is that network's resources only, and the policy is one-way.
  destinationScope?: PolicyDestinationScope;
  // The policy is an unsaved duplicate: show the create wizard, seeded from it.
  isDuplicate?: boolean;
};

export type PolicyDestinationScope = {
  resourceIds: string[];
  groupIds: string[];
};

export function AccessControlModalContent({
  onSuccess,
  policy,
  cell,
  postureCheckTemplates,
  useSave = true,
  onBeforeSave,
  allowEditPeers = false,
  initialSourceGroups,
  initialDestinationGroups,
  initialName,
  initialDescription,
  initialProtocol,
  initialPorts,
  initialSourceResource,
  initialDestinationResource,
  hiddenNetworkIds,
  initialTab,
  disableDestinationSelector = false,
  additionalResources,
  additionalPeers,
  destinationScope,
  isDuplicate = false,
}: Readonly<ModalProps>) {
  const { t } = useI18n();
  const { permission } = usePermissions();
  const { users } = useUsers();

  const {
    portDisabled,
    destinationGroups,
    direction,
    ports,
    sourceGroups,
    destinationHasResources,
    destinationOnlyResources,
    setSourceGroups,
    setDestinationGroups,
    // CLOINK: user-acl — optional user based sources/destinations.
    sourceUsers,
    setSourceUsers,
    destinationUsers,
    setDestinationUsers,
    setPorts,
    setDirection,
    setProtocol,
    enabled,
    setEnabled,
    setName,
    setDescription,
    setPostureChecks,
    name,
    protocol,
    description,
    postureChecks,
    submit,
    isPostureChecksLoading,
    getPolicyData,
    sourceResource,
    setSourceResource,
    destinationResource,
    destinationResources,
    setDestinationResources,
    destinationNetworks,
    setDestinationNetworks,
    portRanges,
    setPortRanges,
    hasPortSupport,
    sshAccessType,
    setSshAccessType,
    sshAuthorizedGroups,
    setSshAuthorizedGroups,
  } = useAccessControl({
    policy,
    postureCheckTemplates,
    onSuccess,
    initialSourceGroups,
    initialDestinationGroups,
    initialName,
    initialDescription,
    initialPorts,
    initialProtocol,
    initialSourceResource,
    initialDestinationResource,
  });

  // A duplicate carries a policy to seed the form but is saved as a new one.
  const isCreate = !policy || isDuplicate;

  const [tab, setTab] = useState(() => {
    if (initialTab && initialTab !== "") return initialTab;
    if (!cell) return "policy";
    if (cell == "posture_checks") return "posture_checks";
    return "policy";
  });

  const canContinueToPostureChecks = useMemo(() => {
    // CLOINK: user-acl — a side needs groups, users or a single resource.
    const hasSource =
      sourceGroups.length > 0 || sourceUsers.length > 0 || !!sourceResource;
    const hasDestination =
      destinationGroups.length > 0 ||
      destinationUsers.length > 0 ||
      destinationResources.length > 0 ||
      destinationNetworks.length > 0 ||
      !!destinationResource;
    return hasSource && hasDestination;
  }, [
    sourceGroups,
    sourceUsers,
    destinationGroups,
    destinationUsers,
    destinationResources,
    destinationNetworks,
    destinationResource,
    sourceResource,
  ]);

  const submitDisabled = useMemo(() => {
    if (name.length == 0) return true;
    if (!canContinueToPostureChecks) return true;
  }, [name, canContinueToPostureChecks]);

  const handleProtocolChange = (p: Protocol) => {
    setProtocol(p);
    if (!hasPortSupport(p)) {
      setPorts([]);
      setPortRanges([]);
    }
    // CLOINK: user-acl — netbird-ssh rules have no users tab, so drop any
    // user selection made under another protocol.
    if (p === "netbird-ssh") {
      setSourceUsers([]);
      setDestinationUsers([]);
    }
  };

  const close = () => {
    const data = getPolicyData();
    onSuccess && onSuccess(data);
  };

  const [isSaving, setIsSaving] = useState(false);
  const saveOrClose = async () => {
    if (!useSave) return close();
    if (isSaving) return;
    setIsSaving(true);
    try {
      if (onBeforeSave && !(await onBeforeSave())) return;
      submit();
    } finally {
      setIsSaving(false);
    }
  };

  // Resource access is never bidirectional.
  useEffect(() => {
    if (destinationScope && direction !== "in") setDirection("in");
  }, [destinationScope, direction, setDirection]);

  return (
    <ModalContent
      flow={useSave ? "policy" : undefined}
      maxWidthClass={"max-w-3xl"}
    >
      <ModalHeader
        icon={<AccessControlIcon className={"fill-current"} />}
        title={
          <span
            data-testid={
              isCreate ? "create-policy-title" : "update-policy-title"
            }
          >
            {isCreate
              ? t("accessControl.modalCreateTitle")
              : t("accessControl.modalUpdateTitle")}
          </span>
        }
        description={t("accessControl.modalDescription")}
        color={"netbird"}
      />

      <Tabs defaultValue={tab} onValueChange={(v) => setTab(v)} value={tab}>
        <TabsList justify={"start"} className={"px-8"}>
          <TabsTrigger value={"policy"}>
            <ArrowRightLeft size={16} />{t("activity.policy")}</TabsTrigger>
          <PostureCheckTabTrigger disabled={!canContinueToPostureChecks} />
          <TabsTrigger value={"general"} disabled={!canContinueToPostureChecks}>
            <Text
              size={16}
              className={
                "text-nb-gray-500 group-data-[state=active]/trigger:text-netbird transition-all"
              }
            />{t("accessControl.tabGeneral")}</TabsTrigger>
        </TabsList>

        <TabsContent value={"policy"} className={"pb-8"}>
          <div className={"px-8 flex-col flex gap-6"}>
            <div
              className={"flex justify-between items-center gap-10"}
              data-testid={"protocol-wrapper"}
            >
              <div className={"w-full"}>
                <Label>{t("accessControl.protocol")}</Label>
                <HelpText className={"max-w-sm"}>
                  {t("accessControl.protocolHelp")}
                </HelpText>
              </div>
              <Select
                value={protocol}
                onValueChange={(v) => handleProtocolChange(v as Protocol)}
                disabled={
                  !permission.policies.update || !permission.policies.create
                }
              >
                <SelectTrigger className="w-[280px]">
                  <div
                    className={"flex items-center gap-3"}
                    data-testid={"protocol-select-button"}
                  >
                    <Share2 size={15} className={"text-nb-gray-300"} />
                    <SelectValue placeholder={t("accessControl.selectProtocol")} />
                  </div>
                </SelectTrigger>
                <SelectContent data-testid={"protocol-selection"}>
                  <SelectItem value="all">{t("accessControl.allProtocol")}</SelectItem>
                  <SelectItem value="tcp">TCP</SelectItem>
                  <SelectItem value="udp">UDP</SelectItem>
                  <SelectItem value="icmp">{t("accessControl.icmp")}</SelectItem>
                  <SelectItem
                    value="netbird-ssh"
                    extra={
                      <HelpTooltip
                        triggerClassName={"ml-[0.01rem]"}
                        align={"center"}
                        side={"right"}
                        content={
                          <>{t("accessControl.netbirdSshTooltip")}</>
                        }
                      />
                    }
                  >
                    {t("accessControl.netbirdSsh")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className={"flex gap-6 items-center"}>
              <div className={"w-full self-start"}>
                <Label className={"mb-2"}>
                  <FolderDown size={15} />{t("controlCenter.source")}<HelpTooltip
                    content={
                      <>{t("accessControl.sourceHelp")}</>
                    }
                  />
                </Label>
                <PeerGroupSelector
                  data-testid={"source-group-selector"}
                  popoverWidth={500}
                  placeholder={t("accessControl.selectSources")}
                  showRoutes={protocol !== "netbird-ssh"}
                  showResources={false}
                  showPeers={protocol !== "netbird-ssh"}
                  showResourceCounter={false}
                  showPeerCount={allowEditPeers}
                  disableInlineRemoveGroup={false}
                  values={sourceGroups}
                  onChange={setSourceGroups}
                  users={protocol === "netbird-ssh" ? users : undefined}
                  showUsersTab={protocol !== "netbird-ssh"}
                  selectedUsers={sourceUsers}
                  onSelectedUsersChange={setSourceUsers}
                  resource={sourceResource}
                  onResourceChange={setSourceResource}
                  additionalPeers={additionalPeers}
                  saveGroupAssignments={useSave}
                  disabled={
                    !permission.policies.update || !permission.policies.create
                  }
                />
              </div>
              <PolicyDirection
                value={direction}
                onChange={setDirection}
                disabled={destinationOnlyResources || !!destinationScope}
                protocol={protocol}
                destinationResource={destinationResource}
                destinationResources={destinationResources}
                destinationNetworks={destinationNetworks}
              />

              <div className={"w-full self-start"}>
                <Label className={"mb-2"}>
                  <FolderInput size={15} />{t("controlCenter.destination")}<HelpTooltip
                    content={
                      <>{t("accessControl.destinationHelp")}</>
                    }
                  />
                </Label>
                <PeerGroupSelector
                  data-testid={"destination-group-selector"}
                  popoverWidth={500}
                  placeholder={t("accessControl.selectDestinations")}
                  showRoutes={true}
                  showResources={protocol !== "netbird-ssh"}
                  showNetworks={
                    protocol !== "netbird-ssh" && !destinationScope
                  }
                  showPeers={!destinationScope}
                  resourceIds={destinationScope?.resourceIds}
                  groupIds={destinationScope?.groupIds}
                  hideAllGroup={!!destinationScope}
                  showResourceCounter={true}
                  showPeerCount={allowEditPeers}
                  disableInlineRemoveGroup={false}
                  values={destinationGroups}
                  onChange={setDestinationGroups}
                  showUsersTab={
                    protocol !== "netbird-ssh" &&
                    !destinationScope &&
                    !disableDestinationSelector
                  }
                  selectedUsers={destinationUsers}
                  onSelectedUsersChange={setDestinationUsers}
                  selectedResources={destinationResources}
                  onSelectedResourcesChange={setDestinationResources}
                  selectedNetworks={destinationNetworks}
                  onSelectedNetworksChange={setDestinationNetworks}
                  hiddenNetworkIds={hiddenNetworkIds}
                  additionalPeers={additionalPeers}
                  saveGroupAssignments={useSave}
                  additionalResources={additionalResources}
                  disabled={
                    disableDestinationSelector ||
                    !permission.policies.update ||
                    !permission.policies.create
                  }
                />
              </div>
            </div>

            {destinationHasResources &&
              !destinationOnlyResources &&
              direction === "bi" && (
                <Callout
                  variant={"warning"}
                  icon={
                    <AlertCircleIcon
                      size={14}
                      className={"shrink-0 relative top-[3px] text-netbird"}
                    />
                  }
                  className="mb-4"
                >
                  {t("accessControl.resourceWarning")}
                </Callout>
              )}

            {protocol === "netbird-ssh" ? (
              <div>
                {destinationHasResources && (
                  <Callout
                    variant={"warning"}
                    icon={
                      <AlertCircleIcon
                        size={14}
                        className={"shrink-0 relative top-[3px] text-netbird"}
                      />
                    }
                    className="mb-6"
                  >
                    {t("accessControl.sshResourceWarning")}
                  </Callout>
                )}
                <div
                  className={"flex justify-between items-center gap-10 mt-2"}
                >
                  <div className={"w-full"}>
                    <Label className={"flex items-center gap-2"}>
                      <SquareTerminalIcon size={15} />{t("accessControl.sshAccess")}</Label>
                    <HelpText>
                      {t("accessControl.sshAccessHelp")}
                    </HelpText>
                  </div>
                  <SSHAccessType
                    value={sshAccessType}
                    onChange={setSshAccessType}
                  />
                </div>
                <SSHAuthorizedGroups
                  sourceGroups={sourceGroups}
                  authorizedGroups={sshAuthorizedGroups}
                  setAuthorizedGroups={setSshAuthorizedGroups}
                  accessType={sshAccessType}
                />
              </div>
            ) : (
              <div
                className={cn(
                  "mb-2 mt-2",
                  portDisabled && "opacity-30 pointer-events-none",
                )}
              >
                <div>
                  <Label className={"flex items-center gap-2"}>
                    <Shield size={14} />{t("accessControl.ports")}</Label>
                  <HelpText>
                    {t("accessControl.portsHelp")}
                  </HelpText>
                </div>
                <div className={""}>
                  <PortSelector
                    showAll={true}
                    ports={ports}
                    onPortsChange={setPorts}
                    portRanges={portRanges}
                    onPortRangesChange={setPortRanges}
                    disabled={portDisabled}
                  />
                </div>
              </div>
            )}

            <FancyToggleSwitch
              value={enabled}
              onChange={setEnabled}
              disabled={
                !permission.policies.update || !permission.policies.create
              }
              label={
                <>
                  <Power size={15} />{t("accessControl.enablePolicy")}</>
              }
              helpText={t("accessControl.enablePolicyHelp")}
            />
          </div>
        </TabsContent>
        <PostureCheckTab
          isLoading={isPostureChecksLoading}
          postureChecks={postureChecks}
          setPostureChecks={setPostureChecks}
        />
        <TabsContent value={"general"} className={"px-8 pb-6"}>
          <div className={"flex flex-col gap-6"}>
            <div>
              <Label>{t("accessControl.nameOfRule")}</Label>
              <HelpText>{t("accessControl.nameHelp")}</HelpText>
              <Input
                autoFocus={true}
                tabIndex={0}
                value={name}
                data-testid={"policy-name"}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("accessControl.namePlaceholder")}
                disabled={
                  !permission.policies.update || !permission.policies.create
                }
              />
            </div>
            <div>
              <Label>{t("accessControl.descriptionLabel")}</Label>
              <HelpText>{t("accessControl.descriptionHelp")}</HelpText>
              <Textarea
                value={description}
                data-testid={"policy-description"}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("accessControl.descriptionPlaceholder")}
                rows={3}
                disabled={
                  !permission.policies.update || !permission.policies.create
                }
              />
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <ModalFooter className={"items-center"}>
        <div className={"flex gap-3 w-full justify-end"}>
          {isCreate ? (
            <>
              {tab == "policy" && (
                <>
                  <ModalClose asChild={true}>
                    <Button variant={"secondary"}>{t("common.cancel")}</Button>
                  </ModalClose>
                  <Button
                    variant={"primary"}
                    onClick={() => setTab("posture_checks")}
                    disabled={!canContinueToPostureChecks}
                    data-testid="policy-continue"
                  >{t("common.continue")}</Button>
                </>
              )}

              {tab == "posture_checks" && (
                <>
                  <Button
                    variant={"secondary"}
                    onClick={() => setTab("policy")}
                  >{t("common.back")}</Button>
                  <Button
                    variant={"primary"}
                    onClick={() => setTab("general")}
                    disabled={!canContinueToPostureChecks}
                    data-testid="policy-continue"
                  >{t("common.continue")}</Button>
                </>
              )}

              {tab == "general" && (
                <>
                  <Button
                    variant={"secondary"}
                    onClick={() => setTab("posture_checks")}
                  >{t("common.back")}</Button>

                  <Button
                    variant={"primary"}
                    disabled={
                      submitDisabled || isSaving || !permission.policies.create
                    }
                    onClick={() => void saveOrClose()}
                    data-testid={"submit-policy"}
                  >
                    <PlusCircle size={16} />{t("networks.addPolicy")}</Button>
                </>
              )}
            </>
          ) : (
            <>
              <ModalClose asChild={true}>
                <Button variant={"secondary"}>{t("common.cancel")}</Button>
              </ModalClose>
              <Button
                variant={"primary"}
                disabled={
                  submitDisabled || isSaving || !permission.policies.update
                }
                onClick={() => void saveOrClose()}
                data-testid={"submit-policy"}
              >{t("common.saveChanges")}</Button>
            </>
          )}
        </div>
      </ModalFooter>
    </ModalContent>
  );
}

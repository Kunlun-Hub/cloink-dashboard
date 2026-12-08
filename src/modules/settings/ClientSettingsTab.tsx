import Button from "@components/Button";
import { Callout } from "@components/Callout";
import FancyToggleSwitch from "@components/FancyToggleSwitch";
import HelpText from "@components/HelpText";
import InlineLink from "@components/InlineLink";
import { Input } from "@components/Input";
import { Label } from "@components/Label";
import { notify } from "@components/Notification";
import { PeerGroupSelector } from "@components/PeerGroupSelector";
import {
  SelectDropdown,
  SelectOption,
} from "@components/select/SelectDropdown";
import { SkeletonSettings } from "@components/skeletons/SkeletonSettings";
import { SmallBadge } from "@components/ui/SmallBadge";
import { useHasChanges } from "@hooks/useHasChanges";
import * as Tabs from "@radix-ui/react-tabs";
import { useApiCall } from "@utils/api";
import { cn, validator } from "@utils/helpers";
import {
  AlertTriangle,
  ClockFadingIcon,
  ExternalLinkIcon,
  RefreshCcw,
  ShieldCheck,
  TagIcon,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { useSWRConfig } from "swr";
import AgentNetworkIcon from "@/assets/icons/AgentNetworkIcon";
import ReverseProxyIcon from "@/assets/icons/ReverseProxyIcon";
import { useGroups } from "@/contexts/GroupsProvider";
import { usePermissions } from "@/contexts/PermissionsProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { Account, PostQuantumMode } from "@/interfaces/Account";
import { useAgentNetworkMode } from "@/modules/agent-network/useAgentNetworkMode";
import useGroupHelper from "@/modules/groups/useGroupHelper";

type Props = {
  account: Account;
};

export default function ClientSettingsTab({ account }: Readonly<Props>) {
  const { isLoading: isGroupsLoading } = useGroups();

  return isGroupsLoading ? (
    <SkeletonSettings />
  ) : (
    <ClientSettingsTabContent account={account} />
  );
}

function ClientSettingsTabContent({ account }: Readonly<Props>) {
  const { permission } = usePermissions();
  const { t } = useI18n();
  const { enabled: agentNetworkEnabled } = useAgentNetworkMode();

  const { mutate } = useSWRConfig();
  const saveRequest = useApiCall<Account>("/accounts/" + account.id, true);

  const latestOrCustomVersion = [
    {
      label: t("clientSettings.autoUpdateDisabled"),
      value: "disabled",
    },
    {
      label: t("clientSettings.autoUpdateLatest"),
      value: "latest",
    },
    {
      label: t("clientSettings.autoUpdateCustom"),
      value: "custom",
    },
  ] as SelectOption[];

  const postQuantumModes = [
    {
      label: t("clientSettings.postQuantumOff"),
      value: "off",
    },
    {
      label: t("clientSettings.postQuantumPermissive"),
      value: "permissive",
    },
    {
      label: t("clientSettings.postQuantumStrict"),
      value: "strict",
    },
  ] as SelectOption[];

  const [lazyConnection, setLazyConnection] = useState(
    account.settings?.lazy_connection_enabled ?? false,
  );

  const [agentNetworkOnly, setAgentNetworkOnly] = useState(
    account.settings?.agent_network_only ?? false,
  );

  const [hostnameCollisionRejected, setHostnameCollisionRejected] = useState(
    account.settings?.peer_hostname_collision_rejected ?? false,
  );

  const autoUpdateSetting = account.settings?.auto_update_version;
  const isAutoUpdateEnabled =
    !!autoUpdateSetting && autoUpdateSetting !== "disabled";
  const isCustomVersion = validator.isValidVersion(autoUpdateSetting);
  const [autoUpdateMethod, setAutoUpdateMethod] = useState(
    isAutoUpdateEnabled ? (isCustomVersion ? "custom" : "latest") : "disabled",
  );

  const [autoUpdateCustomVersion, setAutoUpdateCustomVersion] = useState(
    isCustomVersion ? autoUpdateSetting : "",
  );

  const [postQuantumMode, setPostQuantumMode] = useState<PostQuantumMode>(
    account.settings?.pq_mlkem_mode ?? "off",
  );

  const [peerExposeEnabled, setPeerExposeEnabled] = useState<boolean>(
    account?.settings?.peer_expose_enabled ?? false,
  );
  const [peerExposeGroups, setPeerExposeGroups, { save: saveGroups }] =
    useGroupHelper({
      initial: account.settings?.peer_expose_groups,
    });
  const peerExposeGroupNames = useMemo(
    () => peerExposeGroups.map((g) => g.name).sort(),
    [peerExposeGroups],
  );

  const { hasChanges, updateRef } = useHasChanges([
    autoUpdateMethod,
    autoUpdateCustomVersion,
    postQuantumMode,
    peerExposeEnabled,
    peerExposeGroupNames,
  ]);

  const handleUpdateMethodChange = (value: string) => {
    setAutoUpdateMethod(value);
    if (value === "disabled" || value === "latest") {
      setAutoUpdateCustomVersion("");
    }
  };

  const versionError = useMemo(() => {
    const msg = t("clientSettings.versionError");
    if (autoUpdateCustomVersion == "") return "";
    if (autoUpdateCustomVersion == "-") return "";
    const validSemver = validator.isValidVersion(autoUpdateCustomVersion);
    if (!validSemver) return msg;
    return "";
  }, [autoUpdateCustomVersion, t]);

  const canSaveCustomVersion =
    autoUpdateCustomVersion !== "" &&
    autoUpdateMethod === "custom" &&
    versionError === "";

  const isSaveButtonDisabled = useMemo(() => {
    return (
      !hasChanges ||
      !permission.settings.update ||
      (autoUpdateMethod === "custom" && !canSaveCustomVersion) ||
      (peerExposeEnabled && peerExposeGroups.length === 0)
    );
  }, [
    hasChanges,
    permission.settings.update,
    autoUpdateMethod,
    canSaveCustomVersion,
    peerExposeEnabled,
    peerExposeGroups,
  ]);

  const saveChanges = async () => {
    const groups = await saveGroups();
    const peerExposeGroupIds = groups
      .map((group) => group.id)
      .filter(Boolean) as string[];

    notify({
      title: t("clientSettings.notifyTitle"),
      description: t("clientSettings.updatedDescription"),
      promise: saveRequest
        .put({
          id: account.id,
          settings: {
            ...account.settings,
            auto_update_version: autoUpdateCustomVersion || autoUpdateMethod,
            auto_update_always: false,
            pq_mlkem_mode: postQuantumMode,
            peer_expose_enabled: peerExposeEnabled,
            peer_expose_groups: peerExposeGroupIds,
            lazy_connection_enabled: lazyConnection,
            agent_network_only: agentNetworkOnly,
            peer_hostname_collision_rejected: hostnameCollisionRejected,
          },
        })
        .then(() => {
          mutate("/accounts");
          updateRef([
            autoUpdateMethod,
            autoUpdateCustomVersion,
            postQuantumMode,
            peerExposeEnabled,
            peerExposeGroupNames,
          ]);
        }),
      loadingMessage: t("clientSettings.updating"),
    });
  };

  const toggleLazyConnection = async (toggle: boolean) => {
    notify({
      title: t("clientSettings.lazyConnectionsTitle"),
      description: toggle
        ? t("clientSettings.lazyConnectionsEnabled")
        : t("clientSettings.lazyConnectionsDisabled"),
      promise: saveRequest
        .put({
          id: account.id,
          settings: {
            ...account.settings,
            lazy_connection_enabled: toggle,
          },
        })
        .then(() => {
          setLazyConnection(toggle);
          mutate("/accounts");
        }),
      loadingMessage: t("clientSettings.lazyConnectionsUpdating"),
    });
  };

  const toggleHostnameCollisionRejected = async (toggle: boolean) => {
    notify({
      title: t("clientSettings.uniquePeerHostnamesTitle"),
      description: toggle
        ? t("clientSettings.uniquePeerHostnamesEnabled")
        : t("clientSettings.uniquePeerHostnamesDisabled"),
      promise: saveRequest
        .put({
          id: account.id,
          settings: {
            ...account.settings,
            peer_hostname_collision_rejected: toggle,
          },
        })
        .then(() => {
          setHostnameCollisionRejected(toggle);
          mutate("/accounts");
        }),
      loadingMessage: t("clientSettings.uniquePeerHostnamesUpdating"),
    });
  };

  const toggleAgentNetworkOnly = async (toggle: boolean) => {
    notify({
      title: t("clientSettings.agentNetworkNotifyTitle"),
      description: toggle
        ? t("clientSettings.agentNetworkEnabled")
        : t("clientSettings.agentNetworkDisabled"),
      promise: saveRequest
        .put({
          id: account.id,
          settings: {
            ...account.settings,
            agent_network_only: toggle,
          },
        })
        .then(() => {
          setAgentNetworkOnly(toggle);
          mutate("/accounts");
        }),
      loadingMessage: t("clientSettings.agentNetworkUpdating"),
    });
  };

  return (
    <Tabs.Content value={"clients"}>
      <div className={"p-default py-6 max-w-2xl"}>
        <div className={"flex items-start justify-between -mt-1"}>
          <h1>{t("settings.clients")}</h1>
          <Button
            variant={"primary"}
            disabled={isSaveButtonDisabled}
            onClick={saveChanges}
            data-testid={"save-clients-settings"}
          >
            {t("common.saveChanges")}
          </Button>
        </div>

        <div className={"flex flex-col gap-10 w-full mt-8"}>
          <div className={"flex flex-col relative"}>
            <Label>
              <RefreshCcw size={15} />
              {t("clientSettings.automaticUpdates")}
              <SmallBadge
                text={t("common.beta")}
                variant={"sky"}
                className={"text-[9px] leading-none py-[3px] px-[5px]"}
                textClassName={"top-0"}
              />
            </Label>
            <HelpText>
              {t("clientSettings.automaticUpdatesHelpPrefix")}{" "}
              {t("clientSettings.automaticUpdatesHelpMiddle")}{" "}
              {t("clientSettings.requiresAtLeast")}{" "}
              <span className={"text-nb-gray-100 dark:text-white font-medium"}>
                v0.61.0
              </span>
              .
            </HelpText>
            <div className={"gap-4 items-center grid grid-cols-2"}>
              <SelectDropdown
                value={autoUpdateMethod}
                onChange={handleUpdateMethodChange}
                options={latestOrCustomVersion}
                data-testid="auto-update-method"
              />
              <Input
                value={autoUpdateCustomVersion}
                customPrefix={t("clientSettings.version")}
                placeholder={t("clientSettings.versionPlaceholder")}
                error={versionError}
                errorTooltip={true}
                disabled={autoUpdateMethod !== "custom"}
                data-testid="auto-update-version-input"
                onChange={(v) => {
                  setAutoUpdateCustomVersion(v.target.value);
                }}
              />
            </div>
          </div>

          <div className={"flex flex-col relative"}>
            <Label>
              <ShieldCheck size={15} />
              {t("clientSettings.postQuantumTitle")}
              <SmallBadge
                text={t("common.beta")}
                variant={"sky"}
                className={"text-[9px] leading-none py-[3px] px-[5px]"}
                textClassName={"top-0"}
              />
            </Label>
            <HelpText>
              {t("clientSettings.postQuantumHelpPrefix")}{" "}
              {t("clientSettings.requiresAtLeast")}{" "}
              <span className={"text-nb-gray-100 dark:text-white font-medium"}>
                v0.85.0
              </span>
              .{" "}
              <InlineLink
                href={
                  "https://docs.netbird.io/client/post-quantum-cryptography#set-a-minimum-mode-for-the-account"
                }
                target={"_blank"}
              >
                {t("common.learnMore")}
                <ExternalLinkIcon size={12} />
              </InlineLink>
            </HelpText>
            <div className={"grid grid-cols-2"}>
              <SelectDropdown
                value={postQuantumMode}
                onChange={(v) => setPostQuantumMode(v as PostQuantumMode)}
                options={postQuantumModes}
                disabled={!permission.settings.update}
                data-testid="pq-mlkem-mode"
              />
            </div>
            {postQuantumMode === "strict" && (
              <Callout
                className={"mt-3"}
                variant={"warning"}
                icon={
                  <AlertTriangle
                    size={14}
                    className={"shrink-0 relative top-[3px]"}
                  />
                }
              >
                {t("clientSettings.postQuantumStrictWarning")}
              </Callout>
            )}
          </div>

          <div>
            <div>
              <Label>
                <ReverseProxyIcon size={15} className={"text-nb-gray-300"} />
                {t("clientSettings.exposeServices")}
              </Label>
              <HelpText>
                {t("clientSettings.exposeServicesHelpLine1")} <br />{" "}
                {t("clientSettings.requiresAtLeast")}{" "}
                <span className={"text-nb-gray-100 dark:text-white font-medium"}>
                  v0.66.0
                </span>
                .
              </HelpText>
            </div>

            <FancyToggleSwitch
              className={"mt-2"}
              value={peerExposeEnabled}
              onChange={setPeerExposeEnabled}
              data-testid="peer-expose"
              label={t("clientSettings.enablePeerExpose")}
              helpText={t("clientSettings.enablePeerExposeHelp")}
              disabled={!permission.settings.update}
            />

            <div
              className={cn(
                "border border-nb-gray-900 border-t-0 rounded-b-md bg-nb-gray-940 px-[1.28rem] pt-3 pb-5 flex flex-col gap-4 mx-[0.25rem]",
                !peerExposeEnabled
                  ? "opacity-50 pointer-events-none"
                  : "bg-nb-gray-930/80",
              )}
            >
              <div className={"mt-2"}>
                <Label>{t("clientSettings.allowedPeerGroups")}</Label>
                <HelpText>
                  {t("clientSettings.allowedPeerGroupsHelp")}
                </HelpText>
                <PeerGroupSelector
                  values={peerExposeGroups}
                  onChange={setPeerExposeGroups}
                  placeholder={t("clientSettings.selectPeerGroups")}
                  data-testid="peer-expose-groups-selector"
                />
              </div>
            </div>
          </div>

          <div>
            <Label>
              <ClockFadingIcon size={15} />
              {t("clientSettings.lazyConnectionsTitle")}
            </Label>

            <HelpText>
              {t("clientSettings.lazyConnectionsHelpPrefix")}
            </HelpText>
            <FancyToggleSwitch
              className={"mt-2"}
              value={lazyConnection}
              onChange={toggleLazyConnection}
              data-testid="lazy-connections"
              label={<>{t("clientSettings.enableLazyConnections")}</>}
              helpText={
                <>
                  {t("clientSettings.enableLazyConnectionsHelp")}
                </>
              }
              disabled={!permission.settings.update}
            />
          </div>

          <div>
            <Label>
              <TagIcon size={15} />
              {t("clientSettings.uniquePeerHostnamesTitle")}
            </Label>
            <HelpText>
              {t("clientSettings.uniquePeerHostnamesHelp")}
            </HelpText>
            <FancyToggleSwitch
              className={"mt-2"}
              value={hostnameCollisionRejected}
              onChange={toggleHostnameCollisionRejected}
              data-testid="peer-hostname-collision-rejected"
              label={t("clientSettings.rejectHostnameCollisions")}
              helpText={t("clientSettings.rejectHostnameCollisionsHelp")}
              disabled={!permission.settings.update}
            />
          </div>

          {agentNetworkEnabled && (
            <div>
              <Label>
                <AgentNetworkIcon size={15} />
                {t("clientSettings.agentNetwork")}
              </Label>
              <HelpText>
                {t("clientSettings.agentNetworkHelp")}
              </HelpText>
              <FancyToggleSwitch
                className={"mt-2"}
                value={agentNetworkOnly}
                onChange={toggleAgentNetworkOnly}
                data-testid="agent-network-only"
                label={t("clientSettings.agentNetworkFocusedView")}
                helpText={t("clientSettings.agentNetworkFocusedViewHelp")}
                disabled={!permission.settings.update}
              />
            </div>
          )}
        </div>
      </div>
    </Tabs.Content>
  );
}

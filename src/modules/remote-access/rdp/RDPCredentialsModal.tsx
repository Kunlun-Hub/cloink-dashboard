import Button from "@components/Button";
import { Callout } from "@components/Callout";
import HelpText from "@components/HelpText";
import { Input } from "@components/Input";
import { Label } from "@components/Label";
import { Modal, ModalContent, ModalFooter } from "@components/modal/Modal";
import ModalHeader from "@components/modal/ModalHeader";
import Separator from "@components/Separator";
import { getOperatingSystem } from "@hooks/useOperatingSystem";
import { IconLoader2 } from "@tabler/icons-react";
import {
  ChevronsLeftRightEllipsis,
  KeyRoundIcon,
  MonitorIcon,
  TriangleAlertIcon,
  User2,
} from "lucide-react";
import * as React from "react";
import { useCallback, useMemo, useState } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import { OperatingSystem } from "@/interfaces/OperatingSystem";
import { Peer } from "@/interfaces/Peer";
import {
  type IPVersion,
  IPVersionSelect,
} from "@/modules/remote-access/IPVersionSelect";
import { RDPCredentials } from "@/modules/remote-access/rdp/useRemoteDesktop";

type Props = {
  open: boolean;
  peer: Peer;
  onConnect?: (credentials: RDPCredentials) => void;
  error?: string;
  loading?: boolean;
  initialIpVersion?: string | null;
};

export const RDPCredentialsModal = ({
  open,
  peer,
  onConnect,
  error,
  loading,
  initialIpVersion,
}: Props) => {
  const { t } = useI18n();
  const defaultUsername =
    getOperatingSystem(peer?.os) === OperatingSystem.WINDOWS
      ? "Administrator"
      : "root";
  const [username, setUsername] = useState(defaultUsername);
  const [password, setPassword] = useState("");

  const [port, setPort] = useState("3389");
  // Anything the URL carried other than a usable "6" falls back to "4", so the
  // state is always one of the two the select and the credentials accept.
  const [ipVersion, setIpVersion] = useState<IPVersion>(
    initialIpVersion === "6" && peer.ipv6 ? "6" : "4",
  );

  const userNameError = useMemo(() => {
    if (username?.length === 0) return t("rdp.usernameEmptyError");
  }, [username]);

  const portError = useMemo(() => {
    const portNumber = Number(port);
    const isValid =
      Number.isInteger(portNumber) && portNumber > 0 && portNumber <= 65535;
    if (!isValid) return t("rdp.portRangeError");
  }, [port]);

  const hasAnyError = useMemo(() => {
    if (userNameError !== undefined) return true;
    return portError !== undefined;
  }, [userNameError, portError]);

  const handleConnect = useCallback(() => {
    if (hasAnyError || !onConnect) return;

    let parsedUsername = username;
    let parsedDomain = "";

    // Parse DOMAIN\username format
    if (username.includes("\\")) {
      const parts = username.split("\\");
      if (parts.length === 2) {
        parsedDomain = parts[0];
        parsedUsername = parts[1];
      }
    }
    // Parse username@domain format
    else if (username.includes("@")) {
      const parts = username.split("@");
      if (parts.length === 2) {
        parsedUsername = parts[0];
        parsedDomain = parts[1];
      }
    }

    onConnect({
      username: parsedUsername,
      password,
      domain: parsedDomain,
      port: Number(port),
      ipVersion,
    });
  }, [hasAnyError, onConnect, username, password, port, ipVersion]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !hasAnyError && !loading) {
        handleConnect();
      }
    },
    [handleConnect, hasAnyError, loading],
  );

  return (
    <Modal open={open} onOpenChange={undefined}>
      <ModalContent maxWidthClass={"max-w-xl"} showClose={false}>
        <ModalHeader
          icon={<MonitorIcon size={18} />}
          title={peer.name}
          description={t("rdp.description").replace("{ip}", peer.ip)}
          color={"netbird"}
        />
        <Separator />

        <form
          className={"px-8 py-6 flex flex-col gap-8"}
          onSubmit={(e) => {
            e.preventDefault();
            handleConnect();
          }}
        >
          {error && (
            <Callout variant={"error"} icon={<TriangleAlertIcon size={14} />}>
              {error}
            </Callout>
          )}
          <div>
            <Label>{t("rdp.usernameAndPassword")}</Label>
            <HelpText>
              {t("rdp.usernameAndPasswordHelp")}
            </HelpText>
            <div className={"flex flex-col gap-2 w-full"}>
              <Input
                placeholder={t("rdp.administratorOrDomainPlaceholder")}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                onKeyDown={handleKeyDown}
                name="username"
                autoComplete={"username"}
                error={userNameError}
                errorTooltip={true}
                errorTooltipPosition={"top-right"}
                customPrefix={
                  <User2 size={16} className={"text-nb-gray-300"} />
                }
              />
              <Input
                value={password}
                placeholder={t("rdp.enterPasswordPlaceholder")}
                type={"password"}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={handleKeyDown}
                name="password"
                autoComplete={"current-password"}
                error={undefined}
                errorTooltip={true}
                errorTooltipPosition={"top-right"}
                customPrefix={
                  <KeyRoundIcon size={16} className={"text-nb-gray-300"} />
                }
              />
            </div>
          </div>
          <div>
            <Label>{t("rdp.port")}</Label>
            <HelpText>
              {t("rdp.portHelp")}
            </HelpText>
            <Input
              maxWidthClass={""}
              placeholder={"3389"}
              min={1}
              max={65535}
              value={port}
              type={"number"}
              error={portError}
              errorTooltip={true}
              errorTooltipPosition={"top-right"}
              onChange={(e) => setPort(e.target.value)}
              onKeyDown={handleKeyDown}
              customPrefix={
                <ChevronsLeftRightEllipsis
                  size={16}
                  className={"text-nb-gray-300"}
                />
              }
            />
          </div>
          <div>
            <Label>{t("rdp.ipVersion")}</Label>
            <HelpText>{t("rdp.ipVersionHelp")}</HelpText>
            <IPVersionSelect
              value={ipVersion}
              onChange={setIpVersion}
              hasIPv6={!!peer.ipv6}
            />
          </div>
        </form>

        <ModalFooter className={"items-center"}>
          <div className={"flex gap-3 w-full justify-end"}>
            <Button
              type="submit"
              variant={"primary"}
              disabled={hasAnyError || loading}
              onClick={handleConnect}
            >
              {loading && <IconLoader2 size={16} className={"animate-spin"} />}
              {t("rdp.connect")}
            </Button>
          </div>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

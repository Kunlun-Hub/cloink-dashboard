import Button from "@components/Button";
import Code from "@components/Code";
import {
  Modal,
  ModalClose,
  ModalContent,
  ModalFooter,
} from "@components/modal/Modal";
import ModalHeader from "@components/modal/ModalHeader";
import Separator from "@components/Separator";
import Steps from "@components/Steps";
import { Mark } from "@components/ui/Mark";
import { cn } from "@utils/helpers";
import { PlusCircle, TerminalSquare } from "lucide-react";
import * as React from "react";
import { useState } from "react";
import { SegmentedTabs } from "@components/SegmentedTabs";
import AndroidIcon from "@/assets/icons/AndroidIcon";
import NetBirdIcon from "@/assets/icons/NetBirdIcon";
import { getOperatingSystem } from "@hooks/useOperatingSystem";
import { isNetbirdSSHProtocolSupported } from "@utils/version";
import { OperatingSystem } from "@/interfaces/OperatingSystem";
import { Peer } from "@/interfaces/Peer";
import { PeerSSHPolicyModal } from "@/modules/peer/PeerSSHPolicyModal";
import { useI18n } from "@/i18n/I18nProvider";

type Props = {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSuccess?: () => void;
  peer?: Peer;
};

export const PeerSSHInstructions = ({
  open,
  onOpenChange,
  onSuccess,
  peer,
}: Props) => {
  const { t } = useI18n();
  const [client, setClient] = useState("cli");
  // Peers already on v0.61.0+ don't need to be told which release started
  // requiring a policy.
  const peerRequiresSSHPolicy = isNetbirdSSHProtocolSupported(
    peer?.version ?? "",
  );
  const [policyModal, setPolicyModal] = useState(false);

  // Enabling the SSH server and root login require root, or an administrator on
  // Windows, since they decide who may obtain a shell on that machine.
  const isWindows =
    !!peer?.os && getOperatingSystem(peer.os) === OperatingSystem.WINDOWS;
  const prefix = isWindows ? "" : "sudo ";

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent
        maxWidthClass={cn("relative", "max-w-2xl")}
        showClose={true}
      >
        <ModalHeader
          icon={<TerminalSquare size={16} />}
          title={t("peerSsh.enableAccess")}
          description={t("peerSsh.enableAccessDescription")}
          color={"netbird"}
        />

        <Separator />

        <div className={"px-8 py-3 flex flex-col gap-0 z-0 mt-1"}>
          <SegmentedTabs value={client} onChange={setClient}>
            <SegmentedTabs.List className={"rounded-lg border"}>
              <SegmentedTabs.Trigger value={"cli"}>
                <TerminalSquare size={16} />
                {t("peerSsh.cliClient")}
              </SegmentedTabs.Trigger>
              <SegmentedTabs.Trigger value={"gui"}>
                <NetBirdIcon size={16} />
                {t("peerSsh.desktopClient")}
              </SegmentedTabs.Trigger>
              <SegmentedTabs.Trigger value={"android"}>
                <AndroidIcon size={16} className={"fill-nb-gray-400"} />
                {t("postureChecks.osAndroid")}
              </SegmentedTabs.Trigger>
            </SegmentedTabs.List>
          </SegmentedTabs>

          <Steps>
            <Steps.Step step={1}>
              {client === "cli" && (
                <>
                  <p className={"font-normal"}>
                    {t("peerSsh.cliStepIntro")}{" "}
                    {isWindows
                      ? t("peerSsh.cliStepCommandsElevated")
                      : t("peerSsh.cliStepCommandsRoot")}
                    {t("peerSsh.cliStepIntroSuffix")}
                  </p>
                  <Code codeToCopy={`${prefix}cloink down`}>
                    <Code.Line>{`${prefix}cloink down`}</Code.Line>
                  </Code>
                  <Code>
                    <Code.Line>{`${prefix}cloink up --allow-server-ssh --enable-ssh-root`}</Code.Line>
                  </Code>
                </>
              )}

              {client === "gui" && (
                <p className={"font-normal"}>
                  {t("peerSsh.desktopStepPrefix")}{" "}
                  <Mark>{t("peerSsh.settings")}</Mark>{" "}
                  {t("peerSsh.desktopStepTurnOn")}{" "}
                  <Mark>{t("peerSsh.enableSshServer")}</Mark>{" "}
                  {t("peerSsh.desktopStepOnSshTabPrefix")}{" "}
                  <Mark>{t("peerSsh.ssh")}</Mark>{" "}
                  {t("peerSsh.desktopStepRootPrefix")}{" "}
                  {isWindows
                    ? t("peerSsh.roleAdministrator")
                    : t("peerSsh.roleRoot")}
                  {t("peerSsh.desktopStepEnableRoot")}{" "}
                  <Mark>{t("peerSsh.allowRootLogin")}</Mark>{" "}
                  {t("peerSsh.desktopStepSameTab")}
                </p>
              )}

              {client === "android" && (
                <p className={"font-normal"}>
                  {t("peerSsh.androidStepPrefix")}{" "}
                  <Mark>{t("peerSsh.settings")}</Mark>
                  {t("peerSsh.androidStepThen")}{" "}
                  <Mark>{t("peerSsh.advanced")}</Mark>{" "}
                  {t("peerSsh.desktopStepTurnOn")}{" "}
                  <Mark>{t("peerSsh.enableSshServer")}</Mark>.
                </p>
              )}
            </Steps.Step>

            <Steps.Step step={2}>
              <p className={"font-normal"}>
                {peerRequiresSSHPolicy
                  ? t("peerSsh.explicitPolicyRequiredShort")
                  : t("peerSsh.explicitPolicyRequired")}
              </p>
              <div className={"mt-2"}>
                <Button
                  variant={"secondary"}
                  onClick={() => setPolicyModal(true)}
                >
                  <PlusCircle size={16} />
                  {t("peerSsh.createPolicy")}
                </Button>
              </div>
            </Steps.Step>
            <Steps.Step step={3} line={false}>
              <p className={"font-normal"}>
                {t("peerSsh.finishStepPrefix")} <br />
                {t("peerSsh.finishStepMiddle")}{" "}
                <Mark>{t("peerSsh.finishSetup")}</Mark>{" "}
                {t("peerSsh.finishStepSuffix")}
              </p>
            </Steps.Step>
          </Steps>
        </div>

        <ModalFooter className={"items-center"}>
          <div className={"flex gap-3 w-full justify-end"}>
            <ModalClose asChild={true}>
              <Button variant={"secondary"}>{t("common.cancel")}</Button>
            </ModalClose>

            <Button variant={"primary"} onClick={onSuccess}>
              {t("peerSsh.finishSetup")}
            </Button>
          </div>
        </ModalFooter>

        <PeerSSHPolicyModal
          open={policyModal}
          onOpenChange={setPolicyModal}
          peer={peer}
        />
      </ModalContent>
    </Modal>
  );
};

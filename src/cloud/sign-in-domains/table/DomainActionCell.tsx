import Button from "@components/Button";
import FullTooltip from "@components/FullTooltip";
import { notify } from "@components/Notification";
import { cn } from "@utils/helpers";
import { TrashIcon } from "lucide-react";
import * as React from "react";
import { useState } from "react";
import { useSignInDomains } from "@/cloud/sign-in-domains/useSignInDomains";
import { useDialog } from "@/contexts/DialogProvider";
import { usePermissions } from "@/contexts/PermissionsProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { DomainValidationStatus, SignInDomain } from "@/interfaces/Account";
import { DomainVerificationModal } from "@/modules/integrations/sso/DomainVerificationModal";

type Props = {
  domain: SignInDomain;
};

export default function DomainActionCell({ domain }: Readonly<Props>) {
  const { t } = useI18n();
  const { permission } = usePermissions();
  const { verifyDomain, deleteDomain, mutate } = useSignInDomains();
  const { confirm } = useDialog();
  const [modal, setModal] = useState(false);

  const isVerified =
    domain.validation_status === DomainValidationStatus.VERIFIED;
  const connections = domain.connections ?? [];

  const removeBlockedReason: React.ReactNode = domain.is_primary ? (
    <>
      {t("signInDomains.primaryDomainLine1")}
      <br />
      {t("signInDomains.primaryDomainLine2")}
    </>
  ) : connections.length > 0 ? (
    <>
      {t("signInDomains.ssoDomainLine1")}
      <br />
      {t("signInDomains.ssoDomainLine2")}
    </>
  ) : undefined;

  const deleteDomainHandler = async () => {
    const choice = await confirm({
      title: t("signInDomains.removeConfirmTitle", { domain: domain.name }),
      description: t("signInDomains.removeConfirmDescription"),
      confirmText: t("common.remove"),
      cancelText: t("common.cancel"),
      type: "danger",
      maxWidthClass: "max-w-md",
    });
    if (!choice) return;
    notify({
      title: t("signInDomains.title"),
      description: t("sso.domain.removed", { name: domain.name }),
      promise: deleteDomain(domain.id).then((res) => {
        mutate().catch(() => {});
        return res;
      }),
      loadingMessage: t("sso.domain.removing"),
    });
  };

  return (
    <div
      className={
        "relative top-[2px] flex gap-2 items-center justify-end ml-auto min-h-[34px]"
      }
    >
      <DomainVerificationModal
        open={modal}
        onOpenChange={setModal}
        domain={domain.name}
        token={domain.validation_token}
        onVerify={() =>
          verifyDomain(domain.id).then((res) => {
            mutate().catch(() => {});
            return res;
          })
        }
      />

      {!isVerified && (
        <Button
          variant={"secondary"}
          size={"xs"}
          className={"!px-3"}
          disabled={!permission.settings.update}
          onClick={() => setModal(true)}
          data-testid={"verify-domain"}
        >
          {t("sso.domain.verify")}
        </Button>
      )}

      <FullTooltip
        content={
          <div className={"text-xs max-w-xs"}>
            {removeBlockedReason ?? t("signInDomains.removeDomain")}
          </div>
        }
        interactive={false}
      >
        <Button
          variant={"danger-outline"}
          size={"xs"}
          className={cn(
            "!p-0 !h-[34px] !w-[34px]",
            removeBlockedReason && "pointer-events-none",
          )}
          disabled={!!removeBlockedReason || !permission.settings.update}
          onClick={deleteDomainHandler}
          aria-label={t("signInDomains.removeDomain")}
          data-testid={"remove-domain"}
        >
          <TrashIcon size={14} />
        </Button>
      </FullTooltip>
    </div>
  );
}

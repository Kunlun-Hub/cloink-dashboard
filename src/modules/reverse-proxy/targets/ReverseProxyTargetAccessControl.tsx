import HelpText from "@components/HelpText";
import { Label } from "@components/Label";
import {
  SelectDropdown,
  SelectOption,
} from "@components/select/SelectDropdown";
import { LockKeyhole, LockOpen, ShieldX } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import {
  TargetAccessAction,
  type TargetAccessAction as TargetAccessActionValue,
} from "@/interfaces/ReverseProxy";

type Props = {
  value?: string;
  onChange: (value: TargetAccessActionValue) => void;
  privateService: boolean;
};

const isKnownAction = (value: string): value is TargetAccessActionValue =>
  Object.values(TargetAccessAction).some((action) => action === value);

export default function ReverseProxyTargetAccessControl({
  value,
  onChange,
  privateService,
}: Readonly<Props>) {
  const { t } = useI18n();
  const selectedValue = value ?? TargetAccessAction.INHERIT;
  const hasUnsupportedValue = !isKnownAction(selectedValue);

  const options: SelectOption[] = [
    {
      label: t("reverseProxy.targetAccessInherit"),
      value: TargetAccessAction.INHERIT,
      icon: LockKeyhole,
    },
    {
      label: t("reverseProxy.targetAccessBypass"),
      value: TargetAccessAction.BYPASS,
      icon: LockOpen,
      disabled: privateService,
    },
    {
      label: t("reverseProxy.targetAccessBlock"),
      value: TargetAccessAction.BLOCK,
      icon: ShieldX,
    },
  ];

  if (hasUnsupportedValue) {
    options.push({
      label: t("reverseProxy.targetAccessUnsupportedOption", {
        value: selectedValue,
      }),
      value: selectedValue,
      disabled: true,
    });
  }

  return (
    <div
      className={"flex items-center justify-between gap-6"}
      data-testid={"target-access-control-setting"}
    >
      <div>
        <Label>{t("reverseProxy.targetAccessLabel")}</Label>
        <HelpText className={"mb-0 max-w-sm"}>
          {t("reverseProxy.targetAccessHelp")}
        </HelpText>
        {privateService && (
          <div data-testid={"target-access-control-private-service"}>
            <HelpText className={"mb-0 mt-1 !text-yellow-400"}>
              {t("reverseProxy.targetAccessPrivateServiceNotice")}
            </HelpText>
          </div>
        )}
        {hasUnsupportedValue && (
          <div data-testid={"target-access-action-unsupported"}>
            <HelpText className={"mb-0 mt-1 !text-yellow-400"}>
              {t("reverseProxy.targetAccessUnsupportedNotice")}
            </HelpText>
          </div>
        )}
      </div>
      <SelectDropdown
        value={selectedValue}
        onChange={(next) => onChange(next as TargetAccessActionValue)}
        options={options}
        popoverWidth={260}
        className={"w-[260px]"}
        data-testid={"target-access-action"}
      />
    </div>
  );
}

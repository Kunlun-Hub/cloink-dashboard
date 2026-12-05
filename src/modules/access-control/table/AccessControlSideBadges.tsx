import { BADGE_LIMITS, collapseBadges } from "@components/ui/collapseBadges";
import { CollapsedBadge } from "@components/ui/CollapsedBadge";
import MultipleGroups from "@components/ui/MultipleGroups";
import { userBadgeLabel } from "@components/ui/UserBadge";
import * as React from "react";
import { useUsers } from "@/contexts/UsersProvider";
import { useI18n } from "@/i18n/I18nProvider";
import { Group } from "@/interfaces/Group";
import { AccessControlUserBadges } from "@/modules/access-control/table/AccessControlUserBadges";
import { localizeGroupName } from "@/utils/serverLabels";

type Props = {
  groups: Group[];
  userIds: string[];
  showUsers?: boolean;
  disableRedirect?: boolean;
};

// CLOINK: user-acl — renders both group and user badges for one rule side,
// collapsing the overflow into a +N badge whose title lists every hidden name.
export function AccessControlSideBadges({
  groups,
  userIds,
  showUsers = false,
  disableRedirect = false,
}: Readonly<Props>) {
  const { users } = useUsers();
  const { t } = useI18n();

  const collapsed = collapseBadges(groups, userIds);
  const hiddenNames = [
    ...collapsed.hiddenGroups.map((group) =>
      localizeGroupName(group.name, t),
    ),
    ...collapsed.hiddenUsers.map((id) =>
      userBadgeLabel(
        users?.find((candidate) => candidate.id === id),
        id,
      ),
    ),
  ];

  return (
    <>
      {collapsed.visibleGroups.length > 0 && (
        <MultipleGroups
          groups={collapsed.visibleGroups}
          showUsers={showUsers}
          disableRedirect={disableRedirect}
          countOnly
          countThreshold={BADGE_LIMITS.groups}
        />
      )}
      <AccessControlUserBadges userIds={collapsed.visibleUsers} />
      <CollapsedBadge count={collapsed.hiddenCount} names={hiddenNames} />
    </>
  );
}

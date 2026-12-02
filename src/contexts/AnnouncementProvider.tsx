import { AnnouncementVariant } from "@components/ui/AnnouncementBanner";
import { deploymentAnnouncement } from "@utils/announcement";
import loadConfig from "@utils/config";
import md5 from "crypto-js/md5";
import React, { createContext, useContext, useEffect, useState } from "react";
import { trialExpiresInfo, usageLimitInfo } from "@/contexts/BillingProvider";
import { usePermissions } from "@/contexts/PermissionsProvider";

const config = loadConfig();

const STORAGE_KEY = "cloink-announcements";

interface AnnouncementStore {
  closedAnnouncements: string[];
}

export interface Announcement extends AnnouncementVariant {
  tag: string;
  text: string;
  link?: string;
  linkText?: string;
  isExternal?: boolean;
  closeable: boolean;
  isCloudOnly: boolean;
}

interface AnnouncementInfo extends Announcement {
  isOpen: boolean;
  hash: string;
}

type Props = {
  children: React.ReactNode;
};

const AnnouncementContext = createContext(
  {} as {
    bannerHeight: number;
    setBannerHeight: (height: number) => void;
    announcements?: AnnouncementInfo[];
    closeAnnouncement: (hash: string) => void;
    setAnnouncements: React.Dispatch<
      React.SetStateAction<AnnouncementInfo[] | undefined>
    >;
  },
);

const getClosedAnnouncements = (): string[] => {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    const stored: AnnouncementStore | null = data ? JSON.parse(data) : null;
    return stored?.closedAnnouncements ?? [];
  } catch {
    return [];
  }
};

const saveClosedAnnouncements = (closedAnnouncements: string[]) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ closedAnnouncements }));
  } catch {}
};

export default function AnnouncementProvider({ children }: Readonly<Props>) {
  const [announcements, setAnnouncements] = useState<AnnouncementInfo[]>();
  const [measuredHeight, setMeasuredHeight] = useState(0);
  const { isRestricted } = usePermissions();

  useEffect(() => {
    if (announcements !== undefined || isRestricted) return;

    const closedAnnouncements = getClosedAnnouncements();
    const allAnnouncements: AnnouncementInfo[] = [];

    // Only show operator-configured deployment announcements (NETBIRD_ANNOUNCEMENT).
    // Remote GitHub announcements and upstream MSP promotions are intentionally disabled.
    const deployment = deploymentAnnouncement(config.announcement);
    if (deployment) {
      const hash = md5(deployment.text).toString();
      allAnnouncements.push({
        ...deployment,
        hash,
        isOpen: !closedAnnouncements.includes(hash),
      });
    }

    // Add billing announcements (initially closed, opened by BillingProvider if needed)
    allAnnouncements.unshift({
      ...trialExpiresInfo,
      hash: md5(trialExpiresInfo.text).toString(),
      isOpen: false,
    });

    allAnnouncements.unshift({
      ...usageLimitInfo,
      hash: md5(usageLimitInfo.text).toString(),
      isOpen: false,
    });

    setAnnouncements(allAnnouncements);
  }, [announcements, isRestricted]);

  const closeAnnouncement = (hash: string) => {
    if (!announcements) return;
    const updated = announcements.map((a) =>
      a.hash === hash ? { ...a, isOpen: false } : a,
    );
    const closedAnnouncements = updated
      .filter((a) => !a.isOpen)
      .map((a) => a.hash);
    saveClosedAnnouncements(closedAnnouncements);
    setAnnouncements(updated);
  };

  const bannerHeight = announcements?.some((a) => a.isOpen)
    ? measuredHeight
    : 0;

  return (
    <AnnouncementContext.Provider
      value={{
        bannerHeight,
        setBannerHeight: setMeasuredHeight,
        announcements,
        closeAnnouncement,
        setAnnouncements,
      }}
    >
      {children}
    </AnnouncementContext.Provider>
  );
}

export const useAnnouncement = () => useContext(AnnouncementContext);

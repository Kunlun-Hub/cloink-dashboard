import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useEffect } from "react";
import { screen } from "storybook/test";
import PeersPage from "@/app/(dashboard)/peers/page";
import type { Announcement } from "@/contexts/AnnouncementProvider";
import { useAnnouncement } from "@/contexts/AnnouncementProvider";
import DashboardLayout from "@/layouts/DashboardLayout";
import { settle } from "@/storybook/wait";

/* Cloink no longer fetches the upstream announcements feed, so a story seeds
   the banner it wants to show instead of mocking a remote request. */
const withAnnouncement = (announcement: Partial<Announcement>) => ({
  announcement: {
    tag: "",
    text: "",
    closeable: true,
    isCloudOnly: false,
    variant: "default",
    ...announcement,
  } as Announcement,
});

const SeedAnnouncement = ({
  announcement,
}: {
  announcement: Announcement;
}) => {
  const { setAnnouncements } = useAnnouncement();
  useEffect(() => {
    // Let AnnouncementProvider settle its own (empty) list first.
    const id = setTimeout(() => {
      setAnnouncements([{ ...announcement, hash: "storybook", isOpen: true }]);
    }, 0);
    return () => clearTimeout(id);
  }, [announcement, setAnnouncements]);
  return null;
};

const meta: Meta = {
  title: "Components/AnnouncementBanner",
  parameters: { nextjs: { navigation: { pathname: "/peers" } } },
  render: (_args, { parameters }) => (
    <DashboardLayout>
      <SeedAnnouncement
        announcement={parameters.announcement as Announcement}
      />
      <PeersPage />
    </DashboardLayout>
  ),
  play: async ({ parameters }) => {
    const announcement = parameters.announcement as Announcement;
    await screen.findByText(announcement.text, {}, { timeout: 5000 });
    // The close button is a plain div around the X icon; the capture-hover
    // tag hovers whatever carries data-capture.
    document
      .querySelector("svg.lucide-x")
      ?.parentElement?.setAttribute("data-capture", "");
    await settle(500);
  },
};
export default meta;

type Story = StoryObj;

export const Default: Story = {
  tags: ["capture-hover"],
  parameters: withAnnouncement({
    tag: "New",
    text: "Cloink adds remote jobs and a redesigned control center.",
    link: "https://example.com/blog",
    linkText: "Read the release notes",
    isExternal: true,
  }),
};

export const DefaultWithoutTagOrLink: Story = {
  parameters: withAnnouncement({
    text: "Scheduled maintenance on October 12 between 02:00 and 03:00 UTC.",
  }),
};

export const Important: Story = {
  tags: ["capture-hover"],
  parameters: withAnnouncement({
    variant: "important",
    tag: "Action required",
    text: "Your trial ends in 3 days. Upgrade to keep your peers connected.",
    link: "/plans",
    linkText: "View plans",
  }),
};

/* Matches a deployment announcement from the operator config: important,
   untagged, not closeable. */
export const ImportantNotCloseable: Story = {
  parameters: withAnnouncement({
    variant: "important",
    closeable: false,
    text: "Staging dashboard: connected to management at mgmt-staging.example.com",
  }),
};

export const LongText: Story = {
  parameters: withAnnouncement({
    tag: "Update",
    text:
      "We are rolling out a new peer approval flow across all regions over the next two weeks. " +
      "Peers that were already approved stay approved, and no action is needed unless your " +
      "organization relies on the legacy approval API.",
    link: "https://docs.example.com",
    linkText: "Learn more",
  }),
};

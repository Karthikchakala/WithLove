import { Notice } from "@/components/Notice";

/** Shown once a link's 24 hours are over. */
export const Expired = () => (
  <Notice title="This keepsake has closed">
    It was open for a little while, just for you, and its time is now over. If you missed it, ask the person who sent it. They can open it again.
  </Notice>
);

"use client";

import { useEffect } from "react";
import { Notice } from "@/components/Notice";
import styles from "@/components/notice.module.css";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <Notice title="This page didn't load" action={<button className={styles.button} onClick={() => retry()}>Try again</button>}>
      Check your connection, then try again.
    </Notice>
  );
}

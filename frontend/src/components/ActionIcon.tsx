import type { ReactNode } from "react";

export type ActionIconName = "clipboard" | "download" | "people";

const iconPaths: Record<ActionIconName, ReactNode> = {
  clipboard: (
    <>
      <rect x="3" y="2.5" width="10" height="12" rx="1.5" />
      <path d="M6 2.5h4v2H6zM5.5 8h5M5.5 11h5" />
    </>
  ),
  download: (
    <>
      <path d="M8 2v8m-3-3 3 3 3-3" />
      <path d="M3 10.5v3h10v-3" />
    </>
  ),
  people: (
    <>
      <circle cx="6" cy="5.5" r="2.5" />
      <path d="M1.8 13c.3-2.2 1.8-3.5 4.2-3.5s3.9 1.3 4.2 3.5M10 3.3a2.5 2.5 0 0 1 0 4.4m1.8 1.8c1.4.5 2.2 1.6 2.4 3.5" />
    </>
  ),
};

export default function ActionIcon({ name }: { name: ActionIconName }) {
  return (
    <svg
      aria-hidden="true"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
      viewBox="0 0 16 16"
    >
      {iconPaths[name]}
    </svg>
  );
}

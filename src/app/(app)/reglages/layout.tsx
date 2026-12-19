import type { ReactNode } from "react";
import { SettingsShell } from "@/features/settings/components/SettingsShell";

export default function ReglagesLayout({ children }: { children: ReactNode }) {
  return <SettingsShell>{children}</SettingsShell>;
}

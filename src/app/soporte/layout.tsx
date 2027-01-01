import type { Metadata } from "next";
import { StaffLayout } from "@/components/panel/staff-nav";

export const metadata: Metadata = { title: { default: "Soporte", template: "%s · Soporte" }, robots: { index: false } };

export default function SupportLayout({ children }: LayoutProps<"/soporte">) {
  return <StaffLayout>{children}</StaffLayout>;
}

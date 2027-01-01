import type { Metadata } from "next";
import { StaffLayout } from "@/components/panel/staff-nav";

export const metadata: Metadata = { title: { default: "Panel", template: "%s · Panel" }, robots: { index: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <StaffLayout>{children}</StaffLayout>;
}

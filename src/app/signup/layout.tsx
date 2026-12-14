import type { ReactNode } from "react";

import { SiteHeader } from "@/components/layout/site-header";

export default function SignupLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <>
      <SiteHeader />
      {children}
    </>
  );
}

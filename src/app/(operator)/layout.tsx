import type { ReactNode } from "react";

import { OperatorShell } from "@/features/operator/components/templates/OperatorShell";

export default function OperatorLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <OperatorShell>{children}</OperatorShell>;
}

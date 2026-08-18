import { DonorProviders } from "./providers";
import { DonorShell } from "./donor-shell";

export default function DonorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DonorProviders>
      <DonorShell>{children}</DonorShell>
    </DonorProviders>
  );
}

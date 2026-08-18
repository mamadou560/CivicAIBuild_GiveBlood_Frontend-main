import { renderBrandIcon } from "@/lib/pwa/brand-icon";

export function GET() {
  return renderBrandIcon({ size: 512, maskable: true });
}

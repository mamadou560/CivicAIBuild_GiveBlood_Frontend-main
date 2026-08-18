import { cn } from "@/lib/utils";

export interface PlaceholderScreenProps {
  title: string;
  description?: string;
  maxWidth?: "sm" | "md" | "lg" | "xl";
  children?: React.ReactNode;
  className?: string;
}

const MAX_WIDTHS: Record<NonNullable<PlaceholderScreenProps["maxWidth"]>, string> = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
};

export function PlaceholderScreen({
  title,
  description,
  maxWidth = "xl",
  children,
  className,
}: PlaceholderScreenProps) {
  return (
    <section
      className={cn(
        "mx-auto flex w-full flex-col gap-6 px-4 py-8",
        MAX_WIDTHS[maxWidth],
        className,
      )}
    >
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-slate-900 md:text-3xl">{title}</h1>
        {description && <p className="text-sm text-slate-600">{description}</p>}
      </header>
      {children}
    </section>
  );
}

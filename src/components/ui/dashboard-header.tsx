import { cn } from "@/lib/utils";

export function DashboardHeader({
  title,
  description,
  eyebrow,
  className,
}: {
  title: string;
  description?: string;
  /** Mono kicker above the title. */
  eyebrow?: string;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-2.5", className)}>
      {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
      <h1 className="page-title text-foreground">{title}</h1>
      {description ? (
        <p className="max-w-[60ch] text-base text-muted-foreground md:text-[1.0625rem]">
          {description}
        </p>
      ) : null}
    </header>
  );
}

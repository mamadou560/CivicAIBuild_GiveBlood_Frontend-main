import { cn } from "@/lib/utils";

export function DashboardHeader({
  title,
  description,
  className,
}: {
  title: string;
  description?: string;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-1.5", className)}>
      <h1 className="text-2xl font-semibold tracking-tight text-foreground md:text-[2rem] md:leading-tight">
        {title}
      </h1>
      {description ? (
        <p className="max-w-2xl text-[0.9375rem] text-muted-foreground">
          {description}
        </p>
      ) : null}
    </header>
  );
}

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
    <header className={cn("flex flex-col gap-1", className)}>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
        {title}
      </h1>
      {description ? (
        <p className="max-w-2xl text-sm text-slate-600">{description}</p>
      ) : null}
    </header>
  );
}

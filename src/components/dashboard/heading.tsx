import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export function DashboardHeading({
  name,
  title,
  image,
  description,
}: {
  name: string;
  title: string;
  image?: string | null;
  description: string;
}) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "F";
  return (
    <div className="flex items-center gap-3 sm:gap-4">
      <Avatar className="size-14">
        <AvatarImage src={image ?? undefined} alt={`${name}'s profile photo`} />
        <AvatarFallback className="bg-accent text-base font-semibold text-accent-foreground">
          {initials}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <h1 className="break-words text-2xl font-bold tracking-tight">
          {title}
        </h1>
        <p className="text-muted-foreground break-words text-sm">
          {description}
        </p>
      </div>
    </div>
  );
}

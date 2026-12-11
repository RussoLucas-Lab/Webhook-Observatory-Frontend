import type { ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const bannerVariants = cva("flex items-start gap-2.5 rounded-md border px-3 py-2", {
  variants: {
    variant: {
      danger: "border-banner-danger-border bg-banner-danger-bg text-banner-danger-fg",
      warning: "border-banner-warning-border bg-banner-warning-bg text-banner-warning-fg",
      paused: "border-banner-paused-border bg-banner-paused-bg text-banner-paused-fg",
      info: "border-banner-info-border bg-banner-info-bg text-banner-info-fg",
    },
  },
});

interface BannerProps {
  variant: NonNullable<VariantProps<typeof bannerVariants>["variant"]>;
  title?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Banner({ variant, title, icon: Icon, action, children, className }: BannerProps) {
  return (
    <div
      role={variant === "danger" ? "alert" : "status"}
      className={cn(bannerVariants({ variant }), className)}
    >
      {Icon ? <Icon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" /> : null}
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div>{children}</div>
      </div>
      {action}
    </div>
  );
}

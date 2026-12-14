import { Link } from "react-router";

/** The row's link: its `after` layer covers the whole (`relative`) row. */
export function RowLink({ to, children }: { to: string; children: string }) {
  return (
    <Link
      to={to}
      title={children}
      className="rounded-xs font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
    >
      <span className="block max-w-64 truncate">{children}</span>
    </Link>
  );
}

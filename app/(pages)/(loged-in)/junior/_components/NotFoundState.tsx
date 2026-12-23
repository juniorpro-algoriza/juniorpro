import Link from "next/link";
import { Button, EmptyData } from "@components";

// Shown when a junior page's main item can't be loaded (unknown id, not joined, removed).
export const NotFoundState = ({
  title,
  description = "It may have been removed, or the link is wrong.",
  backHref,
  backLabel,
}: {
  title: string;
  description?: string;
  backHref: string;
  backLabel: string;
}) => (
  <EmptyData
    className="mt-5"
    title={title}
    description={description}
    action={
      <Link href={backHref}>
        <Button intent="main2" size="mainDefault">
          {backLabel}
        </Button>
      </Link>
    }
  />
);

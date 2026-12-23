"use client";

import { Input } from "@components";
import { cx } from "@lib";
import { SearchIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useDebounceValue } from "usehooks-ts";
interface SearchInputProps {
  className?: string;
  placeholder?: string;
  containerClassName?: string;
}
export const SearchInput = ({
  className,
  placeholder,
  containerClassName,
}: SearchInputProps) => {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { replace } = useRouter();
  const initialQuery = searchParams.get("query") ?? "";
  const [debouncedQuery, setDebouncedQuery] = useDebounceValue(
    initialQuery,
    500
  );

  const handleSearch = (term: string) => {
    // Skip when nothing changed (e.g. on mount): a navigation started while the
    // page's first server actions are in flight leaves those queries pending
    // forever, so lists never load on a hard refresh.
    if (term === (searchParams.get("query") ?? "")) return;
    const params = new URLSearchParams(searchParams.toString());
    if (term) {
      params.set("query", term);
    } else {
      params.delete("query");
    }
    replace(`${pathname}?${params.toString()}`);
  };

  useEffect(() => {
    handleSearch(debouncedQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery]);

  return (
    <div className={cx("relative", containerClassName)}>
      <Input
        type="text"
        placeholder={placeholder}
        defaultValue={initialQuery}
        onChange={(e) => setDebouncedQuery(e.target.value)}
        className={className}
        leftIcon={<SearchIcon />}
      />
    </div>
  );
};

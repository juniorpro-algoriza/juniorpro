"use client";

import { Input, Select } from "@components";
import type { SelectOption } from "../../../../components/Select";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useDebounceValue } from "usehooks-ts";

/** Search box that pushes its value after 400 ms of no typing. */
export const SearchFilter = ({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) => {
  const [text, setText] = useState(value);
  const [debounced] = useDebounceValue(text, 400);

  // Keep in sync when the URL changes (Back, Clear filters).
  useEffect(() => {
    setText(value);
  }, [value]);

  useEffect(() => {
    if (debounced.trim() !== value) onChange(debounced.trim());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  return (
    <div className="min-w-[220px] flex-1">
      <Input
        type="text"
        placeholder={placeholder}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="pl-10"
        leftIcon={<Search size={16} />}
      />
    </div>
  );
};

const ALL = "__all__";

/** Select with an "All" option; "" means no filter. */
export const SelectFilter = ({
  label,
  value,
  options,
  onChange,
  allLabel = "All",
}: {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (v: string) => void;
  allLabel?: string;
}) => (
  <div className="min-w-[170px]">
    <Select
      label={label}
      value={value === "" ? ALL : value}
      options={[
        { label: allLabel, value: ALL },
        ...options.map((o) => ({ ...o, value: String(o.value) })),
      ]}
      onChange={(v) => onChange(v === ALL ? "" : String(v))}
    />
  </div>
);

/**
 * Two native date inputs. Their value is already "YYYY-MM-DD" (no time zone maths).
 * While "from" is after "to", nothing is sent to the API.
 */
export const DateRangeFilter = ({
  label,
  from,
  to,
  onChange,
}: {
  label: string;
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) => {
  const [localFrom, setLocalFrom] = useState(from);
  const [localTo, setLocalTo] = useState(to);

  useEffect(() => {
    setLocalFrom(from);
    setLocalTo(to);
  }, [from, to]);

  const invalid = !!localFrom && !!localTo && localFrom > localTo;

  const update = (f: string, t: string) => {
    setLocalFrom(f);
    setLocalTo(t);
    if (!(f && t && f > t)) onChange(f, t);
  };

  return (
    // mb-2 and h-[50px] match Select and Input, so the filter row lines up.
    <div className="relative mb-2 flex flex-col gap-2">
      <p className="text-sm font-medium text-midnight">{label}</p>
      <div className="flex items-center gap-2">
        <input
          type="date"
          aria-label={`${label} from`}
          value={localFrom}
          max={localTo || undefined}
          onChange={(e) => update(e.target.value, localTo)}
          className="h-[50px] rounded-2xl border border-gray-200 px-3 text-sm"
        />
        <span className="text-gray-400 text-sm">to</span>
        <input
          type="date"
          aria-label={`${label} to`}
          value={localTo}
          min={localFrom || undefined}
          onChange={(e) => update(localFrom, e.target.value)}
          className="h-[50px] rounded-2xl border border-gray-200 px-3 text-sm"
        />
      </div>
      {invalid && (
        <p className="absolute top-full mt-1 text-xs font-medium text-red-600">
          “From” must be on or before “To”.
        </p>
      )}
    </div>
  );
};

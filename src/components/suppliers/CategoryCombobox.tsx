import { useId, useMemo, useState } from "react";

export interface CategoryOption {
  value: string;
  label: string;
}

interface CategoryComboboxProps {
  options: CategoryOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  className?: string;
  renderOption?: (option: CategoryOption) => string;
}

export default function CategoryCombobox({
  options,
  value,
  onChange,
  placeholder,
  ariaLabel,
  className = "",
  renderOption,
}: CategoryComboboxProps) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const selectedOption = options.find((option) => option.value === value);
  const visibleOptions = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("he");
    if (!term) return options;
    return options.filter((option) =>
      option.label.toLocaleLowerCase("he").includes(term),
    );
  }, [options, query]);

  return (
    <div className="relative">
      <input
        role="combobox"
        aria-label={ariaLabel}
        aria-autocomplete="list"
        aria-expanded={isOpen}
        aria-controls={listId}
        value={isOpen ? query : selectedOption?.label || ""}
        onFocus={() => {
          setQuery("");
          setIsOpen(true);
        }}
        onChange={(event) => {
          setQuery(event.target.value);
          setIsOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setIsOpen(false);
          if (event.key === "Enter" && isOpen && visibleOptions.length === 1) {
            event.preventDefault();
            onChange(visibleOptions[0].value);
            setIsOpen(false);
          }
        }}
        onBlur={() => {
          setQuery("");
          setIsOpen(false);
        }}
        placeholder={placeholder}
        className={className}
      />
      {isOpen && (
        <div
          id={listId}
          role="listbox"
          className="absolute right-0 top-full z-40 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white p-1 shadow-lg"
        >
          {visibleOptions.length ? (
            visibleOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={option.value === value}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(option.value);
                  setQuery("");
                  setIsOpen(false);
                }}
                className={`flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-right text-sm ${
                  option.value === value
                    ? "bg-blue-50 font-semibold text-blue-900"
                    : "text-gray-800 hover:bg-gray-50"
                }`}
              >
                <span>{option.label}</span>
                {renderOption && (
                  <span className="text-xs text-gray-500">
                    {renderOption(option)}
                  </span>
                )}
              </button>
            ))
          ) : (
            <p className="px-3 py-3 text-sm text-gray-500">
              לא נמצאו תחומים מתאימים
            </p>
          )}
        </div>
      )}
    </div>
  );
}

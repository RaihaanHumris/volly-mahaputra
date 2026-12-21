export function BrandLogo({
  size = "md",
  showSubtitle = true,
  subtitle = "Tournament Manager",
}: {
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  subtitle?: string;
}) {
  const iconBox =
    size === "sm"
      ? "h-8 w-8 rounded-lg"
      : size === "lg"
      ? "h-11 w-11 rounded-xl"
      : "h-9 w-9 rounded-[10px]";

  const titleClass =
    size === "sm"
      ? "text-sm"
      : size === "lg"
      ? "text-lg"
      : "text-[15px]";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`relative inline-flex shrink-0 items-center justify-center bg-[#1D4ED8] shadow-sm shadow-[#1D4ED8]/20 ${iconBox}`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 64 64" className="h-[78%] w-[78%]" fill="none">
          <path
            d="M11 47L20.5 18H27.5L32 31.5L36.5 18H43.5L53 47H45L39 28.5L34.6 41.5H29.4L25 28.5L19 47H11Z"
            fill="#FFFFFF"
          />
          <path
            d="M13 21.5C21 13.5 34.5 9.5 49 14.5"
            stroke="#93C5FD"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <circle cx="49" cy="14.5" r="3.6" fill="#FBBF24" />
        </svg>
      </span>
      <span className="leading-tight text-left">
        <span className={`block font-display font-extrabold tracking-tight text-[#0F172A] ${titleClass}`}>
          Volly Mahaputra
        </span>
        {showSubtitle && (
          <span className="block text-[11px] font-medium text-[#64748B]">{subtitle}</span>
        )}
      </span>
    </span>
  );
}

interface BrandLogoProps {
  showSubtitle?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
}

export function BrandLogo({
  showSubtitle = true,
  size = 'md',
  onClick,
}: BrandLogoProps) {
  const iconDimension = size === 'lg' ? 36 : size === 'sm' ? 26 : 32;
  const wordmarkClass =
    size === 'lg'
      ? 'text-xl font-bold tracking-tight leading-none'
      : size === 'sm'
      ? 'text-base font-bold tracking-tight leading-none'
      : 'text-lg font-bold tracking-tight leading-none';

  const content = (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={iconDimension}
        height={iconDimension}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="8" fill="#0F172A" />
        <path
          d="M18 7.5L27 12.7V23.3L18 28.5L9 23.3V12.7L18 7.5Z"
          stroke="#FFFFFF"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <circle cx="18" cy="18" r="3.2" fill="#059669" />
        <path
          d="M18 14.8V8.5M20.8 19.6L26.2 22.8M15.2 19.6L9.8 22.8"
          stroke="#059669"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>

      <span className="flex flex-col text-left">
        <span className={wordmarkClass}>
          <span className="text-[#0F172A]">DomestiqHub</span>
          <span className="text-[#059669]">ID</span>
        </span>
        {showSubtitle && (
          <span className="text-[11px] font-medium text-slate-500 leading-tight mt-0.5">
            PT Domestiq Hub Indonesia
          </span>
        )}
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] rounded-lg"
        aria-label="DomestiqHubID — PT Domestiq Hub Indonesia"
      >
        {content}
      </button>
    );
  }

  return content;
}

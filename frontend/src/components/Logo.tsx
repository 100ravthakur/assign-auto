export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="logoGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#818cf8" />
          <stop offset="1" stopColor="#a78bfa" />
        </linearGradient>
        <linearGradient id="docGrad" x1="8" y1="4" x2="28" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#c7d2fe" />
          <stop offset="1" stopColor="#818cf8" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="10" fill="url(#logoGrad)" opacity="0.15" />
      <path d="M12 8h10l6 6v16a2 2 0 01-2 2H12a2 2 0 01-2-2V10a2 2 0 012-2z" fill="url(#docGrad)" opacity="0.9" />
      <path d="M22 8v6h6" fill="none" stroke="#818cf8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="14" y="18" width="10" height="1.5" rx="0.75" fill="#4338ca" opacity="0.4" />
      <rect x="14" y="22" width="7" height="1.5" rx="0.75" fill="#4338ca" opacity="0.3" />
      <circle cx="30" cy="30" r="8" fill="#6366f1" />
      <path d="M27 28.5h6M27 31.5h4" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="30" cy="30" r="7.5" fill="none" stroke="#818cf8" strokeWidth="1" opacity="0.5" />
    </svg>
  );
}

export function LogoFull({ size = 32 }: { size?: number }) {
  return (
    <div className="flex items-center gap-2.5">
      <Logo size={size} />
      <span className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">
        DocChat
      </span>
    </div>
  );
}

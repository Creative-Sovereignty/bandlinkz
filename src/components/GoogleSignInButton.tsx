interface GoogleSignInButtonProps {
  label?: 'Sign in with Google' | 'Continue with Google' | 'Sign up with Google';
  onClick: () => void | Promise<void>;
  disabled?: boolean;
  fullWidth?: boolean;
  variant?: 'light' | 'dark';
}

/**
 * Official Google Identity Services branded Sign-In button.
 * Adheres strictly to Google Sign-In Branding Guidelines:
 * - Official unmodified 4-color Google "G" mark
 * - Standard approved copy ("Sign in with Google" / "Continue with Google" / "Sign up with Google")
 * - Neutral light (#FFFFFF / #1F1F1F / #747775) or dark (#131314 / #E3E3E3 / #8E918F) surface
 * - Roboto Medium 14px typography, >= 44px touch target, clear icon padding
 */
export function GoogleSignInButton({
  label = 'Sign in with Google',
  onClick,
  disabled = false,
  fullWidth = false,
  variant = 'light',
}: GoogleSignInButtonProps) {
  const isDark = variant === 'dark';

  return (
    <button
      type="button"
      onClick={() => void onClick()}
      disabled={disabled}
      style={{
        fontFamily: '"Roboto", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      }}
      className={`${
        fullWidth ? 'w-full' : 'w-auto'
      } min-h-[44px] px-4 py-2.5 rounded-[4px] border text-[14px] leading-[20px] font-medium tracking-[0.25px] inline-flex items-center justify-center gap-3 transition-colors whitespace-nowrap select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4285F4] focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed ${
        isDark
          ? 'bg-[#131314] hover:bg-[#1f1f21] active:bg-[#2a2a2d] text-[#E3E3E3] border-[#8E918F]'
          : 'bg-[#FFFFFF] hover:bg-[#F8F9FA] active:bg-[#F1F3F4] text-[#1F1F1F] border-[#747775]'
      }`}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        />
        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        />
      </svg>
      <span>{disabled ? 'Signing in...' : label}</span>
    </button>
  );
}

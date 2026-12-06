export default function OAuthProviderButtons({
  disabled = false,
  onGoogleClick,
  onMicrosoftClick,
}) {
  return (
    <div className="auth-oauth-row">
      <button
        className="btn auth-oauth-btn"
        type="button"
        disabled={disabled}
        onClick={onGoogleClick}
      >
        <svg
          className="auth-oauth-btn__icon"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            fill="currentColor"
            d="M21.805 10.023H12.2v3.955h5.52c-.238 1.275-.96 2.356-2.045 3.08v2.56h3.308c1.936-1.782 3.053-4.407 3.053-7.522 0-.707-.064-1.39-.231-2.073Z"
          />
          <path
            fill="currentColor"
            fillOpacity="0.82"
            d="M12.2 22c2.764 0 5.083-.916 6.778-2.482l-3.308-2.56c-.917.615-2.09.978-3.47.978-2.668 0-4.927-1.802-5.735-4.224H3.047v2.642C4.732 19.701 8.198 22 12.2 22Z"
          />
          <path
            fill="currentColor"
            fillOpacity="0.62"
            d="M6.465 13.712A5.955 5.955 0 0 1 6.148 12c0-.595.107-1.174.317-1.712V7.646H3.047A9.978 9.978 0 0 0 2 12c0 1.613.387 3.14 1.047 4.354l3.418-2.642Z"
          />
          <path
            fill="currentColor"
            fillOpacity="0.92"
            d="M12.2 6.064c1.503 0 2.853.517 3.914 1.532l2.936-2.936C17.278 3.01 14.96 2 12.2 2 8.198 2 4.732 4.299 3.047 7.646l3.418 2.642C7.273 7.866 9.532 6.064 12.2 6.064Z"
          />
        </svg>
        <span>Google</span>
      </button>

      <button
        className="btn auth-oauth-btn"
        type="button"
        disabled={disabled}
        onClick={onMicrosoftClick}
      >
        <svg
          className="auth-oauth-btn__icon"
          viewBox="0 0 21 21"
          aria-hidden="true"
        >
          <rect x="1" y="1" width="9" height="9" rx="1" fill="currentColor" />
          <rect x="11" y="1" width="9" height="9" rx="1" fill="currentColor" fillOpacity="0.74" />
          <rect x="1" y="11" width="9" height="9" rx="1" fill="currentColor" fillOpacity="0.56" />
          <rect x="11" y="11" width="9" height="9" rx="1" fill="currentColor" fillOpacity="0.88" />
        </svg>
        <span>Microsoft</span>
      </button>
    </div>
  )
}

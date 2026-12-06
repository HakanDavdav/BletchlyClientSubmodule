import { Search as SearchIcon, X } from 'lucide-react'
import './SearchInput.css'

export function SearchClearButton({
  onClick,
  label = 'Clear',
  size = 14,
  className = '',
}) {
  return (
    <button
      type="button"
      className={`app-search__clear${className ? ` ${className}` : ''}`}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      aria-label={label}
    >
      <X size={size} strokeWidth={2} aria-hidden="true" />
    </button>
  )
}

export default function SearchInput({
  value,
  onChange,
  placeholder,
  autoFocus = false,
  onClear,
  clearLabel = 'Clear',
  className = '',
  inputProps = {},
}) {
  return (
    <div className={`app-search${className ? ` ${className}` : ''}`}>
      <SearchIcon size={16} className="app-search__icon" aria-hidden="true" />
      <input
        className="input app-search__input"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoFocus={autoFocus}
        {...inputProps}
      />
      {value && onClear && (
        <SearchClearButton onClick={onClear} label={clearLabel} />
      )}
    </div>
  )
}

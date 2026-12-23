export default function StarIcon({ filled = false, size = 24, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`star-svg${filled ? ' is-filled' : ''} ${className}`.trim()}
      aria-hidden="true"
    >
      <path
        d="M12 2.2l2.92 5.92 6.53.95-4.73 4.61 1.12 6.5L12 17.1l-5.84 3.08 1.12-6.5L2.55 9.07l6.53-.95L12 2.2z"
        fill={filled ? '#ffd84d' : 'rgba(255, 255, 255, 0.08)'}
        stroke={filled ? '#fff1a8' : '#6c7a96'}
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

import type { SVGProps } from 'react'

/**
 * Telefon menüsünün Tekneler ve Deneyimler ikonları (sahibin isteği, 12-25): bize özel, düz çizgili.
 * Çizgi kalınlığı ve uçları menüdeki lucide ikonlarıyla aynı; renk satırdan gelir.
 */
export type LineIconProps = Omit<SVGProps<SVGSVGElement>, 'ref'> & { size?: number | string }

function LineIcon({ size = 24, strokeWidth = 1.7, children, ...rest }: LineIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      {children}
    </svg>
  )
}

/** Yelkenli: kavisli iki yelken ve gövde. */
export function BoatIcon(props: LineIconProps) {
  return (
    <LineIcon {...props}>
      <path d="M12 2.75c4.3 2.7 6.9 6.5 7.5 11.25H12z" />
      <path d="M8.75 6.5C6.9 8.7 5.5 11.2 4.75 14h4z" />
      <path d="M2.5 17.25h19c-.6 2.4-2.3 4-4.7 4H7.2c-2.4 0-4.1-1.6-4.7-4z" />
    </LineIcon>
  )
}

/** Dalış maskesi ve şnorkel. */
export function ExperienceIcon(props: LineIconProps) {
  return (
    <LineIcon {...props}>
      <path d="M5.25 5h8.5A3.25 3.25 0 0 1 17 8.25v3.85a3.65 3.65 0 0 1-3.65 3.65c-1.35 0-2.05-.65-2.55-1.6-.6-1.2-2-1.2-2.6 0-.5.95-1.2 1.6-2.55 1.6A3.65 3.65 0 0 1 2 12.1V8.25A3.25 3.25 0 0 1 5.25 5z" />
      <path d="M21 2.75V16a5 5 0 0 1-5 5h-3.5" />
      <path d="M17 9.5h4" />
    </LineIcon>
  )
}

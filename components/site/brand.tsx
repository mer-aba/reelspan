import Link from 'next/link'
import Image from 'next/image'

type BrandProps = {
  inverted?: boolean
  compact?: boolean
  monochrome?: boolean
  symbolOnly?: boolean
}

export function Brand({
  inverted = false,
  compact = false,
  monochrome = false,
  symbolOnly = false,
}: BrandProps) {
  const classes = [
    'brand-lockup',
    inverted && 'brand-lockup-inverted',
    compact && 'brand-lockup-compact',
    monochrome && 'brand-lockup-monochrome',
    symbolOnly && 'brand-lockup-symbol-only',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Link href="/" className={classes} aria-label="Reel Span Digital home">
      {symbolOnly ? (
        <Image
          src="/logo-symbol.png"
          alt=""
          width={32}
          height={32}
          priority
          className="brand-symbol-img"
        />
      ) : (
        <Image
          src="/logo.png"
          alt="Reel Span Digital"
          width={180}
          height={48}
          priority
          className="brand-logo-img"
        />
      )}
    </Link>
  )
}
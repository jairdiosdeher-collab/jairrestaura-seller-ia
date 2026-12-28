import { useState } from 'react';
import { Package } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  fallbackLabel?: string;
}

export function SafeImage({
  src,
  alt,
  className = '',
  imgClassName = 'h-full w-full object-cover',
  fallbackLabel,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  const isSafeSrc =
    Boolean(src) &&
    (src.startsWith('/') ||
      src.startsWith('https://') ||
      src.startsWith('http://') ||
      src.startsWith('data:image/'));

  if (!isSafeSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-subtle text-muted-ink ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="h-7 w-7 opacity-60" />
        {fallbackLabel && (
          <span className="mt-2 max-w-[80%] truncate text-xs font-medium">{fallbackLabel}</span>
        )}
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-subtle ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={imgClassName}
      />
    </div>
  );
}

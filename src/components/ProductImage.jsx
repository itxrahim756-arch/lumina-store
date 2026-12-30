import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';

export default function ProductImage({
  src,
  alt,
  className = '',
  imageClassName = '',
  loading = 'lazy',
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showImage = Boolean(src) && !failed;

  return (
    <div className={`relative overflow-hidden bg-forest-100 ${className}`}>
      {showImage ? (
        <img
          src={src}
          alt={alt}
          loading={loading}
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover ${imageClassName}`}
        />
      ) : (
        <div
          role="img"
          aria-label={`No image available for ${alt}`}
          className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-forest-100 via-cream-100 to-sun-200 text-forest-600"
        >
          <ImageOff className="h-7 w-7 opacity-70" aria-hidden="true" />
          <span className="font-display text-xs italic opacity-70">Lumina pick</span>
        </div>
      )}
    </div>
  );
}

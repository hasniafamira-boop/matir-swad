import { useEffect, useState } from 'react';
import { Leaf } from 'lucide-react';
import { safeImageUrl } from '../lib/api';
import { resolveMediaSrc } from '../lib/mediaAssets';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ResilientImage({ src, alt, className = '', fallbackLabel }: ResilientImageProps) {
  const [failed, setFailed] = useState(false);
  const cleanSrc = safeImageUrl(resolveMediaSrc(src));

  useEffect(() => {
    setFailed(false);
  }, [cleanSrc]);

  if (!cleanSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F7F2E8] text-[#5C665F] p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Leaf className="w-7 h-7 text-[#254B38]/55 mb-2" strokeWidth={1.5} />
        <span className="text-xs font-medium tracking-wide text-[#254B38]/80 line-clamp-2">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={cleanSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

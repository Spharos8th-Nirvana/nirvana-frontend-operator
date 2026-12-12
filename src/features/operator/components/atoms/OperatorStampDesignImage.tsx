"use client";

import Image from "next/image";
import { useState } from "react";

/** 도안 미리보기. 주소가 없거나 이미지를 못 불러오면 "미리보기 없음" 칸을 보여 줍니다 */
export function OperatorStampDesignImage({
  src,
  alt,
  sizes,
}: Readonly<{ src: string | null; alt: string; sizes: string }>) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = src !== null && failedSrc !== src;

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-zinc-200 bg-zinc-50">
      {showImage ? (
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          sizes={sizes}
          className="object-contain p-2"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <p className="absolute inset-0 flex items-center justify-center px-2 text-center text-xs break-keep text-zinc-500">
          미리보기 없음
        </p>
      )}
    </div>
  );
}

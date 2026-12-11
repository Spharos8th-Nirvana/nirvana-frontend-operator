import "server-only";

import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import {
  imageExtensionByMimeType,
  type ImageMimeType,
} from "@/features/operator/program-image/image-rules";

type MediaS3Config = { bucket: string; client: S3Client };

let cachedConfig: MediaS3Config | undefined;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} 환경변수가 설정되지 않았습니다.`);
  return value;
}

/**
 * S3 설정은 업로드 URL을 처음 만들 때 한 번만 읽습니다. (사용자 사이트와 같은 방식)
 * 지역은 Vercel이 함수 실행 지역으로 채우는 AWS_REGION 대신 MEDIA_S3_REGION을 읽습니다.
 */
function getMediaS3Config(): MediaS3Config {
  if (cachedConfig) return cachedConfig;

  cachedConfig = {
    bucket: requireEnv("MEDIA_S3_BUCKET"),
    client: new S3Client({
      region: requireEnv("MEDIA_S3_REGION"),
      credentials: {
        accessKeyId: requireEnv("AWS_ACCESS_KEY_ID"),
        secretAccessKey: requireEnv("AWS_SECRET_ACCESS_KEY"),
      },
    }),
  };
  return cachedConfig;
}

/**
 * 브라우저가 S3에 직접 올릴 Presigned URL (5분)을 만듭니다.
 * AWS 키는 이 서버 파일 밖으로 나가지 않습니다.
 */
export async function createMediaPresignedUrl(mimeType: ImageMimeType, fileSize: number) {
  const { bucket, client } = getMediaS3Config();
  const storageKey = `media/${crypto.randomUUID()}.${imageExtensionByMimeType[mimeType]}`;

  const uploadUrl = await getSignedUrl(
    client,
    new PutObjectCommand({
      Bucket: bucket,
      Key: storageKey,
      ContentType: mimeType,
      ContentLength: fileSize,
    }),
    { expiresIn: 300, signableHeaders: new Set(["content-type", "content-length"]) },
  );

  return { uploadUrl, storageKey };
}

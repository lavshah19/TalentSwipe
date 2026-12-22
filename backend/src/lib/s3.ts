import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../config/env";

// Credentials come from AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY or an IAM role (SDK default).
const makeClient = (endpoint?: string) =>
  new S3Client({
    region: env.S3_REGION,
    endpoint,
    forcePathStyle: !!endpoint, // floci serves http://host/bucket/key, not bucket.host
  });

export const s3 = makeClient(env.S3_ENDPOINT);
// A presigned URL embeds the host it was signed for, so sign with the one the browser can reach.
const presigner = env.S3_PUBLIC_ENDPOINT ? makeClient(env.S3_PUBLIC_ENDPOINT) : s3;

export async function putObject(key: string, body: Buffer, contentType: string) {
  await s3.send(
    new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: body, ContentType: contentType }),
  );
}

export async function getObjectBytes(key: string): Promise<Uint8Array> {
  const object = await s3.send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
  if (!object.Body) throw new Error(`S3 object ${key} has no body`);
  return object.Body.transformToByteArray();
}

// A short-lived link to download a private object, saved under `fileName`.
export async function presignDownload(key: string, fileName: string, expiresInSeconds: number) {
  const command = new GetObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: key,
    // RFC 6266: an ASCII fallback plus the exact UTF-8 name
    ResponseContentDisposition: `attachment; filename="${fileName.replace(/[^\x20-\x7e]|"/g, "_")}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
  });
  return getSignedUrl(presigner, command, { expiresIn: expiresInSeconds });
}

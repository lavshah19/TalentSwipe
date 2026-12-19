import type { RequestHandler } from "express";
import createHttpError from "http-errors";
import multer from "multer";

// One file from a multipart form, kept in memory (we check, hash and forward it to S3).
// ponytail: memory storage is fine for 5 MB files on one API instance; stream to S3 if
// uploads get bigger or traffic grows.
export function uploadSingleFile(field: string, maxBytes: number): RequestHandler {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1 },
  }).single(field);

  return (req, res, next) => {
    upload(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return next(createHttpError(413, `File is too large (max ${maxBytes / 1024 / 1024} MB)`));
        }
        return next(createHttpError(400, `Upload failed: ${err.message}`));
      }
      if (err) return next(err);
      if (!req.file) return next(createHttpError(400, `Attach a file in the "${field}" field`));
      next();
    });
  };
}

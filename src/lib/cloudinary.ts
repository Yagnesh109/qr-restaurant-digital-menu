import fs from "node:fs";
import path from "node:path";
import {
  v2 as cloudinary,
  type UploadApiOptions,
  type UploadApiResponse,
} from "cloudinary";

const PLACEHOLDER_MARKERS = [
  "your_",
  "your-",
  "<",
  "replace_me",
  "changeme",
];

function isRealConfigValue(val: string | undefined): val is string {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  return !PLACEHOLDER_MARKERS.some((marker) => lower.includes(marker));
}

export function isCloudinaryConfigured(): boolean {
  const url = process.env.CLOUDINARY_URL?.trim();
  if (url && url.startsWith("cloudinary://") && isRealConfigValue(url)) {
    try {
      const parsed = new URL(url);
      if (parsed.hostname && parsed.username && parsed.password) {
        return true;
      }
    } catch {
      // fall through to individual env vars
    }
  }

  return (
    isRealConfigValue(process.env.CLOUDINARY_CLOUD_NAME) &&
    isRealConfigValue(process.env.CLOUDINARY_API_KEY) &&
    isRealConfigValue(process.env.CLOUDINARY_API_SECRET)
  );
}

function configureCloudinary(): void {
  const url = process.env.CLOUDINARY_URL?.trim();
  if (url && url.startsWith("cloudinary://") && isRealConfigValue(url)) {
    const parsed = new URL(url);
    if (parsed.hostname && parsed.username && parsed.password) {
      cloudinary.config({
        cloud_name: parsed.hostname,
        api_key: decodeURIComponent(parsed.username),
        api_secret: decodeURIComponent(parsed.password),
        secure: true,
      });
      return;
    }
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (
    !isRealConfigValue(cloudName) ||
    !isRealConfigValue(apiKey) ||
    !isRealConfigValue(apiSecret)
  ) {
    throw new Error(
      "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET (or CLOUDINARY_URL) in .env."
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
}

export function getCloudinaryBaseFolder(): string {
  const folder = process.env.CLOUDINARY_FOLDER?.trim();
  return folder ? folder.replace(/^\/+|\/+$/g, "") : "qr-digital-menu";
}

export function getLocalUploadRoot(): string {
  const configured = process.env.UPLOAD_DIR?.trim();
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.resolve(process.cwd(), configured);
  }
  return path.join(process.cwd(), "public", "uploads");
}

export async function uploadBufferToCloudinary(params: {
  buffer: Buffer;
  subfolder?: string;
  publicId?: string;
  resourceType?: "image" | "raw" | "auto";
  format?: string;
  overwrite?: boolean;
}): Promise<UploadApiResponse> {
  configureCloudinary();

  const baseFolder = getCloudinaryBaseFolder();
  const sub = params.subfolder?.replace(/^\/+|\/+$/g, "");
  const folder = sub ? `${baseFolder}/${sub}` : baseFolder;

  const options: UploadApiOptions = {
    folder,
    resource_type: params.resourceType ?? "image",
    overwrite: params.overwrite ?? true,
    unique_filename: params.publicId ? false : true,
  };

  if (params.publicId) {
    options.public_id = params.publicId;
  }
  if (params.format) {
    options.format = params.format;
  }

  return new Promise<UploadApiResponse>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      options,
      (error, result) => {
        if (error || !result) {
          reject(
            error || new Error("Cloudinary upload returned an empty response.")
          );
          return;
        }
        resolve(result);
      }
    );
    stream.end(params.buffer);
  });
}

const IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "gif", "svg"]);

export async function uploadLocalFileToCloudinary(
  absoluteFilePath: string,
  options?: {
    uploadRoot?: string;
    overwrite?: boolean;
  }
): Promise<{
  relativeWebPath: string;
  secureUrl: string;
  publicId: string;
  bytes: number;
  resourceType: "image" | "raw";
}> {
  const root = options?.uploadRoot ?? getLocalUploadRoot();
  const relFromRoot = path
    .relative(root, absoluteFilePath)
    .split(path.sep)
    .join("/");

  const parsed = path.parse(relFromRoot);
  const ext = parsed.ext.replace(/^\./, "").toLowerCase();
  const subfolder = parsed.dir && parsed.dir !== "." ? parsed.dir : undefined;
  const isImage = IMAGE_EXTENSIONS.has(ext);
  const resourceType: "image" | "raw" = isImage ? "image" : "raw";

  // Append extension suffix for image public_id so files like foo.png and foo.svg never overwrite each other
  const publicId = isImage
    ? ext
      ? `${parsed.name}-${ext}`
      : parsed.name
    : parsed.base;

  const buffer = fs.readFileSync(absoluteFilePath);
  const res = await uploadBufferToCloudinary({
    buffer,
    subfolder,
    publicId,
    resourceType,
    format: isImage && ext ? ext : undefined,
    overwrite: options?.overwrite ?? true,
  });

  return {
    relativeWebPath: `/uploads/${relFromRoot}`,
    secureUrl: res.secure_url,
    publicId: res.public_id,
    bytes: res.bytes,
    resourceType,
  };
}

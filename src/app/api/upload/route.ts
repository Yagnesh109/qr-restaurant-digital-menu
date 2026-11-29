import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { ok, fail } from "@/lib/api-response";
import { getCurrentUser } from "@/lib/auth";
import {
  getLocalUploadRoot,
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
} from "@/lib/cloudinary";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  detectImageExtensionFromBuffer,
  MAX_IMAGE_BYTES,
} from "@/lib/validation";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return fail("Unauthorized", 401);

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return fail("No image file uploaded.", 400);
    }

    if (file.size > MAX_IMAGE_BYTES) {
      return fail("Image exceeds the 5 MB maximum file size limit.", 400);
    }

    if (file.type && !ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
      return fail("Only JPG, PNG, and WebP images are supported.", 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const ext = detectImageExtensionFromBuffer(buffer);
    if (!ext) {
      return fail(
        "Invalid image file content. Upload a genuine JPG, PNG, or WebP file.",
        400
      );
    }

    const fileId = crypto.randomUUID();

    if (isCloudinaryConfigured()) {
      const uploaded = await uploadBufferToCloudinary({
        buffer,
        subfolder: "images",
        publicId: fileId,
        resourceType: "image",
        format: ext,
      });

      return ok({
        url: uploaded.secure_url,
        publicId: uploaded.public_id,
        size: buffer.length,
        format: ext,
        storage: "cloudinary",
      });
    }

    const uploadDir = path.join(getLocalUploadRoot(), "images");
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const filename = `${fileId}.${ext}`;
    fs.writeFileSync(path.join(uploadDir, filename), buffer);

    return ok({
      url: `/uploads/images/${filename}`,
      size: buffer.length,
      format: ext,
      storage: "local",
    });
  } catch (err) {
    console.error("Image upload error:", err);
    return fail("Failed to upload image.", 500);
  }
}

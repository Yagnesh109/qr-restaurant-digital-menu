import { NextRequest } from "next/server";
import { z } from "zod";
import { ok, fail } from "@/lib/api-response";
import { translateBatch } from "@/lib/translate";

const publicTranslateSchema = z.object({
  targetLang: z.string().trim().min(2).max(5),
  sourceLang: z.string().trim().min(2).max(5).optional(),
  texts: z.array(z.string().max(1000)).max(250),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = publicTranslateSchema.safeParse(body);
    if (!parsed.success) {
      return fail("Invalid translation request.", 400);
    }

    const { targetLang, sourceLang = "auto", texts } = parsed.data;
    const translations = await translateBatch(texts, targetLang, sourceLang);
    return ok({ translations });
  } catch {
    return fail("Translation service unavailable.", 500);
  }
}

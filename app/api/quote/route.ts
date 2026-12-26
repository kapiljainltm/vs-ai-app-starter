import { google } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { z } from "zod";
import {
  MISSING_KEY_MESSAGE,
  describeGeminiError,
  hasGeminiKey,
} from "@/lib/gemini-errors";
import { GEMINI_MODEL } from "@/lib/model";

// The shape we expect back from Gemini. The AI SDK checks the reply against
// it, so the page always gets a quote and an author (never free-form text).
const QuoteSchema = z.object({
  quote: z.string().min(1).describe("The quote itself, without quote marks"),
  author: z
    .string()
    .min(1)
    .describe('Who said or wrote it, or "Unknown" if not sure'),
});

const QuoteRequestSchema = z.object({
  recentQuotes: z.array(z.string().min(1)).max(20).optional().default([]),
});

/**
 * POST /api/quote
 *
 * Asks Gemini for one well-known travel quote: a friendly way to check the
 * connection from the landing page. POST, so it only runs when someone
 * clicks the button (never on prefetch or at build time).
 */
export async function POST(request: Request) {
  if (!hasGeminiKey()) {
    return Response.json({ error: MISSING_KEY_MESSAGE }, { status: 503 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const { recentQuotes } = QuoteRequestSchema.parse(body);
    const requestVariation = crypto.randomUUID();
    const avoidText =
      recentQuotes.length > 0
        ? ` Do not return any of these recent quotes: ${recentQuotes
            .map((quote) => `"${quote}"`)
            .join("; ")}.`
        : "";

    const { output } = await generateText({
      model: google(GEMINI_MODEL),
      output: Output.object({ schema: QuoteSchema }),
      system:
        'You share inspiring quotes about travel, journeys and exploring the world. Pick a real, well-known quote and attribute it correctly. If you are not sure who said it, use "Unknown" as the author. Always choose a different quote than the visitor has recently seen.' +
        avoidText,
      prompt: `Share one travel quote. Request variation: ${requestVariation}`,
      maxOutputTokens: 200,
      temperature: 1.2,
    });
    return Response.json({ ...output, model: GEMINI_MODEL });
  } catch (error) {
    return Response.json(
      { error: describeGeminiError(error) },
      { status: 502 },
    );
  }
}

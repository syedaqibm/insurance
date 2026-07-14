import Anthropic from '@anthropic-ai/sdk';
import { ExtractionError } from '../../src/core/extraction/schema';
import { analyzeBill, type ScanImage } from '../../src/server/analyze';

const MAX_IMAGES = 8;

const callClaude = async (prompt: string, images: ScanImage[]): Promise<string> => {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const message = await client.messages.create({
    model: 'claude-sonnet-5',
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: [
          ...images.map((img) => ({
            type: 'image' as const,
            source: { type: 'base64' as const, media_type: img.mediaType, data: img.base64 },
          })),
          { type: 'text' as const, text: prompt },
        ],
      },
    ],
  });
  const textBlock = message.content.find((b) => b.type === 'text');
  return textBlock && textBlock.type === 'text' ? textBlock.text : '';
};

export async function POST(request: Request): Promise<Response> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json({ error: 'Server missing ANTHROPIC_API_KEY' }, { status: 500 });
  }
  let body: { market?: string; images?: ScanImage[] };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const market = body.market === 'IN' ? 'IN' : 'US';
  const images = (body.images ?? []).slice(0, MAX_IMAGES);
  if (images.length === 0 || images.some((i) => !i.base64 || !i.mediaType)) {
    return Response.json({ error: 'Provide at least one image with base64 and mediaType' }, { status: 400 });
  }
  try {
    const result = await analyzeBill(images, market, callClaude);
    return Response.json(result);
  } catch (error) {
    if (error instanceof ExtractionError) {
      return Response.json(
        { error: 'Could not read this document. Try a sharper, well-lit photo.' },
        { status: 422 },
      );
    }
    console.error('[analyze] failed', error);
    return Response.json({ error: 'Analysis failed. Please try again.' }, { status: 500 });
  }
}

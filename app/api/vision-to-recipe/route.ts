import { NextRequest, NextResponse } from 'next/server';
import { reportError } from '@/lib/error-log';
import Anthropic from '@anthropic-ai/sdk';
import { auth } from '@/lib/firebase-admin';
import { visionLimit, visionDailyLimit, SCANS_PER_DAY, checkRateLimit } from '@/lib/rate-limit';
import { recordAiUsage } from '@/lib/ai-usage';

export const runtime = 'nodejs';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const EXTRACT_TOOL: Anthropic.Tool = {
  name: 'extract_recipe',
  description: 'Extract structured recipe data from an image of a recipe.',
  input_schema: {
    type: 'object' as const,
    properties: {
      name:      { type: 'string', description: 'Recipe name' },
      servings:  { type: 'string', description: 'Serving size, e.g. "4" or "8 cookies"' },
      prepTime:  { type: 'string', description: 'Prep time, e.g. "15 mins"' },
      cookTime:  { type: 'string', description: 'Cook time, e.g. "30 mins"' },
      ingredients: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            amount: { type: 'string', description: 'Quantity, e.g. "2" or "1/2"' },
            unit:   { type: 'string', description: 'Unit of measure, e.g. "cups" or "tbsp"' },
            item:   { type: 'string', description: 'The ingredient name, e.g. "all-purpose flour"' },
          },
          required: ['amount', 'unit', 'item'],
        },
      },
      instructions: {
        type: 'array',
        items: { type: 'string' },
        description: 'Steps in order, one string per step, with the step number removed.',
      },
    },
    required: ['name', 'ingredients', 'instructions'],
  },
};

// Each scan costs money, so without a working limit they stop.
const SCANS_DOWN = 'We can’t read pictures right now. Try again later, or type this one in.';

export async function POST(request: NextRequest) {
  const token = request.headers.get('Authorization')?.split('Bearer ')[1];
  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  let userId: string;
  try {
    const decoded = await auth.verifyIdToken(token);
    userId = decoded.uid;
  } catch {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rateLimitRes = await checkRateLimit(visionLimit, userId, undefined, SCANS_DOWN);
  if (rateLimitRes) return rateLimitRes;
  const dailyLimitRes = await checkRateLimit(visionDailyLimit, userId,
    `You've used ${SCANS_PER_DAY} pictures today, which is the daily limit. Try again tomorrow, or type this one in.`, SCANS_DOWN);
  if (dailyLimitRes) return dailyLimitRes;

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No image file received' }, { status: 400 });
    }

    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: 'Image must be under 10 MB' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const base64Image = Buffer.from(bytes).toString('base64');

    // Claude vision only supports these four media types
    const supportedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const;
    type SupportedMediaType = typeof supportedTypes[number];
    const mediaType: SupportedMediaType = supportedTypes.includes(file.type as SupportedMediaType)
      ? (file.type as SupportedMediaType)
      : 'image/jpeg';

    const response = await client.messages.create({
      model: 'claude-haiku-5-5',
      max_tokens: 4096,
      tools: [EXTRACT_TOOL],
      tool_choice: { type: 'tool', name: 'extract_recipe' },
      messages: [{
        role: 'user',
        content: [
          {
            type: 'image',
            source: { type: 'base64', media_type: mediaType, data: base64Image },
          },
          {
            type: 'text',
            text: 'Extract the recipe from this image using the extract_recipe tool. If a field is not visible in the image, use an empty string or empty array.',
          },
        ],
      }],
    });

    await recordAiUsage('scan', response.model, response.usage, userId);

    const toolUse = response.content.find((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');

    if (!toolUse) {
      return NextResponse.json(
        { error: 'Could not extract recipe from image. Make sure the image contains readable recipe text.' },
        { status: 422 }
      );
    }

    return NextResponse.json({ recipe: toolUse.input });
  } catch (error) {
    await reportError('api/vision-to-recipe', error);
    // Don't show the provider's raw error (keys, request ids) to the user.
    return NextResponse.json({ error: 'We couldn\'t read that photo right now. Try again in a minute.' }, { status: 500 });
  }
}

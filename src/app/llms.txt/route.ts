import { buildLlmsTxt, llmsResponse } from '@/service/llms';

export const dynamic = 'force-static';

export async function GET() {
  return llmsResponse(await buildLlmsTxt({ detailed: false }));
}

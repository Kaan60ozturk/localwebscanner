import type { AiIdentifyRequest, AiIdentifyResult, Settings } from '../../../shared/types.js'

/**
 * Optional AI enrichment (Bring Your Own Key). Two providers are supported via
 * plain HTTP so the app ships with zero SDK dependencies and works offline when
 * no key is set. The key is read from local settings and sent only to the
 * provider the user chose — never anywhere else.
 *
 * What the AI is allowed to do is deliberately narrow and fixed: given a
 * device's MAC/vendor/hostname/IP, guess what kind of device it likely is and
 * add a short security note. It never sees anything beyond these four fields.
 */

const DEFAULT_MODELS: Record<Settings['aiProvider'], string> = {
  none: '',
  anthropic: 'claude-opus-4-8',
  openai: 'gpt-4o-mini',
}

export function resolveModel(settings: Settings): string {
  return settings.aiModel?.trim() || DEFAULT_MODELS[settings.aiProvider]
}

function buildPrompt(req: AiIdentifyRequest, lang: 'tr' | 'en'): string {
  const facts = [
    `MAC: ${req.mac ?? 'unknown'}`,
    `Vendor (from MAC): ${req.vendor ?? 'unknown'}`,
    `Hostname: ${req.hostname ?? 'unknown'}`,
    `IP: ${req.ip}`,
  ].join('\n')

  const langInstruction =
    lang === 'tr'
      ? 'Yanıtı Türkçe yaz. Kısa ve sade ol; teknik olmayan bir kullanıcı anlasın.'
      : 'Answer in English. Be short and plain; a non-technical user should understand.'

  return `You are a home network assistant. Based only on the facts below, guess what this device on the local Wi-Fi most likely is (e.g. "an Apple iPhone", "a Xiaomi robot vacuum", "a smart plug"). If you cannot tell, say so honestly.

${facts}

${langInstruction}

Respond with a single JSON object and nothing else, using exactly these keys:
{"guess": "<one short phrase naming the likely device>", "reasoning": "<one sentence why>", "securityNote": "<a short caution if this looks unexpected or a privacy-random MAC, otherwise null>"}`
}

function extractJson(text: string): AiIdentifyResult {
  // Tolerate markdown fences / stray prose around the JSON object.
  const match = text.match(/\{[\s\S]*\}/)
  if (!match) throw new Error('AI response did not contain JSON')
  const parsed = JSON.parse(match[0]) as Partial<AiIdentifyResult>
  return {
    guess: String(parsed.guess ?? 'Unknown device'),
    reasoning: String(parsed.reasoning ?? ''),
    securityNote:
      parsed.securityNote && String(parsed.securityNote).trim().length > 0
        ? String(parsed.securityNote)
        : null,
  }
}

async function callAnthropic(
  prompt: string,
  settings: Settings,
  signal: AbortSignal,
): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': settings.aiApiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: resolveModel(settings),
      max_tokens: 512,
      messages: [{ role: 'user', content: prompt }],
    }),
    signal,
  })
  if (!res.ok) throw new Error(`Anthropic API error ${res.status}: ${await res.text()}`)
  const data = (await res.json()) as { content?: Array<{ type: string; text?: string }> }
  const text = data.content?.find((b) => b.type === 'text')?.text
  if (!text) throw new Error('Anthropic API returned no text')
  return text
}

async function callOpenAI(
  prompt: string,
  settings: Settings,
  signal: AbortSignal,
): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${settings.aiApiKey}`,
    },
    body: JSON.stringify({
      model: resolveModel(settings),
      max_tokens: 512,
      messages: [{ role: 'user', content: prompt }],
    }),
    signal,
  })
  if (!res.ok) throw new Error(`OpenAI API error ${res.status}: ${await res.text()}`)
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> }
  const text = data.choices?.[0]?.message?.content
  if (!text) throw new Error('OpenAI API returned no text')
  return text
}

async function complete(prompt: string, settings: Settings, timeoutMs = 20000): Promise<string> {
  if (settings.aiProvider === 'none' || !settings.aiApiKey) {
    throw new Error('AI is not configured. Add an API key in Settings.')
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    if (settings.aiProvider === 'anthropic') return await callAnthropic(prompt, settings, controller.signal)
    return await callOpenAI(prompt, settings, controller.signal)
  } finally {
    clearTimeout(timer)
  }
}

export async function identifyDevice(
  req: AiIdentifyRequest,
  settings: Settings,
  lang: 'tr' | 'en',
): Promise<AiIdentifyResult> {
  const text = await complete(buildPrompt(req, lang), settings)
  return extractJson(text)
}

/** Lightweight round-trip used by the Settings "Test connection" button. */
export async function testConnection(settings: Settings): Promise<{ ok: boolean; message: string }> {
  try {
    const text = await complete('Reply with the single word: OK', settings, 15000)
    return { ok: true, message: text.trim().slice(0, 80) || 'OK' }
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) }
  }
}

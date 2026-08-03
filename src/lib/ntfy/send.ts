export type SendNtfyMessageInput = {
  serverUrl: string
  topic: string
  accessToken?: string | null
  title: string
  body: string
  tags?: string[]
}

export type SendNtfyMessageResult = {
  ok: boolean
  status?: number
  error?: string
}

export async function sendNtfyMessage(
  input: SendNtfyMessageInput,
): Promise<SendNtfyMessageResult> {
  const topic = input.topic.trim()
  if (!topic) {
    return { ok: false, error: 'Topic is required' }
  }

  const serverUrl = input.serverUrl.replace(/\/+$/, '').trim()
  if (!serverUrl) {
    return { ok: false, error: 'Invalid server URL' }
  }

  const url = `${serverUrl}/${encodeURIComponent(topic)}`

  const headers: Record<string, string> = {
    'Content-Type': 'text/plain',
    Title: input.title,
  }

  if (input.tags?.length) {
    headers.Tags = input.tags.join(',')
  }

  const token = input.accessToken?.trim()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: input.body,
    })

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: `HTTP ${response.status}`,
      }
    }

    return { ok: true, status: response.status }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Request failed',
    }
  }
}

import type {
  Device,
  Settings,
  TrustLevel,
  AiIdentifyResult,
  DevicePresence,
} from '../../shared/types'

export type PublicSettings = Omit<Settings, 'aiApiKey'> & { aiKeySet: boolean }

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let msg = `HTTP ${res.status}`
    try {
      const body = await res.json()
      if (body?.error) msg = body.error
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  return res.json() as Promise<T>
}

export async function fetchDevices(): Promise<Device[]> {
  return (await json<{ devices: Device[] }>(await fetch('/api/devices'))).devices
}

export async function fetchNetwork(): Promise<{ subnet: string; address: string; gatewayGuess: string }> {
  return json(await fetch('/api/network'))
}

export async function startScan(): Promise<void> {
  await json(await fetch('/api/scan', { method: 'POST' }))
}

export async function patchDevice(
  id: string,
  patch: { label?: string | null; trust?: TrustLevel },
): Promise<Device> {
  const res = await fetch(`/api/devices/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(patch),
  })
  return (await json<{ device: Device }>(res)).device
}

export async function forgetDevice(id: string): Promise<void> {
  await json(await fetch(`/api/devices/${encodeURIComponent(id)}`, { method: 'DELETE' }))
}

export async function getSettings(): Promise<PublicSettings> {
  return (await json<{ settings: PublicSettings }>(await fetch('/api/settings'))).settings
}

export async function saveSettings(patch: Partial<Settings>): Promise<PublicSettings> {
  const res = await fetch('/api/settings', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(patch),
  })
  return (await json<{ settings: PublicSettings }>(res)).settings
}

export async function testAi(): Promise<{ ok: boolean; message: string }> {
  const res = await fetch('/api/ai/test', { method: 'POST' })
  return res.json()
}

export async function identifyDevice(id: string): Promise<AiIdentifyResult> {
  const res = await fetch(`/api/ai/identify/${encodeURIComponent(id)}`, { method: 'POST' })
  return (await json<{ result: AiIdentifyResult }>(res)).result
}

export async function fetchAbout(): Promise<{ version: string; ouiEntries: number }> {
  return json(await fetch('/api/about'))
}

export async function fetchPresence(id: string): Promise<DevicePresence | null> {
  return (
    await json<{ presence: DevicePresence | null }>(
      await fetch(`/api/devices/${encodeURIComponent(id)}/presence`),
    )
  ).presence
}

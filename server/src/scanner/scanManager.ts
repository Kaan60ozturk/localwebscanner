import { EventEmitter } from 'node:events'
import dns from 'node:dns'
import type { Device, DeviceService, ScanEvent } from '../../../shared/types.js'
import { detectLocalNetwork } from './network.js'
import { pingSweep } from './ping.js'
import { readArpTable } from './arp.js'
import { lookupVendor } from './oui.js'
import { discoverServices } from './discovery.js'
import { upsertDevice, markOffline, commit, getDevices } from '../store/store.js'
import { recordPresenceSample } from '../store/presence.js'

/** Reverse-DNS a host with a hard timeout; most LAN devices won't resolve. */
function resolveHostname(ip: string, timeoutMs = 500): Promise<string | null> {
  return new Promise((resolve) => {
    let settled = false
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true
        resolve(null)
      }
    }, timeoutMs)
    dns.reverse(ip, (err, names) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(err || !names?.length ? null : (names[0] ?? null))
    })
  })
}

/**
 * Singleton that runs a network scan and streams progress. A scan is a
 * three-step pipeline: ping-sweep to warm the ARP cache, read the ARP table
 * (the real device list), then enrich each entry with vendor + hostname and
 * fold it into persistent device memory.
 */
class ScanManager extends EventEmitter {
  private running = false
  /** Buffered events for the current/last scan, replayed to late subscribers. */
  private buffer: ScanEvent[] = []

  isRunning(): boolean {
    return this.running
  }

  getBuffer(): ScanEvent[] {
    return this.buffer
  }

  private push(event: ScanEvent): void {
    this.buffer.push(event)
    this.emit('event', event)
  }

  async start(now: number = Date.now(), trigger: 'manual' | 'heartbeat' = 'manual'): Promise<void> {
    if (this.running) return
    this.running = true
    this.buffer = []

    try {
      const net = detectLocalNetwork()
      // total matches the ping-sweep host count so the progress denominator is
      // stable (this machine is added separately as the radar centre).
      this.push({ type: 'start', total: net.hosts.length, subnet: net.cidr, ts: now, trigger })

      // Listen for device self-advertisements concurrently with the ping sweep
      // so it adds no wall-clock time. Fails soft to an empty map.
      const discoveryPromise = discoverServices(net.address).catch(
        () => new Map<string, DeviceService[]>(),
      )

      const alive = await pingSweep(net.hosts, {
        onProgress: (scanned, total) => this.push({ type: 'progress', scanned, total }),
      })
      const aliveLatency = new Map(alive.map((r) => [r.ip, r.latencyMs]))

      const arp = await readArpTable()
      const macByIp = new Map(arp.map((e) => [e.ip, e.mac]))
      const servicesByIp = await discoveryPromise

      // Union of every IP we have evidence for, restricted to the scanned subnet.
      const subnetHosts = new Set(net.hosts)
      const candidateIps = new Set<string>()
      for (const e of arp) if (subnetHosts.has(e.ip)) candidateIps.add(e.ip)
      for (const r of alive) candidateIps.add(r.ip)
      // ICMP-silent devices (TVs, speakers, printers) that still advertise services.
      for (const ip of servicesByIp.keys()) if (subnetHosts.has(ip)) candidateIps.add(ip)

      const onlineIds = new Set<string>()
      const emitted: Device[] = []

      // This machine, always present.
      emitted.push(
        await this.record(
          {
            ip: net.address,
            mac: net.mac,
            latencyMs: 0,
            isSelf: true,
            isGateway: false,
            services: servicesByIp.get(net.address) ?? null,
          },
          onlineIds,
          now,
        ),
      )

      for (const ip of candidateIps) {
        if (ip === net.address) continue
        emitted.push(
          await this.record(
            {
              ip,
              mac: macByIp.get(ip) ?? null,
              latencyMs: aliveLatency.get(ip) ?? null,
              isSelf: false,
              isGateway: ip === net.gatewayGuess,
              services: servicesByIp.get(ip) ?? null,
            },
            onlineIds,
            now,
          ),
        )
      }

      markOffline(onlineIds, now)
      commit()
      // Fold this scan into the activity history (bounded, one write).
      recordPresenceSample(getDevices(), now)

      this.push({
        type: 'done',
        devices: emitted,
        durationMs: Date.now() - now,
        ts: Date.now(),
      })
    } catch (err) {
      this.push({ type: 'error', message: err instanceof Error ? err.message : String(err) })
    } finally {
      this.running = false
    }
  }

  private async record(
    obs: {
      ip: string
      mac: string | null
      latencyMs: number | null
      isSelf: boolean
      isGateway: boolean
      services: DeviceService[] | null
    },
    onlineIds: Set<string>,
    now: number,
  ): Promise<Device> {
    const id = obs.mac ?? `ip:${obs.ip}`
    const hostname = await resolveHostname(obs.ip)
    const { device, isNew } = upsertDevice(
      {
        id,
        mac: obs.mac,
        ip: obs.ip,
        vendor: lookupVendor(obs.mac),
        hostname,
        isSelf: obs.isSelf,
        isGateway: obs.isGateway,
        latencyMs: obs.latencyMs,
        services: obs.services,
      },
      now,
    )
    // Use the merged record's id — an ip-keyed observation may have migrated to
    // its MAC id, and markOffline() must not then treat it as departed.
    onlineIds.add(device.id)
    this.push({ type: 'device', device, isNew })
    return device
  }
}

export const scanManager = new ScanManager()

import type { HostSample } from './overview-model';

const percent = (value: number | null | undefined) =>
  value != null && value >= 0 && value <= 100 ? value : null;

export function networkReading(sample?: HostSample) {
  const interfaces = sample?.networkInterfaceCount;
  const count =
    interfaces != null && Number.isInteger(interfaces) && interfaces >= 0 && interfaces <= 4096
      ? interfaces
      : null;
  const rate = (raw?: string | null) => {
    if (!count || raw == null || !/^\d+$/.test(raw)) return null;
    const value = Number(raw);
    return Number.isSafeInteger(value) ? value : null;
  };
  const receive = rate(sample?.networkReceiveBytesPerSecond);
  const send = rate(sample?.networkSendBytesPerSecond);
  return { count, receive, send };
}

export function gpuReading(sample?: HostSample) {
  return sample?.gpuIssue ? null : percent(sample?.gpuPercent);
}

export function thermalReading(sample?: HostSample) {
  return sample?.thermalSupported === false ? null : (sample?.thermalState ?? null);
}

export function energyReading(sample?: HostSample) {
  const battery = sample?.batteryPresent ?? null;
  return {
    gap: !sample,
    battery,
    charge: battery ? percent(sample?.batteryPercent) : null,
    charging: battery ? (sample?.batteryCharging ?? null) : null,
    ac: sample?.onAcPower ?? null,
    saver: sample?.powerSaver ?? null,
    thermal: thermalReading(sample),
  };
}
export type EnergyPoint = ReturnType<typeof energyReading> & { at: number };

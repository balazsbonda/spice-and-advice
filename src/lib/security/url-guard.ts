import dns from "node:dns/promises";
import net from "node:net";

const BLOCKED_IPV4_RANGES = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const;

const BLOCKED_IPV6_PREFIXES = [
  "::1/128",
  "fc00::/7",
  "fe80::/10",
  "ff00::/8",
  "2001:db8::/32",
] as const;

function parseIPv4(ip: string): number | null {
  const parts = ip.split(".").map((p) => Number.parseInt(p, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return null;
  }
  return (((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0);
}

function isIPv4InCidr(ip: string, range: string, bits: number): boolean {
  const ipNum = parseIPv4(ip);
  const rangeNum = parseIPv4(range);
  if (ipNum == null || rangeNum == null) return false;
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (ipNum & mask) === (rangeNum & mask);
}

function expandIPv6(ip: string): number[] | null {
  if (!ip.includes(":")) return null;

  const [leftRaw, rightRaw] = ip.split("::");
  const left = leftRaw ? leftRaw.split(":").filter(Boolean) : [];
  const right = rightRaw ? rightRaw.split(":").filter(Boolean) : [];
  const missingCount = 8 - (left.length + right.length);
  if (missingCount < 0) return null;

  const full = [
    ...left,
    ...Array.from({ length: missingCount }, () => "0"),
    ...right,
  ];
  if (full.length !== 8) return null;

  const nums = full.map((part) => Number.parseInt(part, 16));
  if (nums.some((n) => Number.isNaN(n) || n < 0 || n > 0xffff)) return null;
  return nums;
}

function isIPv6InCidr(ip: string, cidr: string): boolean {
  const [range, bitsRaw] = cidr.split("/");
  const bits = Number.parseInt(bitsRaw, 10);
  const ipParts = expandIPv6(ip);
  const rangeParts = expandIPv6(range);
  if (!ipParts || !rangeParts || Number.isNaN(bits) || bits < 0 || bits > 128) {
    return false;
  }

  const fullBlocks = Math.floor(bits / 16);
  const remainder = bits % 16;
  for (let i = 0; i < fullBlocks; i += 1) {
    if (ipParts[i] !== rangeParts[i]) return false;
  }
  if (remainder === 0) return true;

  const mask = 0xffff << (16 - remainder);
  return (ipParts[fullBlocks] & mask) === (rangeParts[fullBlocks] & mask);
}

export function isPrivateOrReservedIp(host: string): boolean {
  const version = net.isIP(host);
  if (version === 4) {
    return BLOCKED_IPV4_RANGES.some(([range, bits]) =>
      isIPv4InCidr(host, range, bits)
    );
  }
  if (version === 6) {
    return BLOCKED_IPV6_PREFIXES.some((cidr) => isIPv6InCidr(host, cidr));
  }
  return true;
}

function normalizeHost(host: string): string {
  return host.replace(/^\[|\]$/g, "").toLowerCase();
}

export async function isSafePublicHttpUrl(
  href: string,
  opts: { requireHttps?: boolean } = {}
): Promise<boolean> {
  let parsed: URL;
  try {
    parsed = new URL(href);
  } catch {
    return false;
  }

  const protocol = parsed.protocol.toLowerCase();
  if (opts.requireHttps && protocol !== "https:") return false;
  if (protocol !== "http:" && protocol !== "https:") return false;

  const host = normalizeHost(parsed.hostname);
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local")
  ) {
    return false;
  }

  if (net.isIP(host)) {
    return !isPrivateOrReservedIp(host);
  }

  try {
    const answers = await dns.lookup(host, { all: true });
    if (!answers.length) return false;
    return answers.every((entry) => !isPrivateOrReservedIp(entry.address));
  } catch {
    return false;
  }
}

// Server only: opening links that people give us, without being sent somewhere private.
import { lookup as dnsLookup, type LookupAddress } from 'dns';
import { lookup } from 'dns/promises';
import { BlockList, isIP, type LookupFunction } from 'net';
import { Agent, fetch as undiciFetch } from 'undici';

export const PRIVATE_ADDRESS = 'This URL cannot be accessed.';

// Addresses the server must never be sent to: loopback, private networks, link-local
// (cloud metadata), carrier-grade NAT, multicast and reserved ranges, IPv4 and IPv6.
const BLOCKED = new BlockList();
for (const [net, bits] of [
  ['192.0.2.0', 24], ['198.51.100.0', 24], ['203.0.113.0', 24], ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) BLOCKED.addSubnet(net, bits, 'ipv4');
for (const [net, bits] of [
  ['fc00::', 7], ['fe80::', 10], ['fec0::', 10], ['ff00::', 8], ['100::', 64], ['2001:db8::', 32],
  // Forms that carry an IPv4 address inside them, so they could smuggle in a private one.
  ['::', 96], ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['2001::', 32], ['2002::', 16],
] as const) BLOCKED.addSubnet(net, bits, 'ipv6');

function isPrivateIP(raw: string): boolean {
  const ip = raw.replace(/^\[|\]$/g, '');
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped) return BLOCKED.check(mapped[1], 'ipv4');
  const v = isIP(ip);
  if (v === 4) return BLOCKED.check(ip, 'ipv4');
  if (v === 6) return BLOCKED.check(ip, 'ipv6');
  return true;
}

/**
 * The lookup the connection itself uses. Checking a name first and connecting afterwards looks it
 * up twice, and its owner can answer with a public address the first time and a private one the
 * second. Here the address that gets checked is the address that gets opened.
 */
const checkedLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, found) => {
    const addresses = found as LookupAddress[];
    if (err) return callback(err, '', 0);
    if (!addresses.length || addresses.some(a => isPrivateIP(a.address))) {
      return callback(new Error(PRIVATE_ADDRESS), '', 0);
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

const agent = new Agent({ connect: { lookup: checkedLookup } });

/**
 * fetch() that checks every hop. Redirects are followed by hand so a public page can't
 * bounce the server to a private address. Returns the response and the final URL.
 */
export async function safeFetch(rawUrl: string, init: RequestInit, maxRedirects = 5): Promise<{ response: Response; url: string }> {
  let url = await validateRecipeUrl(rawUrl);
  for (let hop = 0; ; hop++) {
    const response = await checkedFetch(url, init);
    const location = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && location) {
      if (hop >= maxRedirects) throw new Error('Too many redirects.');
      url = await validateRecipeUrl(new URL(location, url).href);
      continue;
    }
    return { response, url };
  }
}

// undici's own fetch, because Node's built-in one may not accept an Agent from another version.
async function checkedFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    const options = { ...init, redirect: 'manual', dispatcher: agent } as unknown as Parameters<typeof undiciFetch>[1];
    return await undiciFetch(url, options) as unknown as Response;
  } catch (err) {
    // fetch reports every connection problem as "fetch failed", with the real one inside.
    const cause = err instanceof Error ? err.cause : undefined;
    throw cause instanceof Error && cause.message === PRIVATE_ADDRESS ? cause : err;
  }
}

/** Refuses anything that isn't a public web address, with a message people can act on. */
export async function validateRecipeUrl(rawUrl: string): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS URLs are supported.');
  }

  // Written-out addresses never go through a lookup, so this is their only check.
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
  if (isIP(hostname)) {
    if (isPrivateIP(hostname)) throw new Error(PRIVATE_ADDRESS);
  } else {
    try {
      const addresses = await lookup(hostname, { all: true });
      for (const addr of addresses) {
        if (isPrivateIP(addr.address)) throw new Error(PRIVATE_ADDRESS);
      }
    } catch (err) {
      if (err instanceof Error && err.message === PRIVATE_ADDRESS) throw err;
      throw new Error(
        `Could not connect to ${hostname}. The site may be blocking automated access. ` +
        'Try uploading a photo of the recipe instead (Scan a Recipe), or paste the text manually (Bulk Entry).'
      );
    }
  }

  return parsed.href;
}

const net = require('net');
const { config } = require('../config/env');

// Converts the hex form of an IPv4-mapped IPv6 address (::ffff:7f00:1) back to dotted IPv4.
function unmapIpv4(addr) {
  const match = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(addr);
  if (!match) return addr;
  const hi = parseInt(match[1], 16);
  const lo = parseInt(match[2], 16);
  return [hi >> 8, hi & 255, lo >> 8, lo & 255].join('.');
}

function isPrivateIp(ip) {
  if (!ip) return false;
  let addr = ip.toLowerCase();
  if (addr.startsWith('[') && addr.endsWith(']')) addr = addr.slice(1, -1);
  if (addr.startsWith('::ffff:')) {
    addr = unmapIpv4(addr);
    if (addr.startsWith('::ffff:')) addr = addr.slice(7);
  }

  if (net.isIPv4(addr)) {
    const [a, b] = addr.split('.').map(Number);
    return (
      a === 0 || // "this" network
      a === 10 || // private
      a === 127 || // loopback
      (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
      (a === 169 && b === 254) || // link-local + cloud metadata (169.254.169.254)
      (a === 172 && b >= 16 && b <= 31) || // private
      (a === 192 && b === 168) // private
    );
  }

  if (net.isIPv6(addr)) {
    return (
      addr === '::' ||
      addr === '::1' ||
      addr.startsWith('fc') ||
      addr.startsWith('fd') || // unique local
      /^fe[89ab][0-9a-f]:/.test(addr) // link-local (fe80::/10 = fe80 to febf)
    );
  }

  return false;
}

// Registration-time guard. The DNS-level check (resolved IP) happens at check time in Phase 2.
function validateRegistrationUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return ['Invalid URL'];
  }

  const errors = [];
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    errors.push('Only http and https URLs are allowed');
  }
  if (parsed.username || parsed.password) {
    errors.push('URL must not contain credentials');
  }
  if (!config.ALLOW_PRIVATE_TARGETS) {
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host.endsWith('.localhost') || isPrivateIp(host)) {
      errors.push('Localhost and private network addresses are not allowed');
    }
  }
  return errors;
}

module.exports = { validateRegistrationUrl, isPrivateIp };

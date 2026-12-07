export const contactNetworks = [
  { id: 'linkedin', name: 'LinkedIn', domains: ['linkedin.com'], compact: true },
  { id: 'instagram', name: 'Instagram', domains: ['instagram.com'], compact: true },
  { id: 'facebook', name: 'Facebook', domains: ['facebook.com'] },
  { id: 'tiktok', name: 'TikTok', domains: ['tiktok.com'] },
  { id: 'youtube', name: 'YouTube', domains: ['youtube.com', 'youtu.be'] },
  { id: 'whatsapp', name: 'WhatsApp', compact: true },
];

export function contactEmail(value) {
  const email = typeof value === 'string' ? value.trim() : '';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !/\.invalid$/i.test(email) ? email : '';
}

export function whatsappNumber(value) {
  const number = typeof value === 'string' ? value.trim().replace(/[\s()-]/g, '') : '';
  return /^\+[1-9]\d{6,14}$/.test(number) ? number : '';
}

export function profileUrl(channel, value) {
  try {
    const url = new URL(value);
    const supported = channel.domains?.some(domain => url.hostname === domain || url.hostname.endsWith('.' + domain));
    return supported && url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

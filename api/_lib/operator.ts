/** Who is behind Yubrio. As long as something is missing, there are no legal pages and no links to them. */
export function operator() {
  return { address: (process.env.EXPO_PUBLIC_IMPRINT ?? '').split(';').map((line) => line.trim()).filter(Boolean), email: (process.env.EXPO_PUBLIC_CONTACT_EMAIL ?? '').trim() };
}

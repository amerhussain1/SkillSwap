import { Linking } from 'react-native';
import { buildWhatsAppUrl } from '@skillswap/shared';

/**
 * Opens an authorized WhatsApp chat. Call ONLY after the contact RPC
 * (get_connection_contact) has returned the number for an accepted
 * connection. Returns false when WhatsApp cannot be opened so the caller
 * can offer the copy-number fallback.
 */
export async function openWhatsApp(
  phone: string,
  message?: string,
): Promise<boolean> {
  const url = buildWhatsAppUrl(phone, message);
  const supported = await Linking.canOpenURL(url);
  if (!supported) return false;
  await Linking.openURL(url);
  return true;
}

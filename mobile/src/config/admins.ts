/*
 * Who can open the Dashboard. Each lead picks their profile on the
 * "Who's logging in?" screen, then types their PIN.
 *
 * PINs are stored as SHA-256 hashes so they can't be read straight from the
 * code. To add a lead or change a PIN, run this in mobile/ and paste the hash:
 *
 *   npm run pin-hash -- <id> <pin>        e.g.  npm run pin-hash -- nathan 12345
 *
 * The id is part of the hash, so a profile's id and hash must change together.
 */

/** Every PIN has this many digits (the PIN pad checks it as soon as it's full). */
export const PIN_DIGITS = 5;

export type AdminProfile = { id: string; name: string; pinHash: string };

export const ADMINS: AdminProfile[] = [
  { id: 'nathan', name: 'Nathan Tran', pinHash: 'c93e981ec4049b0c37dca4dd461476f2fe5513065795e99536bb9ebdbae184ea' },
  { id: 'zoraiz', name: 'Zoraiz Saleh', pinHash: '61eb2fc6077afd5398162ae2ad57eb3033c5cfae2fe68b6090567ab841ff0d20' },
];

/** The text that gets hashed. scripts/pin-hash.mjs builds the same string. */
export const pinMessage = (id: string, pin: string) => `elscoutp-pin:${id}:${pin}`;

/** "Nathan Tran" → "NT". */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

// Prints the hash of a Dashboard PIN, to paste into src/config/admins.ts.
//
//   npm run pin-hash -- <profile id> <pin>
//   npm run pin-hash -- nathan 12345
import { createHash } from 'node:crypto';

const PIN_DIGITS = 5; // keep in step with PIN_DIGITS in src/config/admins.ts

const [id, pin] = process.argv.slice(2);
if (!id || !/^\d+$/.test(pin ?? '')) {
  console.error('Usage: npm run pin-hash -- <profile id> <pin>    e.g. npm run pin-hash -- nathan 12345');
  process.exit(1);
}
if (pin.length !== PIN_DIGITS) {
  console.error(`Warning: the app expects ${PIN_DIGITS}-digit PINs (PIN_DIGITS in src/config/admins.ts).`);
}

// Must match pinMessage() in src/config/admins.ts.
console.log(createHash('sha256').update(`elscoutp-pin:${id}:${pin}`).digest('hex'));

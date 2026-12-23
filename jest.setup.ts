import '@testing-library/jest-dom/extend-expect';

import { webcrypto } from 'crypto';
import { TextDecoder, TextEncoder } from 'util';

// jsdom does not provide TextEncoder/TextDecoder; the tools rely on them.
Object.assign(globalThis, { TextEncoder, TextDecoder });

// jsdom's crypto lacks subtle (used for UUID v5); use Node's Web Crypto.
if (!globalThis.crypto?.subtle) {
  Object.defineProperty(globalThis, 'crypto', {
    value: webcrypto,
    configurable: true,
  });
}

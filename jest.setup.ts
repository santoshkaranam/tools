import '@testing-library/jest-dom/extend-expect';

import { TextDecoder, TextEncoder } from 'util';

// jsdom does not provide TextEncoder/TextDecoder; the tools rely on them.
Object.assign(globalThis, { TextEncoder, TextDecoder });

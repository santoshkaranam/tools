import Link from 'next/link';

import { LegalPage } from '@/components/LegalPage';
import { AppConfig } from '@/utils/AppConfig';

const Terms = () => (
  <LegalPage
    title="Terms of Use"
    description="Terms of use for Decode Tools: free developer utilities provided as-is under the MIT License."
    path="/terms"
  >
    <h2>1. Acceptance</h2>
    <p>
      By using Decode Tools (the &quot;Site&quot;) you agree to these terms and
      to our <Link href="/privacy">Privacy Policy</Link>. If you do not agree,
      please do not use the Site.
    </p>

    <h2>2. The service</h2>
    <p>
      The Site provides free utilities for encoding, decoding, formatting and
      converting data. All processing happens locally in your browser. The Site
      may change, add or remove tools at any time without notice.
    </p>

    <h2>3. Acceptable use</h2>
    <ul>
      <li>Use the Site only for lawful purposes.</li>
      <li>
        Do not attempt to disrupt, overload or attack the Site or its hosting.
      </li>
      <li>
        You are responsible for the data you process. Treat production secrets
        and tokens with care, even though they never leave your device.
      </li>
    </ul>

    <h2>4. No warranty</h2>
    <p>
      The Site and its tools are provided <strong>&quot;as is&quot;</strong>,
      without warranty of any kind, express or implied, including fitness for a
      particular purpose and accuracy of results. Always verify critical results
      (for example, a JWT decoder does <em>not</em> verify signatures, and
      geographic conversions are approximations).
    </p>

    <h2>5. Limitation of liability</h2>
    <p>
      To the maximum extent permitted by law, the author is not liable for any
      damages arising from the use of, or inability to use, the Site.
    </p>

    <h2>6. Open source</h2>
    <p>
      The source code is available on{' '}
      <a href={AppConfig.github} target="_blank" rel="noopener noreferrer">
        GitHub
      </a>{' '}
      under the{' '}
      <a
        href={`${AppConfig.github}/blob/main/LICENSE`}
        target="_blank"
        rel="noopener noreferrer"
      >
        MIT License
      </a>
      , which governs your use of the code.
    </p>

    <h2>7. Third-party content</h2>
    <p>
      If you accept advertising cookies, ads are served by Google AdSense. We
      are not responsible for the content of third-party ads or linked sites.
    </p>

    <h2>8. Changes</h2>
    <p>
      These terms may be updated from time to time. The date at the top shows
      the latest revision; continued use of the Site means you accept the
      current version.
    </p>
  </LegalPage>
);

export default Terms;

import Link from 'next/link';

import { DataFormatTool } from '@/components/DataFormatTool';
import { ToolPage } from '@/components/ToolPage';

const JsonPage = () => (
  <ToolPage
    id="json"
    about={
      <>
        <h2>Formatting JSON</h2>
        <p>
          Paste minified or messy JSON and it is validated and re-indented as
          you type. Choose 2 spaces, 4 spaces or tabs, sort object keys
          alphabetically to make diffs stable, or minify to strip all whitespace
          for transport.
        </p>
        <h2>Common syntax errors</h2>
        <ul>
          <li>
            Trailing commas: <code>{'{"a": 1,}'}</code>
          </li>
          <li>
            Single quotes instead of double quotes: <code>{"{'a': 1}"}</code>
          </li>
          <li>
            Unquoted keys: <code>{'{a: 1}'}</code>
          </li>
          <li>
            Comments — JSON does not allow <code>&#47;&#47;</code> or{' '}
            <code>{'/* */'}</code>
          </li>
        </ul>
        <p>
          Click the line/column in an error message to jump straight to the
          problem in the input.
        </p>
        <pre>
          <code>{`JSON.stringify(JSON.parse(text), null, 2) // beautify
JSON.stringify(JSON.parse(text))          // minify`}</code>
        </pre>
        <h2>Convert JSON to YAML or TOML</h2>
        <p>
          Pick YAML or TOML as the output format to convert JSON to YAML or JSON
          to TOML. Paste YAML or TOML instead and it is detected automatically —
          see the <Link href="/yaml">YAML validator</Link> and{' '}
          <Link href="/toml">TOML validator</Link> for more.
        </p>
      </>
    }
  >
    <DataFormatTool tool="json" />
  </ToolPage>
);

export default JsonPage;

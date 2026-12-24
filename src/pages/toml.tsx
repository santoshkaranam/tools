import { DataFormatTool } from '@/components/DataFormatTool';
import { ToolPage } from '@/components/ToolPage';

const TomlPage = () => (
  <ToolPage
    id="toml"
    about={
      <>
        <h2>TOML in a nutshell</h2>
        <p>
          TOML (Tom’s Obvious Minimal Language) is a config format built around{' '}
          <code>key = value</code> pairs and <code>[tables]</code>. It powers{' '}
          <code>Cargo.toml</code>, <code>pyproject.toml</code>, Hugo, Netlify
          and many CLI tools.
        </p>
        <h2>TOML ⇄ JSON mapping</h2>
        <ul>
          <li>
            <code>[table]</code> → object, <code>[[array.of.tables]]</code> →
            array of objects.
          </li>
          <li>
            Inline tables <code>{'{ a = 1 }'}</code> → objects; arrays → arrays.
          </li>
          <li>Dates and times → ISO 8601 strings in JSON.</li>
          <li>
            TOML has no <code>null</code>, and its root must be a table — such
            JSON can’t be converted until those are removed.
          </li>
        </ul>
        <pre>
          <code>{`# Python 3.11+
import tomllib; data = tomllib.loads(text)
// JavaScript
import { parse } from 'smol-toml'; const data = parse(text);`}</code>
        </pre>
      </>
    }
  >
    <DataFormatTool tool="toml" />
  </ToolPage>
);

export default TomlPage;

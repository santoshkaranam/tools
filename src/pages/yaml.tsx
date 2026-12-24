import { DataFormatTool } from '@/components/DataFormatTool';
import { ToolPage } from '@/components/ToolPage';

const YamlPage = () => (
  <ToolPage
    id="yaml"
    about={
      <>
        <h2>YAML in a nutshell</h2>
        <p>
          YAML describes data with indentation instead of brackets. Maps use{' '}
          <code>key: value</code>, lists use <code>- item</code>, and{' '}
          <code>#</code> starts a comment. It is the format of Kubernetes
          manifests, Docker Compose, GitHub Actions, Ansible and OpenAPI.
        </p>
        <h2>Common YAML errors</h2>
        <ul>
          <li>Tabs for indentation — YAML only allows spaces.</li>
          <li>Items of the same list or map starting at different columns.</li>
          <li>
            Missing space after the colon: <code>key:value</code> is a plain
            string, not a key.
          </li>
          <li>
            Unquoted values that look like other types: <code>no</code>,{' '}
            <code>on</code> or <code>1e3</code> — quote them to keep strings.
          </li>
        </ul>
        <h2>Multiple documents</h2>
        <p>
          Files with several documents separated by <code>---</code> are
          validated together and converted to a JSON array.
        </p>
        <pre>
          <code>{`# JavaScript
import YAML from 'yaml';
const data = YAML.parse(text);
# Python
import yaml; data = yaml.safe_load(text)`}</code>
        </pre>
      </>
    }
  >
    <DataFormatTool tool="yaml" />
  </ToolPage>
);

export default YamlPage;

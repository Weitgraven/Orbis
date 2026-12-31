import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'src-tauri', 'node_modules'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  { files: ['scripts/**', 'tools/**'], languageOptions: { globals: { console: 'readonly', fetch: 'readonly', process: 'readonly', Buffer: 'readonly', URL: 'readonly', setTimeout: 'readonly', WebSocket: 'readonly' } } },
);

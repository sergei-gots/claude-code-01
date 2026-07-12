import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

/**
 * Shared flat ESLint config for all workspaces.
 * Each workspace extends this and adds framework-specific rules.
 */
export default tseslint.config(
  {
    ignores: ['dist/**', 'build/**', '.next/**', 'node_modules/**', '**/generated/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  // Keep Prettier last so it disables all formatting-related rules.
  prettier,
);

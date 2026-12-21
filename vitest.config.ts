import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/tests/**/*.test.ts'],
    environment: 'node',
    server: { deps: { inline: ['book-and-quill', 'generic-stream'] } },
  },
});

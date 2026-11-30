import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
      DEMO_ADMIN_PASSWORD: 'test-admin-password',
      DEMO_STUDENT_PASSWORD: 'test-student-password',
    },
  },
});

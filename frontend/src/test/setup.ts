import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { setStoredToken } from '../api/client';

afterEach(() => {
  cleanup();
  setStoredToken(null);
  window.localStorage.clear();
});

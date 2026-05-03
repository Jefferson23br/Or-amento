import path from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, path.resolve(__dirname, '.'), '')
  const raw = env.VITE_BASE_PATH?.trim()
  const base =
    raw && raw !== '/'
      ? raw.endsWith('/')
        ? raw
        : `${raw}/`
      : '/'

  return {
    plugins: [react()],
    base,
  }
})

import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, '.', 'VITE_')
  if (command === 'build') {
    const value = env.VITE_API_BASE_URL || process.env.VITE_API_BASE_URL
    if (!value) throw new Error('Set VITE_API_BASE_URL before building the frontend.')
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
      throw new Error('VITE_API_BASE_URL must be an HTTP(S) origin without credentials, path, query or fragment.')
    }
    if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname)) {
      throw new Error('A deployed API must use HTTPS.')
    }
  }
  return { plugins: [react()] }
})

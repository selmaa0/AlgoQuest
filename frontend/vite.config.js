import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api/auth': env.USER_API_URL || 'http://localhost:8081',
        '/api/users': env.USER_API_URL || 'http://localhost:8081',
        '/api/challenges': env.CHALLENGE_API_URL || 'http://localhost:8080',
        '/api/submissions': env.SUBMISSION_API_URL || 'http://localhost:8083',
        '/api/progress': env.PROGRESS_API_URL || 'http://localhost:8084',
        '/api/leaderboard': env.LEADERBOARD_API_URL || 'http://localhost:8085',
      },
    },
  }
})

// Puts the labs beside the landing page: site/ is what GitHub Pages publishes.
import { cpSync, existsSync } from 'node:fs'

if (!existsSync('dist/index.html')) throw new Error('Build Subthalamic Lab first: npm run build')
if (!existsSync('site/index.html')) throw new Error('Build the landing page first: vite build --config vite.home.config.ts')
cpSync('dist', 'site/subthalamic', { recursive: true })
console.log('site/ assembled: landing page, and Subthalamic Lab at site/subthalamic/')

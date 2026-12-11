// Puts the labs beside the landing page: site/ is what GitHub Pages publishes.
import { cpSync, existsSync } from 'node:fs'

if (!existsSync('dist/index.html')) throw new Error('Build Subthalamic Lab first: npm run build')
if (!existsSync('dist-vagus/index.html')) throw new Error('Build Vagus Lab first: npm run build:vagus')
if (!existsSync('site/index.html')) throw new Error('Build the landing page first: vite build --config vite.home.config.ts')
cpSync('dist', 'site/subthalamic', { recursive: true })
cpSync('dist-vagus', 'site/vagus', { recursive: true })
console.log('site/ assembled: landing page, Subthalamic Lab at site/subthalamic/, Vagus Lab at site/vagus/')

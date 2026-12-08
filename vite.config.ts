import { defineConfig } from 'vite'
import { resolve } from 'node:path'

// 多页入口：index.html 为原“折返邮路”环带行走版；parcel.html 为积木邮包两层试装比较台。
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        parcel: resolve(__dirname, 'parcel.html'),
      },
    },
  },
})

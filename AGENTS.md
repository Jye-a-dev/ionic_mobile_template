# Hướng dẫn AI Agent — `ionic_mobile_template`

## Tổng quan & Ngăn xếp

- Template ứng dụng di động dùng **Ionic Framework 9** (`@ionic/react`), **React 19**, **Vite 8**, **TypeScript**, **Zod 4** và **Capacitor 9** (`com.template.ionicmobile`).
- Kiến trúc Feature-Based Hybrid: `src/features/<feature>/{api,components,schemas,services,types}`, `src/pages/` mỏng chỉ ghép layout Ionic (`IonPage`, `IonHeader`, `IonContent`), `src/services/` cho bridge Capacitor, `src/config/env.ts` validate `.env`.

## Quy tắc UI & Styling (Ionic 9)

- Dùng component gốc của `@ionic/react` (`IonApp`, `IonReactRouter`, `IonTabs`, `IonRouterOutlet`, `IonPage`, `IonCard`, `IonButton`, `IonList`, `IonBadge`).
- Không dùng CSS reset toàn cục kiểu `* { margin: 0; padding: 0; }` hoặc Tailwind Preflight làm vỡ Shadow DOM của Ionic.
- Luôn dùng chuẩn `env(safe-area-inset-*)` trong CSS, không dùng biến cũ `--safe-area-inset-*`.

## Quy tắc Build, Môi trường & Emulator

- `.env` mặc định `PORT=8000`. Mọi script đều đọc động `PORT` từ `.env` / `process.env`.
- Không hardcode `localhost` hay `server.url` vào `capacitor.config.ts` bản production; chỉ bật khi `CAP_LIVE_RELOAD=1`.
- Android Gradle / Capacitor cần JDK tương thích (ưu tiên JDK 21+; tránh Java 8). Luôn chạy qua `node scripts/jdk-env.mjs -- ...` hoặc `npm run jdk:check` để tự phát hiện JDK và Android SDK.
- Không sửa `android/gradle.properties` để gán cứng `org.gradle.java.home`; giữ `android/local.properties` trong `.gitignore`.
- Khởi chạy dev kèm máy ảo Android bằng `npm run dev` (`scripts/dev.mjs`: tự bật/tái sử dụng emulator, chạy Vite HMR, live-reload và tự clean khi thoát); dùng `npm run dev:web` để xem trên trình duyệt, `npm run emulator` để bật riêng máy ảo, hoặc `npm run clean` để dọn dẹp thủ công.

## Quy chuẩn Kiểm thử & Git

- Trước khi commit hoặc báo hoàn thành, chạy đủ:
  - `npm run type-check`
  - `npm run lint`
  - `npm run format:check`
  - `npm run build`
- Trên Windows PowerShell 5.1, gọi `npm.cmd` / `npx.cmd`; không dùng `&&` trực tiếp trong PowerShell.
- Tuân thủ Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`) qua Husky + Commitlint.
- Chỉ giữ đúng 4 file Markdown trong repo: `README.md`, `AGENTS.md`, `CLAUDE.md`, `.github/pull_request_template.md`.

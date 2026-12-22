# Ionic Mobile Template

Template ứng dụng di động đa nền tảng xây dựng trên **Ionic Framework 9** (`@ionic/react` + `@ionic/react-router`), **React 19**, **Vite 8**, **TypeScript**, **Zod 4** và **Capacitor 9** (`com.template.ionicmobile`).

---

## 1. Tổng quan & Công nghệ sử dụng

- **UI Framework**: `@ionic/react` `9.1.1`, `@ionic/react-router` `9.1.1`, `ionicons` `8.1.1` (`IonApp`, `IonReactRouter`, `IonTabs`, `IonRouterOutlet`, `IonPage`, `IonHeader`, `IonContent`, Dark Mode theo hệ thống `dark.system.css`).
- **Frontend Core**: `react` `19.3.1`, `react-dom` `19.3.1`, `react-router-dom` `7.18.8`, `vite` `8.4.5`, `typescript` `~6.0.3`, `zod` `4.6.7`.
- **Native Runtime**: `@capacitor/core` `9.2.0`, `@capacitor/android` `9.2.0`, `@capacitor/ios` `9.2.0` cùng các plugin `@capacitor/app` (`9.0.3`), `@capacitor/haptics` (`9.0.0`), `@capacitor/status-bar` (`9.0.3`).
- **Android Build Toolchain**: Gradle Wrapper `9.7.1`, Android Gradle Plugin `9.4.1`, `minSdkVersion 26`, `compileSdkVersion 37`, `targetSdkVersion 37`, ưu tiên JDK 21+ (tự động nhận diện qua `scripts/jdk-env.mjs`).
- **Node.js**: `26` (khai báo trong `.nvmrc`).

---

## 2. Cấu trúc thư mục

```text
ionic_mobile_template/
├── .github/pull_request_template.md
├── android/                     # Native Android project (Gradle 9.7.1 / AGP 9.4.1)
├── scripts/
│   ├── clean.mjs                # Dọn dẹp emulator đã spawn, Gradle daemon & sync sạch
│   ├── dev.mjs                  # Bật/tái sử dụng emulator, Vite HMR, live Android & tự clean
│   ├── jdk-env.mjs              # Tự phát hiện JDK tương thích & Android SDK
│   └── launch-emulator.mjs      # Khởi chạy AVD, GPU fallback, đợi boot & adb reverse
├── src/
│   ├── config/env.ts            # Validate biến môi trường fail-fast bằng Zod
│   ├── features/example/
│   │   ├── api/                 # Typed API client & health check
│   │   ├── components/          # UI component dùng Ionic 9
│   │   ├── schemas/             # Schema Zod cho dữ liệu feature
│   │   ├── services/            # Business logic & Haptics feedback
│   │   └── types/               # Kiểu dữ liệu TypeScript
│   ├── pages/                   # Thin pages ghép layout IonPage / IonContent
│   ├── services/capacitor.ts    # Typed bridge cho Capacitor plugins
│   ├── theme/variables.css      # Biến màu Ionic & env(safe-area-inset-*)
│   ├── App.tsx                  # Cấu hình IonApp, IonReactRouter, IonTabs
│   └── main.tsx                 # Nạp CSS Ionic 9 và mount ứng dụng
├── capacitor.config.ts          # App ID com.template.ionicmobile (live reload qua env)
├── vite.config.ts               # Đọc PORT động, alias @ -> ./src
├── .env / .env.example          # Biến môi trường chuẩn
├── AGENTS.md / CLAUDE.md        # Quy ước dành cho AI coding agents
└── README.md
```

---

## 3. Cài đặt & Cấu hình môi trường

1. **Cài đặt dependencies** (dùng Node 26):

   ```bash
   npm install
   ```

2. **Kiểm tra file `.env`** (đã khớp mẫu `.env.example`):

   ```env
   PORT=8000
   APP_URL=http://localhost:8000
   API_BASE_URL=http://localhost:3000/api
   ANDROID_JDK_DIR=
   ANDROID_AVD=
   EMULATOR_HEADLESS=0
   ```

   - `PORT`: Cổng mặc định của Vite dev server (`8000`), được `vite.config.ts`, `capacitor.config.ts` và `launch-emulator.mjs` đọc động.
   - `ANDROID_JDK_DIR`: Để trống để `scripts/jdk-env.mjs` tự chọn JDK phù hợp (tránh lỗi khi `JAVA_HOME` hệ thống là Java 8). Điền đường dẫn JDK nếu muốn ép dùng bản riêng.
   - `ANDROID_AVD`: Tên AVD cụ thể nếu muốn ghi đè cơ chế tự chọn theo kiến trúc CPU và `minSdkVersion`.
   - `EMULATOR_HEADLESS`: Đặt `1` để chạy emulator không cửa sổ (`-no-window -no-audio`).

3. **Kiểm tra toolchain JDK & Android SDK**:

   ```bash
   npm run jdk:check
   ```

---

## 4. Các lệnh Script chính

| Lệnh                                      | Mô tả                                                                                          |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `npm run dev`                             | Bật/tái sử dụng Emulator, Vite HMR, mở app live-reload và tự dọn dẹp khi thoát                 |
| `npm run dev:web`                         | Chạy Vite dev server thuần trên trình duyệt tại `PORT` cấu hình trong `.env` (mặc định `8000`) |
| `npm run clean`                           | Dừng emulator do template spawn, dừng Gradle daemon và sync lại Capacitor bản sạch             |
| `npm run build`                           | Chạy `type-check` và build production ra thư mục `dist/`                                       |
| `npm run type-check`                      | Kiểm tra TypeScript cho cả `src/` và cấu hình Node (`vite.config.ts`, `capacitor.config.ts`)   |
| `npm run lint`                            | Kiểm tra ESLint toàn bộ mã nguồn `.ts`, `.tsx`, `scripts/*.mjs`                                |
| `npm run format` / `npm run format:check` | Format / kiểm tra định dạng code bằng Prettier                                                 |
| `npm run jdk:check`                       | Chẩn đoán JDK tương thích, Gradle wrapper và đường dẫn Android SDK                             |
| `npm run emulator`                        | Mở hoặc tái sử dụng Android Emulator + tự động chạy `adb reverse`                              |
| `npm run android`                         | Build `dist/`, sync, bật emulator và chạy ứng dụng Android qua `jdk-env.mjs`                   |
| `npm run android:live`                    | Bật emulator, bật `CAP_LIVE_RELOAD=1`, sync và chạy app live-reload trên Android               |
| `npm run ios`                             | Build `dist/`, sync iOS và mở/chạy trên macOS (`xcrun simctl` bỏ qua trên Windows/Linux)       |

---

## 5. Phát triển trên Emulator & Thiết bị thật

- **Tự động quản lý JDK (`scripts/jdk-env.mjs`)**: Đọc `android/gradle/wrapper/gradle-wrapper.properties` và phiên bản Capacitor (`9.x`), tự động quét JDK trên Windows/macOS/Linux, loại bỏ JDK không tương thích (như Java 8) và ưu tiên JDK 21+ khi chạy lệnh Android. File `android/gradle.properties` không gán cứng `org.gradle.java.home`, và `android/local.properties` được đưa vào `.gitignore`.
- **Khởi chạy Emulator thông minh (`scripts/launch-emulator.mjs`)**:
  - Tự tái sử dụng emulator đang chạy (`adb devices -l`) nếu đã boot xong.
  - Kiểm tra tăng tốc phần cứng (`-accel-check`), tự fallback `-gpu swiftshader_indirect` khi thiếu hardware acceleration.
  - Đợi `sys.boot_completed=1`, sau đó mở đường hầm `adb reverse tcp:<PORT> tcp:<PORT>` để emulator kết nối `http://localhost:<PORT>`.
- **Live Reload an toàn & Tự dọn dẹp**: `capacitor.config.ts` không bao giờ hardcode `localhost` ở bản build thường. `server.url` chỉ được gắn khi `CAP_LIVE_RELOAD=1`. Khi chạy `npm run dev` (`scripts/dev.mjs`), thoát bằng `Ctrl+C` hoặc khi lỗi sẽ tự động tắt Vite, khôi phục `android/app/src/main/assets/capacitor.config.json`, gỡ `adb reverse`, dừng Gradle daemon và chỉ tắt emulator nếu emulator đó do phiên `dev` tự mở (không tắt emulator có sẵn của người dùng). Có thể chạy `npm run clean` để dọn dẹp thủ công bất kỳ lúc nào.

---

## 6. Quy chuẩn Code, Git & Kiểm tra trước khi Commit

- **UI & CSS Ionic 9**: Luôn dùng biến `env(safe-area-inset-*)` trong CSS thay cho `--safe-area-inset-*` cũ. Không thêm CSS reset toàn cục (`* { margin: 0; padding: 0; }`) hay Tailwind Preflight làm hỏng Shadow DOM của Ionic.
- **Git Hooks (Husky + lint-staged + commitlint)**:
  - `pre-commit`: Tự động chạy `eslint --fix` và `prettier --write` cho các file thay đổi.
  - `commit-msg`: Bắt buộc tuân thủ Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`).
- **Kiểm tra trước khi tạo PR**: Chạy đủ `npm run type-check`, `npm run lint`, `npm run format:check`, `npm run build` và `npm run jdk:check`.

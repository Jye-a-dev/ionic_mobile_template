## Mô tả thay đổi

- Mục đích PR:
- Phạm vi ảnh hưởng (Web / Android / iOS / Scripts):

## Loại thay đổi

- [ ] `feat`: Tính năng mới
- [ ] `fix`: Sửa lỗi
- [ ] `refactor`: Tái cấu trúc mã nguồn
- [ ] `chore` / `docs`: Cấu hình, tài liệu

## Checklist kiểm tra

- [ ] `npm run type-check` đạt 0 lỗi
- [ ] `npm run lint` đạt 0 lỗi
- [ ] `npm run format:check` đạt chuẩn Prettier
- [ ] `npm run build` build thành công `dist/`
- [ ] Không hardcode `server.url` hoặc thông tin nhạy cảm vào `capacitor.config.ts` / `.env.example`
- [ ] Đã kiểm tra giao diện trên Light/Dark mode và Safe Area (nếu có thay đổi UI)

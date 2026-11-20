---
description: 'Use when styling or reviewing StudyMap colors and light/dark theme. Follow DESIGN.md and src/index.css; preserve legacy/user content outside the requested change.'
applyTo: ['src/**/*.tsx', 'src/**/*.css', 'src/**/*.ts']
---

# StudyMap — hướng dẫn màu

Đọc `AGENTS.md`, `DESIGN.md` mục màu/theme và `docs/palette.md` trước khi thay màu trong một task UI. Nguồn token thực thi là `src/index.css`; không dùng một bảng màu độc lập trong instruction này.

- Bề mặt theo theme: `--background`, `--surface`, `--surface-muted`, `--surface-elevated`; chữ: `--foreground`, `--foreground-muted`, `--foreground-subtle`; viền: `--border`/`--border-strong`.
- Hành động: nhóm semantic `--primary`/`--accent`, biến hover và foreground tương ứng; focus: `--ring`.
- Palette utility hiện có: `primary-*`, `accent-*`, `ink-*`, `success-500/600`, `warning-500/600`, `danger-500/600`. Shade cố định không tự hỗ trợ cả hai theme.
- Dùng token cho vai trò chung thay vì nhân bản hex. Trạng thái cần nhãn/icon phù hợp; kiểm tra tương phản của cặp màu sử dụng, không tự tuyên bố mọi token đã đạt a11y.
- Các biến trong `src/App.css` là legacy, giữ tương thích. Không restyle hàng loạt hoặc xóa token/usage cũ trong task chỉ sửa tài liệu.
- Giữ màu nội dung/node/edge do người dùng soạn; không ép chúng theo theme ứng dụng.
- Khi thiếu token hoặc nguồn mâu thuẫn, ghi rõ và đề xuất thay đổi có phạm vi; không tự lấy palette từ website khác hoặc thêm theme mới.
- Với phase tương lai, màu chỉ biểu diễn trạng thái theo hợp đồng; không tự định nghĩa ngưỡng đạt, công thức progress hay khóa sau deadline.

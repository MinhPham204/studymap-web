# StudyMap — Tra cứu palette frontend

Nguồn thực thi: [src/index.css](../src/index.css). Hướng dẫn dùng và bảng semantic light/dark chuẩn ở [DESIGN.md](../DESIGN.md#2-màu-và-theme-hiện-có). Trang này không khai báo một hệ màu riêng và không cho phép đổi giao diện ngoài task.

## 1. Màu theo vai trò

| Vai trò | Token để tra |
| --- | --- |
| Nền trang / bề mặt / bề mặt phụ / nổi | `--background`, `--surface`, `--surface-muted`, `--surface-elevated` |
| Chữ chính / phụ / giảm nhấn | `--foreground`, `--foreground-muted`, `--foreground-subtle` |
| Viền / viền nhấn | `--border`, `--border-strong` |
| Hành động chính / hover / chữ | `--primary`, `--primary-hover`, `--primary-fg` |
| Nhấn phụ / hover / chữ | `--accent`, `--accent-hover`, `--accent-fg` |
| Focus / shadow | `--ring`, `--shadow-color` |

Dùng `var(--...)` hoặc utility tham chiếu variable cho bề mặt theo theme. Giá trị light/dark xem DESIGN và source; không sao chép thành nhiều bảng dễ lệch.

## 2. Palette Tailwind hiện có

`@theme` trong index.css định nghĩa:

- `primary-50` đến `primary-950`: xanh trời; mốc `primary-500` là `#0ea5e9`.
- `accent-50` đến `accent-950`: xanh biển; mốc `accent-500` là `#0369a1`.
- `ink-50` đến `ink-950`: nhóm slate cho neutral.
- `success-500/600`: `#10b981` / `#059669`.
- `warning-500/600`: `#f59e0b` / `#d97706`.
- `danger-500/600`: `#ef4444` / `#dc2626`.

Các shade cố định không tự đổi theo theme. Dùng trạng thái với nhãn/icon, kiểm tra tương phản thực tế, không suy ra palette đã đạt accessibility trên mọi cặp màu. Màu purple/red/gray có thể còn trong component cũ; không phát sinh một palette cạnh tranh hoặc restyle hàng loạt trong task tài liệu.

## 3. Biến legacy còn được giữ

[App.css](../src/App.css) vẫn khai báo `--text-primary`, `--purely-white`, `--inside-card-bg`, `--background-primary`, `--border-color`, `--linear-one`, `--linear-second`, `--linear-third`, `--brand-gradient`.

Đây là tương thích cho UI hiện hữu, không phải alias tự đổi theo light/dark. Không xóa, đổi giá trị hay thay mọi usage chỉ để chuẩn hóa hướng dẫn. UI mới trong task đã được giao ưu tiên semantic tokens trong index.css; migration usage cũ cần phạm vi và hồi quy riêng. Giữ màu node/edge/rich text do tác giả lưu.

---
description: 'Use when styling or reviewing StudyMap typography. Runtime fonts are DM Sans for default UI and Instrument Serif for display, defined in src/index.css.'
applyTo: ['src/**/*.tsx', 'src/**/*.css']
---

# StudyMap — hướng dẫn typography

Đọc `AGENTS.md` và `DESIGN.md` mục typography. Nguồn runtime là font import và `@theme` trong `src/index.css`; instruction này không cài thêm font.

| Vai trò | Font/lớp hiện có | Hướng dẫn |
| --- | --- | --- |
| UI và body mặc định | DM Sans, `font-sans` | `body` đã áp dụng; dùng cho navigation, form, nhãn, bảng và nội dung thông thường |
| Display | Instrument Serif, `font-display` | Theo tiêu đề/điểm nhấn của component; không ép toàn bộ heading hoặc body học tập sang display |
| Code | `font-mono` | Giữ cách hiển thị snippet/code block hiện hữu |
| Rich text người dùng | Style/markup đã lưu | Giữ định dạng tác giả và luồng sanitize/render; không ghi đè nội dung để chuẩn hóa font |

- Nunito/Noto Serif còn trong `tailwind.config.js` là cấu hình cũ; không coi đó là nguồn font runtime hoặc tự import lại để khớp tài liệu.
- Không coi `font-serif` là alias Instrument Serif. Không tự đổi font của các trang/component cũ trong task chỉ sửa hướng dẫn.
- Dùng size/weight/line-height và utilities phù hợp component hiện tại. Không tạo thang chữ 8px/10px hoặc giới hạn weight giả lấy từ một website khác.
- Kiểm tra tiếng Việt, zoom, bảng có số liệu và nội dung dài khi task có thay UI. UI control giữ font giao diện trong vùng rich text.
- Với style do app sở hữu, ưu tiên font classes/token đã có. Font inline trong nội dung tác giả không bị cấm hoặc xóa chỉ vì quy tắc typography ứng dụng.
- Nếu MUI/Emotion hoặc component có override riêng, kiểm tra style thực tế trước khi sửa; không đổi global theme như một tác dụng phụ.

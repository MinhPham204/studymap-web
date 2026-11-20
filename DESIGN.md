# StudyMap — Hướng dẫn thiết kế frontend

Cập nhật: 21/10/2026. Phạm vi: ứng dụng học tập StudyMap cho giáo viên và học sinh, gồm editor, reader, lớp học, assessment, My Learning, báo cáo và Community. Đây là tài liệu thiết kế; cập nhật tài liệu không cho phép đổi giao diện hoặc coi các tính năng phase tương lai đã được triển khai.

## 1. Nguồn và thứ tự áp dụng

- Quy trình/phân công: [AGENTS.md](AGENTS.md), [rules repo tổng](../AGENTS.md), [TEAM_PLANS](../docs/TEAM_PLANS.md) và OpenSpec change đang làm.
- Hành vi nghiệp vụ: yêu cầu đã xác nhận, [DECISIONS](../docs/implementation-plan/DECISIONS.md), specs của change và [ACCEPTANCE](../docs/implementation-plan/ACCEPTANCE.md). Thiết kế không tự chốt ngưỡng đạt, cách đo video, khóa sau hạn hoặc kế thừa kết quả.
- Tài liệu này là đầu mối hướng dẫn visual. Màu/font đang tồn tại kiểm tra ở [src/index.css](src/index.css); [docs/palette.md](docs/palette.md) là bản tra cứu màu. Các instruction/skill chỉ dẫn đến các nguồn này, không duy trì palette/font khác.
- [src/App.css](src/App.css) còn biến legacy; [tailwind.config.js](tailwind.config.js) còn khai báo font cũ. Không tự nhập lại cấu hình cũ, thêm font hoặc sửa CSS để khớp một tài liệu lỗi thời.
- Khi nguồn khác nhau, ghi rõ khác biệt và phạm vi cần quyết định; giữ giao diện đang có trong task chỉ sửa tài liệu. Không áp dụng một bộ thiết kế marketing của sản phẩm khác lên StudyMap.

## 2. Màu và theme hiện có

[Src/index.css](src/index.css) định nghĩa palette `primary-*` xanh trời, `accent-*` xanh biển, `ink-*` slate và `success/warning/danger`. Semantic variables có giá trị light tại `:root`, dark tại `.dark` hoặc `[data-theme="dark"]`.

| Vai trò | CSS variable | Light | Dark |
| --- | --- | --- | --- |
| Nền trang | `--background` | `#f8fafc` | `#0c1b2e` |
| Bề mặt | `--surface` | `#ffffff` | `#132d47` |
| Bề mặt phụ | `--surface-muted` | `#f1f5f9` | `#1a3d56` |
| Bề mặt nổi | `--surface-elevated` | `#ffffff` | `#1f4a67` |
| Viền | `--border` | `#e2e8f0` | `#2a5880` |
| Viền nhấn | `--border-strong` | `#cbd5e1` | `#3a6b9f` |
| Chữ chính | `--foreground` | `#0f172a` | `#e0f7ff` |
| Chữ phụ | `--foreground-muted` | `#475569` | `#7ecbff` |
| Chữ giảm nhấn | `--foreground-subtle` | `#94a3b8` | `#3db2ff` |
| Primary | `--primary` | `#0ea5e9` | `#33b1ff` |
| Primary hover | `--primary-hover` | `#0284c7` | `#66c3ff` |
| Chữ trên primary | `--primary-fg` | `#ffffff` | `#0c1b2e` |
| Accent | `--accent` | `#0369a1` | `#66c3ff` |
| Accent hover | `--accent-hover` | `#025a8a` | `#99d5ff` |
| Chữ trên accent | `--accent-fg` | `#ffffff` | `#0c1b2e` |
| Focus ring | `--ring` | `rgba(14, 165, 233, 0.35)` | `rgba(51, 177, 255, 0.35)` |
| RGB shadow | `--shadow-color` | `15 23 42` | `0 0 0` |

- Dùng semantic variables cho nền/chữ/viền cần theo theme, ví dụ `bg-[var(--surface)] text-[var(--foreground)] border-[var(--border)]` khi xây UI trong một task được giao.
- Utility `bg-primary-500`, `text-ink-700`, `text-success-600` lấy từ `@theme`. Giá trị shade cố định không tự đổi light/dark; không dùng thay semantic variables rồi cho rằng đã hỗ trợ hai theme.
- Success dùng `success-500/600`; warning dùng `warning-500/600`; danger dùng `danger-500/600`. Luôn có nhãn/icon phù hợp, không truyền đạt kết quả chỉ bằng màu.
- Palette hiện có không tự chứng nhận mọi cặp màu đạt accessibility. Kiểm tra độ tương phản của cặp chữ/nền thực tế, focus và trạng thái disabled khi thay UI.
- Không đổi màu nội dung do giáo viên soạn hoặc màu node/edge đã lưu chỉ để đồng bộ theme; đó là dữ liệu người dùng.

## 3. Typography

| Vai trò | Font/lớp hiện có | Cách dùng |
| --- | --- | --- |
| UI và văn bản mặc định | DM Sans, `font-sans` | Navigation, form, nhãn, bảng, dashboard và body thông thường; `body` đã áp dụng |
| Tiêu đề display | Instrument Serif, `font-display` | Điểm nhấn/tiêu đề theo component đang dùng; không tự áp lên mọi heading hoặc nội dung bài học |
| Code | `font-mono` | Code block, snippet, ID kỹ thuật khi thích hợp |
| Nội dung rich text đã lưu | Style/markup được lưu | Giữ định dạng tác giả và luồng sanitize/render hiện có; không ép đổi font hàng loạt |

DM Sans và Instrument Serif được import ở đầu `src/index.css`; `--font-sans`/`--font-display` nằm trong `@theme`. `font-serif` không được xem là alias của Instrument Serif. Nunito/Noto Serif trong cấu hình JS cũ không phải bằng chứng chúng đang là font runtime.

Chọn size/weight/line-height theo component và độ dài nội dung hiện có; không sao chép bảng 8px/10px từ sản phẩm khác hoặc phát sinh một thang font mới ở mỗi màn. Kiểm tra tiếng Việt, số liệu, nội dung dài và zoom khi task có thay UI.

## 4. Layout, component và motion

- Dùng shared primitives trong `src/components/`, feature UI trong `src/features/`, page/routes hiện hữu. Kiểm tra props, keyboard và trạng thái thực tế của primitive trước khi tái sử dụng; không mặc định mọi component legacy đã đạt a11y.
- Theo spacing/radius của component cùng khu vực và utilities Tailwind hiện có. Không áp đặt một bảng khoảng cách lạ hoặc chỉ hai radius lên toàn bộ editor, modal và dashboard.
- Form có label và lỗi gắn với field; bảng có header và cách xử lý nhiều cột/nội dung dài; dialog quản lý focus/đóng/quay lại vị trí gọi.
- Responsive theo nhu cầu: bảng/toolbar cần overflow có kiểm soát, dialog giới hạn chiều cao và cuộn, reader đọc được trên màn nhỏ, editor giữ thao tác canvas/panel. Không giả định toàn editor phải co thành một cột.
- Motion phục vụ phản hồi và chuyển trạng thái. Có thể dùng utility hiện có như `transition-colors duration-200`, không tạo các token duration có giá trị `all`/`none` hoặc sao chép tên keyframe của website khác.
- Khi sửa motion, xét reduced motion và tránh ép mọi interaction dùng `transition-all`. Không chỉnh animation hiện hữu trong task chỉ sửa tài liệu.
- Không thêm UI framework hoặc viết lại shared components chỉ để làm mới phong cách trong một task nghiệp vụ.

## 5. Trạng thái cần thể hiện đúng

Áp dụng khi tính năng tương ứng được triển khai; tên nhãn và trạng thái cụ thể theo hợp đồng đã chốt.

| Tình huống | Yêu cầu giao diện |
| --- | --- |
| Đang tải / rỗng / lỗi / mất quyền | Phân biệt trạng thái và bước tiếp theo; lỗi/quyền không hiển thị như danh sách rỗng thành công |
| Đang lưu / đã lưu / lỗi lưu / revision cũ | Hiển thị kết quả thật; không báo đã lưu sau lỗi hoặc ghi đè âm thầm |
| Draft / Published / Archived | Hiển thị ngữ cảnh bản đang sửa/đang học; public/private là quyền, không phải trạng thái publish |
| AI đang sinh / cần review / lỗi / nguồn đổi | Chưa duyệt không thành nội dung học sinh dùng được; lỗi không thành câu hỏi hợp lệ |
| Đã mở / đã hoàn thành tài liệu | Hai dữ kiện riêng; căn cứ completion theo D05 |
| Required / optional và thiếu điều kiện | Nêu phần cần làm; không tự biến optional thành điều kiện chặn |
| Đang làm / đã nộp / chờ chấm / đã chấm | Pending không hiển thị như điểm 0 hoặc đã đạt; quy tắc đạt theo D01/D02/D03 |
| Video chưa đủ / đủ mốc 2/3 | Nêu lý do và bước tiếp theo; backend bảo vệ gate, đủ xem không tự hoàn thành node |
| Không đặt hạn / trong hạn / quá hạn / hoàn thành muộn | Nêu ngày giờ/múi giờ và phân biệt quá hạn với chưa đạt; D14 quyết định khóa/cảnh báo |
| Bookmark / cần ôn / hoàn thành | Có thể cùng tồn tại; cần ôn không xóa kết quả |
| So sánh / báo cáo / export | Hiển thị lớp, phiên bản, tập học sinh, thời gian và bộ lọc; không trộn dữ liệu khác ngữ cảnh |

Accessibility: dùng semantic controls, accessible names, focus-visible, keyboard và phản hồi lỗi phù hợp. Khi cập nhật async, xét thông báo trạng thái cho công nghệ hỗ trợ. Đây là tiêu chí kiểm tra, không phải tuyên bố hiện tại mọi màn đều đáp ứng.

## 6. Áp dụng theo phase và owner

| Phase | A | B | C | Cần kiểm chứng khi làm UI |
| --- | --- | --- | --- | --- |
| 0 | Rà editor/theme/component | Rà assessment/My Learning | Rà class/quyền và môi trường | Ghi hiện trạng khác kế hoạch, thống nhất hợp đồng |
| 1 | Draft/save/publish | AI generate/review/edit | Class/member | Save failure, nguồn AI, quyền và ngữ cảnh phiên bản |
| 2 | Resource/history/compare/restore | Approve/publish, làm/nộp/chấm | Group/allocation/deadline/thông báo | Hai lớp/cùng bài, bản cũ, file và pending đúng quyền |
| 3 | Resource state/video/time | My Learning và video gate | Completion/progress | Riêng tư, optional, pending, cần ôn và hoàn thành muộn |
| 4 | Compare/export | Chỉ số điểm/câu hỏi và Community | Dashboard/alert | Cùng bộ lọc/quyền, nguồn public và cảnh báo có lý do |
| 5 | Rehearsal/migration/cutover | E2E learning/Community | E2E class/report/bàn giao | Hồi quy UI và bằng chứng; không mất nội dung cũ |

Đây là bản đồ kiểm tra thiết kế, không thay task trong TEAM_PLANS và không xác nhận các màn đã có. Luồng/API/mẫu số/công thức thuộc specs/design của OpenSpec change. Các D01–D15 còn OPEN giữ nguyên cho tới khi có xác nhận.

## 7. Cách kiểm tra và ghi evidence

- Khi task chỉ sửa tài liệu: kiểm tra liên kết, token/font so với source và phạm vi diff; không đổi CSS/TSX để làm tài liệu khớp.
- Khi task thay UI: kiểm tra trạng thái liên quan, theme, viewport/nội dung dài, keyboard, quyền và kết nối API thật nếu nghiệm thu tích hợp.
- Dùng `npm run type-check` để kiểm tra riêng app và Vite config qua các tsconfig tương ứng; `npm run build` là kiểm tra bundling riêng. Không coi một lệnh pass là đã kiểm tra mọi mặt.
- Ghi lệnh/môi trường/PASS/FAIL/NOT RUN và giới hạn vào PR hoặc báo cáo theo [VERIFICATION](../docs/codex/VERIFICATION.md). Không tạo screenshot hoặc kết quả review giả; fixture không thay E2E.

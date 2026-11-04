# Frontend — rules cho A/B/C

- Đọc `../AGENTS.md` và hướng dẫn owner trong `../docs/codex/` nếu có repo tổng; nếu thiếu, dùng tài liệu người dùng cung cấp và ghi giới hạn ngữ cảnh.
- Theo cấu trúc React/TypeScript/Vite hiện tại, các component/store/hook và DTO sẵn có. Không tự thay state library hoặc hệ thống UI.
- Dùng `src/service/axios-instance.ts` và service client hiện có; giữ Keycloak/token refresh, API response và cách xử lý lỗi.

## Nguồn thiết kế và giới hạn thay đổi

- Trước task thiết kế/UI, đọc `DESIGN.md` và phần liên quan của `SKILL.md`. DESIGN là đầu mối visual; nguồn token/font đang tồn tại là `src/index.css`, bảng tra màu ở `docs/palette.md`.
- `.github/instructions/color-palette.instructions.md`, `typography.instructions.md` và UI agent phải cùng dẫn về nguồn trên, không tạo palette/font riêng. Không mặc định chúng được Codex tự nạp; đọc file phù hợp khi cần.
- Theme hiện có dùng semantic light/dark variables, `primary-*`/`accent-*`/`ink-*`/status, DM Sans mặc định và Instrument Serif display. Biến App.css và font cũ trong tailwind.config.js là legacy; không tự đổi/import chúng để khớp một tài liệu cũ.
- Tài liệu không thay specs nghiệp vụ: dùng task/phase, DECISIONS và hợp đồng CT liên quan. Không tự chọn policy từ một mẫu giao diện. Các màn tương lai trong DESIGN là checklist, không phải xác nhận đã triển khai.
- Yêu cầu sửa rules/design/docs chỉ cho phép sửa hướng dẫn; không thay CSS/TSX, rich text đã lưu, route, theme hoặc state/API. Với task UI được giao, giữ style khu vực hiện tại, kiểm tra keyboard/focus, theme, responsive/nội dung dài và tương phản thực tế; không restyle toàn ứng dụng.

## Phân công và hành vi xuyên phase

| Owner | Màn hình/luồng chính |
| --- | --- |
| A | Editor, version/history, resource/video, compare/export |
| B | Sinh/duyệt câu hỏi, quiz/assignment/flashcard, My Learning, Community, chỉ số điểm |
| C | Class/member/group, giao học/deadline, progress/dashboard/alert |

- `src/App.tsx`, routes, kiểu node, store/editor và `src/service/roadmap.service.ts` là các điểm dùng chung: giới hạn chỉnh sửa và nêu ảnh hưởng tới người khác.
- Định danh dữ liệu/cache phải phản ánh Draft/version/class/allocation khi luồng yêu cầu; không trộn kết quả hai lớp.
- Thể hiện loading/empty/error/saving đúng kết quả backend. Lỗi lưu không báo đã lưu; lỗi AI không hiển thị như nội dung hợp lệ.
- Kiểm tra quyền ở UI để hướng dẫn người dùng; API vẫn phải bảo vệ quyền và điều kiện video. Không đưa đáp án chưa được phép vào payload cho học sinh.
- Note/highlight là lớp dữ liệu cá nhân, không sửa HTML bài chung để lưu dấu cá nhân.
- Giữ undo/redo và đường lưu hiện hữu trong quá trình chuyển editor. Không tự tháo Yjs/Hocuspocus trước khi đường lưu mới và cutover được kiểm chứng.
- Hiển thị Draft/Published/Archived tách với scope quyền; phân biệt đã mở/hoàn thành, required/optional, đang làm/chờ chấm, trong hạn/quá hạn/hoàn thành muộn theo hợp đồng đã chốt. Không tự coi pending là điểm 0/đạt hoặc đủ xem video là đã hoàn thành node.
- Dùng fixture đúng hợp đồng khi chờ API, ghi rõ phần đang mock. Fixture không là bằng chứng tích hợp/E2E.

## Xác minh và bàn giao

- Frontend dùng npm 10.9.2 theo `packageManager` trong `package.json`; `package-lock.json` là lockfile duy nhất. Dùng `npm.cmd ci` khi cài từ checkout và npm để thêm/cập nhật dependency được giao; không tạo lại yarn.lock, cấu hình Yarn hoặc đổi package manager ngoài phạm vi task. Không xóa lockfile để làm kiểm tra xanh.
- Tại thư mục này: `npm.cmd run type-check` chạy app rồi Vite config qua `type-check:app` và `type-check:node`; app fail thì chuỗi dừng, chạy node riêng để kiểm tra phần còn lại. Không dùng `tsc --noEmit` ở solution tsconfig có `files: []` để chứng nhận source đã được kiểm tra.
- Kiểm tra phù hợp khác: `npm.cmd run lint`, `npm.cmd test -- --run`, `npm.cmd run build`. Type-check/build/test là các bằng chứng khác nhau; lỗi baseline phải báo, không giảm strictness hoặc sửa source ngoài phạm vi để làm xanh lệnh.
- Ghi task/change, repo/file sửa, lệnh/môi trường/PASS/FAIL/NOT RUN, giới hạn và phần bàn giao trong báo cáo/PR theo `../docs/codex/VERIFICATION.md`. Chỉ tạo evidence.md riêng khi task/quy ước change yêu cầu; không giả định OpenSpec tự sinh evidence hoặc tự xác nhận review.

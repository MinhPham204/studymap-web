import * as XLSX from "xlsx";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));

const HEADER = [
  "Question Text *",
  "Type (MC / TF) *",
  "Points *",
  "Option 1 *",
  "Option 2 *",
  "Option 3",
  "Option 4",
  "Correct Option (number) *",
  "Explanation",
  "Code Snippet",
];

const rows = [
  // Lập trình cơ bản
  [
    "Trong JavaScript, kết quả của biểu thức typeof null là gì?",
    "MC", 10,
    '"object"', '"null"', '"undefined"', '"string"',
    1,
    'Đây là một lỗi lịch sử trong JavaScript. typeof null trả về "object" dù null không phải đối tượng.',
    'console.log(typeof null);',
  ],
  [
    "Phương thức nào dùng để thêm phần tử vào cuối mảng trong JavaScript?",
    "MC", 10,
    "push()", "pop()", "shift()", "unshift()",
    1,
    "push() thêm một hoặc nhiều phần tử vào cuối mảng và trả về độ dài mới của mảng.",
    "const arr = [1, 2]; arr.push(3); // [1, 2, 3]",
  ],
  [
    "Python là ngôn ngữ lập trình biên dịch (compiled).",
    "TF", 5,
    "True", "False", "", "",
    2,
    "Python là ngôn ngữ thông dịch (interpreted), không phải biên dịch.",
    "",
  ],
  [
    "Cấu trúc dữ liệu nào hoạt động theo nguyên tắc LIFO (Last In First Out)?",
    "MC", 10,
    "Stack", "Queue", "Array", "Linked List",
    1,
    "Stack (ngăn xếp) hoạt động theo nguyên tắc LIFO - phần tử được thêm vào sau cùng sẽ được lấy ra trước tiên.",
    "",
  ],
  [
    "Trong HTML, thẻ nào được dùng để tạo liên kết hyperlink?",
    "MC", 5,
    "<a>", "<link>", "<href>", "<url>",
    1,
    "Thẻ <a> (anchor) với thuộc tính href được dùng để tạo liên kết trong HTML.",
    '<a href="https://example.com">Nhấn vào đây</a>',
  ],
  // Cơ sở dữ liệu
  [
    "Câu lệnh SQL nào dùng để truy vấn dữ liệu từ bảng?",
    "MC", 10,
    "SELECT", "INSERT", "UPDATE", "DELETE",
    1,
    "SELECT được dùng để đọc/truy vấn dữ liệu từ một hoặc nhiều bảng trong cơ sở dữ liệu.",
    "SELECT * FROM students WHERE grade = 'A';",
  ],
  [
    "PRIMARY KEY trong cơ sở dữ liệu quan hệ có thể chứa giá trị NULL.",
    "TF", 5,
    "True", "False", "", "",
    2,
    "PRIMARY KEY không được phép chứa giá trị NULL và phải là duy nhất trong bảng.",
    "",
  ],
  [
    "Dạng chuẩn nào (Normal Form) loại bỏ sự phụ thuộc hàm bộ phận?",
    "MC", 15,
    "2NF", "1NF", "3NF", "BCNF",
    1,
    "Dạng chuẩn 2NF (Second Normal Form) loại bỏ sự phụ thuộc hàm bộ phận vào khóa chính.",
    "",
  ],
  [
    "Lệnh SQL nào dùng để xóa toàn bộ dữ liệu trong bảng nhưng giữ lại cấu trúc bảng?",
    "MC", 10,
    "TRUNCATE", "DROP", "DELETE", "REMOVE",
    1,
    "TRUNCATE xóa toàn bộ dữ liệu nhanh hơn DELETE và giữ lại cấu trúc bảng.",
    "TRUNCATE TABLE orders;",
  ],
  // Mạng máy tính
  [
    "Giao thức HTTP sử dụng cổng (port) mặc định nào?",
    "MC", 10,
    "80", "443", "21", "22",
    1,
    "HTTP sử dụng cổng 80 mặc định. HTTPS dùng cổng 443, FTP dùng 21, SSH dùng 22.",
    "",
  ],
  [
    "DNS (Domain Name System) có chức năng chuyển đổi tên miền thành địa chỉ IP.",
    "TF", 5,
    "True", "False", "", "",
    1,
    "DNS hoạt động như một 'danh bạ điện thoại' của Internet, ánh xạ tên miền sang địa chỉ IP.",
    "",
  ],
  [
    "Mô hình OSI có bao nhiêu tầng?",
    "MC", 5,
    "7", "4", "5", "6",
    1,
    "Mô hình OSI (Open Systems Interconnection) gồm 7 tầng: Physical, Data Link, Network, Transport, Session, Presentation, Application.",
    "",
  ],
  // Hệ điều hành
  [
    "Lệnh Linux nào dùng để hiển thị danh sách file trong thư mục hiện tại?",
    "MC", 5,
    "ls", "dir", "list", "show",
    1,
    "Lệnh ls (list) trong Linux hiển thị nội dung thư mục. Có thể dùng ls -la để xem chi tiết bao gồm file ẩn.",
    "ls -la /home/user/",
  ],
  [
    "Deadlock trong hệ điều hành xảy ra khi hai hay nhiều tiến trình chờ đợi nhau vô thời hạn.",
    "TF", 10,
    "True", "False", "", "",
    1,
    "Deadlock xảy ra khi các tiến trình giữ tài nguyên và chờ tài nguyên từ tiến trình khác, tạo thành vòng lặp chờ đợi vô hạn.",
    "",
  ],
  // Lập trình hướng đối tượng
  [
    "Trong lập trình hướng đối tượng, tính chất nào cho phép lớp con kế thừa thuộc tính và phương thức từ lớp cha?",
    "MC", 10,
    "Kế thừa (Inheritance)", "Đóng gói (Encapsulation)", "Đa hình (Polymorphism)", "Trừu tượng (Abstraction)",
    1,
    "Kế thừa (Inheritance) cho phép lớp con (subclass) sử dụng lại code từ lớp cha (superclass).",
    "",
  ],
  [
    "Interface trong Java có thể chứa thuộc tính (field) với giá trị mặc định.",
    "TF", 10,
    "True", "False", "", "",
    1,
    "Các field trong interface Java mặc định là public static final (hằng số). Từ Java 8, interface còn có thể có default methods.",
    "",
  ],
  [
    "Design Pattern nào thuộc nhóm Creational và đảm bảo chỉ có một thể hiện (instance) của lớp trong toàn bộ chương trình?",
    "MC", 15,
    "Singleton", "Factory", "Observer", "Strategy",
    1,
    "Singleton Pattern đảm bảo một lớp chỉ có một instance và cung cấp điểm truy cập toàn cục đến instance đó.",
    "",
  ],
  // Thuật toán
  [
    "Độ phức tạp thời gian trung bình của thuật toán QuickSort là gì?",
    "MC", 15,
    "O(n log n)", "O(n²)", "O(n)", "O(log n)",
    1,
    "QuickSort có độ phức tạp trung bình O(n log n), nhưng trường hợp xấu nhất là O(n²) khi pivot chọn không tốt.",
    "",
  ],
  [
    "Tìm kiếm nhị phân (Binary Search) chỉ áp dụng được trên mảng đã được sắp xếp.",
    "TF", 10,
    "True", "False", "", "",
    1,
    "Binary Search yêu cầu dữ liệu phải được sắp xếp trước. Độ phức tạp là O(log n).",
    "",
  ],
  [
    "Trong cấu trúc dữ liệu cây nhị phân tìm kiếm (BST), node nào nằm ở vị trí ngoài cùng bên trái?",
    "MC", 15,
    "Node có giá trị nhỏ nhất", "Node có giá trị lớn nhất", "Node gốc (root)", "Node lá (leaf) bất kỳ",
    1,
    "Trong BST, node ngoài cùng bên trái (leftmost) luôn chứa giá trị nhỏ nhất của cây.",
    "",
  ],
];

const ws = XLSX.utils.aoa_to_sheet([HEADER, ...rows]);

ws["!cols"] = [
  { wch: 70 },
  { wch: 14 },
  { wch: 8 },
  { wch: 32 },
  { wch: 32 },
  { wch: 32 },
  { wch: 32 },
  { wch: 20 },
  { wch: 50 },
  { wch: 50 },
];

const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, "Câu hỏi");

const outPath = join(__dirname, "../public/mau-cau-hoi-quiz.xlsx");
XLSX.writeFile(wb, outPath);

console.log("Generated:", outPath);
console.log(`${rows.length} questions written.`);

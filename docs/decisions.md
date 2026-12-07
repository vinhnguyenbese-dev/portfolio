# Portfolio bảng chứng cứ 3D: các quyết định đã chốt

Ghi lại trong lúc bàn thiết kế. Mỗi dòng là quyết định của chủ trang, trừ khi ghi "đề xuất".

| Ngày | Quyết định |
|------|------------|
| 2026-12-03 | Chủ trang là lập trình viên. Người xem chính là nhà tuyển dụng. |
| 2026-12-03 | Bỏ màn "con trỏ chuột tự dựng trang" lúc mở trang. |
| 2026-12-03 | Mở trang ra là bảng chứng cứ 3D, tương tác được. Dự án, thông tin cá nhân, kinh nghiệm là các "chứng cứ" trên bảng. |
| 2026-12-03 | Stack: backend viết bằng Go, frontend viết bằng React. |
| 2026-12-03 | Phong cách bảng: kiểu A, phòng tối, một ngọn đèn bàn rọi vào bảng gỗ bần, polaroid, giấy note, chỉ đỏ. |
| 2026-12-03 | Có thanh taskbar ở mép trên màn hình, hình như một cái tab treo từ mép trên xuống: hai cạnh xiên vào trong, góc dưới bo tròn. |
| 2026-12-03 | Bấm vào một món trên bảng hoặc một mục trên taskbar: góc nhìn cúi xuống mặt bàn bên dưới bảng, một cuốn sách mở ra với nội dung và hình ảnh của món đó. |
| 2026-12-03 | Mỗi dự án là một cuốn sách riêng. Người xem kéo để lật trang sang trái, sang phải. |
| 2026-12-03 | Đồng ý các đề xuất: taskbar gồm Bảng, Hồ sơ, Dự án, Kỹ năng, Kinh nghiệm, Liên hệ; các mục không phải dự án cũng là sách; chồng sách dự án bên trái bàn; sách dự án 8 trang. |
| 2026-12-03 | Bắt đầu dựng frontend bằng React. |
| 2026-12-03 | Làm backend Go. |
| 2026-12-03 | Dùng các dự án trong CV làm nội dung portfolio; chủ trang sẽ bổ sung thêm sau. |
| 2026-12-03 | Đổi sách thì phải thấy sách chuyển: cuốn đang mở gập lại và trượt về chồng, cuốn mới trượt ra rồi mở, không biến mất đột ngột. |
| 2026-12-03 | Mọi việc làm ở Desify gộp vào một cuốn sách. |
| 2026-12-03 | Có mũi tên ở góc dưới bên trái và bên phải trang sách để bấm lật trang, cho người không muốn kéo. |
| 2026-12-04 | Code để công khai trên GitHub (repo `portfolio`). Có thể chạy bằng `docker compose up -d --build`. |
| 2026-12-07 | Đưa trang lên mạng miễn phí bằng Cloudflare Pages, dạng trang tĩnh nối với repo GitHub. |
| 2026-12-07 | Thêm cấu hình cho Vercel, để đưa phần giao diện lên Vercel. |

## Lựa chọn kỹ thuật (Claude tự quyết, chủ trang có thể đổi)

- Vite + React + TypeScript trong `web/`.
- 3D bằng React Three Fiber (three.js). Chữ trên bảng và trang sách vẽ ra canvas bằng font IBM Plex Mono (đủ dấu tiếng Việt).
- Link trên trang sách bấm được nhờ vùng bấm tính theo toạ độ trên trang.
- Toàn bộ nội dung còn có bản HTML ẩn cho Google và trình đọc màn hình.
- Thêm nút "Vụ trước / Vụ sau" khi đang đọc sách dự án.
- Backend Go: một file chạy duy nhất chứa cả giao diện. Nội dung nằm trong `content/portfolio.json`, server đọc lại khi file đổi, file lỗi thì giữ bản đúng gần nhất và báo lỗi. Ảnh, CV trong `content/media/`. Server chỉ nhận yêu cầu đọc (GET, HEAD) và gửi kèm các header bảo mật (CSP, nosniff).
- Cổng mặc định 8787 (trên máy đang dùng, cổng 8080 đã có chương trình khác).
- Sách không phải dự án (Hồ sơ, Kỹ năng, Kinh nghiệm, Liên hệ) xếp thành chồng thứ hai bên phải bàn, để cũng có chỗ trượt ra, trượt về. Cốc cà phê dời ra phía sau.
- Sách rút ra khỏi chồng theo kiểu trượt ngang dưới các cuốn bên trên rồi mới nhấc lên; các cuốn bên trên hạ xuống lấp chỗ trống. Tên sách in ở phần trên bìa, cùng bố cục cho bìa nhỏ trong chồng và bìa lớn khi mở, để lúc chuyển không bị nhảy chữ.
- Nội dung từ CV chia thành 3 cuốn sách dự án: finance-api, SMS tại Desify (gồm tối ưu truy vấn, đồng bộ Gmail và Outlook, nhập đơn Etsy và Amazon, ảnh Azure, EasyPost, Chrome extension, agent SignalR), dữ liệu IoT lúc thực tập. Cả 3 cuốn được ghim lên bảng (bảng có 4 chỗ). Viết bằng tiếng Việt cho khớp giao diện, chỉ dùng thông tin có trong CV.
- Trường để trống thì không in ra trang sách; trang kỹ năng tự sang trang khi quá 3 nhóm.
- Danh sách "Tôi đã làm gì", "Kết quả", "Bài học" dài quá một trang thì chảy sang trang sau, tiêu đề thêm "(TIẾP)". Sách dự án vì thế có thể dài hơn 8 trang; cuốn Desify có 10 trang.
- Mũi tên lật trang in trên giấy ở góc ngoài phía dưới, lật theo trang như một dấu in. Trang trái đầu tiên không có mũi tên lùi (lùi nữa là gập bìa), trang phải cuối cùng không có mũi tên tới. Bấm mũi tên giống bấm phím mũi tên trên bàn phím.
- Khi ngắt dòng, số đi liền đơn vị ngắn (chữ Latin tối đa 3 ký tự hoặc %, ví dụ "0.9 s", "120 MB"), và mũi tên nằm giữa hai số liệu thì dính với cả hai ("27 s → 0.9 s"). Mũi tên giữa hai chữ ("handler → service") vẫn ngắt bình thường, để không có khối chữ nào dài quá một dòng.
- Bản cho Cloudflare Pages build bằng `npm run build:static` ra `web/dist`, tách khỏi bản build của server Go. Bản tĩnh không gọi `/api/portfolio` mà dùng nội dung gói lúc build, kèm `_headers` (header bảo mật giống server Go, có test Go giữ hai bên khớp nhau) và ảnh trong `content/media/`. Node cho Cloudflare ghim ở 24 (`web/.node-version`), đã build thử bằng Node 24.
- Vercel không đọc `_headers`, nên các header nằm trong `web/vercel.json`, cùng lệnh build và thư mục kết quả; test Go kiểm tra header khớp server. Vercel lấy Node từ `engines` (`24.x`) trong `web/package.json`; một test giữ nó khớp `.node-version`. Dockerfile cũng chuyển sang Node 24 để mọi nơi build cùng một phiên bản.

## Còn mở

- Số dự án đưa lên bảng (bảng ghim tối đa 4 dự án có `featured: true`; hiện có 3 dự án nên còn trống một chỗ).
- Nội dung CV chưa có: ảnh chụp màn hình dự án, ảnh chân dung, LinkedIn, quy mô nhóm ở Desify, bài học rút ra. File CV để tải về (CV hiện có số điện thoại).
- Học vấn đang nằm ở trang "Ngoài giờ code" vì chưa có trường riêng.
- Lưu nội dung và ảnh trong DB: chờ chủ trang cho biết sẽ sửa nội dung bằng cách nào.
- Bố cục cho điện thoại (hiện camera chỉ lùi ra cho vừa màn hình hẹp).
- Backend: form liên hệ, trang quản trị nội dung, thống kê lượt xem. Chưa làm, chờ chủ trang chọn.
- Tạo tài khoản Vercel (hoặc Cloudflare) và import repo (chủ trang tự làm, các bước trong README), rồi gắn link vào CV.
- Bản cho điện thoại và bản HTML thường cho Google và trình đọc màn hình.

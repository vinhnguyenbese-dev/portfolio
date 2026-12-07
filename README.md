# Portfolio: bảng chứng cứ 3D

Trang portfolio mở ra là một bảng phá án 3D. Bấm vào một món trên bảng (hoặc một mục trên thanh ở mép trên), camera cúi xuống bàn, cuốn sách tương ứng trượt ra khỏi chồng sách và mở ra. Mỗi dự án là một cuốn sách, kéo mép trang hoặc bấm mũi tên ở góc dưới trang để lật. Đổi sang cuốn khác thì cuốn đang mở gập lại, trượt về chồng, rồi cuốn mới mới ra.

Cần cài Node.js (để build giao diện) và Go (để chạy server).

## Chạy bản hoàn chỉnh

```
cd web
npm install
npm run build
cd ../server
go run .
```

Mở http://localhost:8787.

`npm run build` ghi bản build vào `server/static/dist`, và Go gói thư mục đó vào file chạy. Để ra một file duy nhất mang lên server: `go build -o bin/portfolio.exe .` (trên Linux bỏ đuôi `.exe`), rồi chép file đó cùng thư mục `content/`.

Tuỳ chọn khi chạy:

- `-addr :9000`: đổi cổng. Biến môi trường `PORT` cũng đổi được cổng (các dịch vụ hosting thường đặt sẵn biến này).
- `-content đường/dẫn/portfolio.json` và `-media đường/dẫn/media`: khi nội dung không nằm ở `../content`.
- `-static ../web/dist`: phục vụ giao diện từ một thư mục thay vì bản đã gói trong file chạy.

## Chạy bằng Docker

Chỉ cần Docker, không cần cài Node.js hay Go:

```
docker compose up -d --build
```

Mở http://localhost:8787. Thư mục `content/` được gắn vào container, nên sửa `content/portfolio.json` hoặc thêm ảnh vào `content/media/` rồi tải lại trang là thấy, không cần build lại. Sửa code thì chạy lại lệnh trên. Tắt: `docker compose down`.

## Đưa lên mạng miễn phí (Vercel hoặc Cloudflare Pages)

Trang chạy được không cần server Go. `npm run build:static` tạo bản tĩnh trong `web/dist`: trang đọc nội dung đã gói lúc build, kèm ảnh trong `content/media/`. Các header bảo mật giống server Go nằm ở `web/vercel.json` cho Vercel và `web/static-host/_headers` cho Cloudflare; test Go kiểm tra cả hai khớp với server.

Vercel, làm một lần:

1. Import repo này từ GitHub.
2. Root Directory: `web`. Lệnh build, thư mục kết quả và phiên bản Node đã ghi sẵn trong `web/vercel.json` và `web/package.json`, không phải điền.
3. Deploy. Vercel build xong sẽ cho địa chỉ dạng `<tên>.vercel.app`.

Gói Hobby miễn phí chỉ cho dùng cá nhân, không thương mại; portfolio cá nhân nằm trong phạm vi đó.

Cloudflare Pages, làm một lần:

1. Tạo project Pages, nối với GitHub, chọn repo này.
2. Root directory: `web`. Build command: `npm ci && npm run build:static`. Build output directory: `dist`.
3. Lưu. Cloudflare build xong sẽ cho địa chỉ dạng `<tên>.pages.dev`.

Sau đó mỗi lần push lên `main`, trang tự build lại. Mọi nơi build dùng Node 24: `web/.node-version` cho Cloudflare, `engines` trong `web/package.json` cho Vercel, image `node:24-slim` trong Dockerfile. Khác với server Go, bản tĩnh không tự đọc lại nội dung: sửa `content/portfolio.json` thì push lên để build lại.

Xem thử bản tĩnh trên máy: trong `web/`, chạy `npm run build:static` rồi `npm run preview -- --mode static`, mở http://localhost:4173.

## Khi đang sửa giao diện

Chạy server Go như trên ở một cửa sổ, rồi ở cửa sổ khác:

```
cd web
npm run dev
```

Mở http://localhost:5173. Trang tự cập nhật khi sửa code. Các đường dẫn `/api` và `/media` được chuyển sang server Go. Nếu server Go không chạy, trang vẫn mở được bằng bản `content/portfolio.json` đã gói sẵn lúc build.

## Sửa nội dung

Toàn bộ nội dung nằm trong một file: `content/portfolio.json`, hiện được viết lại từ CV. Server đọc lại file mỗi khi file đổi: lưu file, tải lại trang là thấy. Trường nào để trống (`""` hoặc `[]`) thì trang sách bỏ qua, không in nhãn trống.

- Thông tin cá nhân: `profile`.
- Dự án: `projects`. Dự án có `featured: true` được ghim lên bảng (tối đa 4). 6 dự án đầu nằm trong chồng sách bên trái bàn; dự án thứ 7 trở đi vẫn mở được bằng nút "Vụ trước / Vụ sau" và được đưa vào từ mép bàn.
- Ảnh: đặt vào `content/media/`, rồi ghi đường dẫn dạng `"/media/ten-anh.png"` vào `cover`, `images` hoặc `profile.photo`. Ảnh lấy từ trang khác phải là `https://` và trang đó phải cho phép tải chéo (CORS), nên tốt nhất là để ảnh trong `content/media/`.
- Giấy note trên bảng: `skills.onBoard` (tối đa 4). Chỉ đỏ xanh nối note với dự án có đúng tên đó trong `tech`, nên viết giống hệt (ví dụ `"SQL Server"`).
- Kỹ năng: `skills.groups`. Mỗi trang sách chứa tối đa 3 nhóm, nhiều hơn thì tự sang trang sau.
- CV: đặt file `cv.pdf` vào `content/media/`, đường dẫn trong `contact.cv` là `"/media/cv.pdf"`.

Nếu file có lỗi, server vẫn phục vụ bản đúng gần nhất và in lỗi ra cửa sổ đang chạy server, ghi rõ trường nào sai. Server kiểm tra:

- JSON hợp lệ, không có trường lạ (thường là gõ sai tên trường).
- `profile.name` không trống; mỗi dự án có `id` riêng không trùng và có `title`.
- `color` là mã màu dạng `#5a1d1a`.
- Link chỉ được bắt đầu bằng `https://`, `http://` hoặc `mailto:`; ảnh và CV bắt đầu bằng `/` hoặc `https://`.

Các danh sách `work`, `results`, `lessons` dài quá một trang thì tự chảy sang trang sau. Đoạn văn (`summary`, `problem`, `intro`, ...) thì không: quá dài sẽ bị cắt ở mép dưới, nên giữ ngắn gọn. Ô trong sơ đồ kiến trúc vừa khoảng 20 ký tự cho `name` và 24 cho `tech`.

## Kiểm thử

```
cd server
go test ./...
```

Lệnh này cũng kiểm tra `content/portfolio.json` hợp lệ, nên chạy lại sau mỗi lần sửa nội dung.

```
cd web
npm test
```

## Cấu trúc

- `content/`: nội dung (`portfolio.json`) và ảnh, CV (`media/`).
- `server/`: server Go. `internal/content` đọc và kiểm tra nội dung, `internal/web` là các đường dẫn (`/api/portfolio`, `/media/`, trang web), `main.go` khởi động server.
- `web/src/three/`: cảnh 3D (bảng, bàn, chồng sách, sách, camera, ánh sáng).
- `web/src/ui/`: thanh taskbar, dòng gợi ý, bản HTML ẩn cho Google và trình đọc màn hình.
- `web/src/content/`: kiểu dữ liệu nội dung và cách chia nội dung thành trang sách.
- `web/src/state/`: trạng thái chung (camera nhìn đâu, cuốn sách nào đang ra khỏi chồng).
- `docs/decisions.md`: các quyết định thiết kế đã chốt.

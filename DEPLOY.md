# Apex Rush trên Vercel và Cloudflare

**Chơi ngay tại [apexrush-kohl.vercel.app](https://apexrush-kohl.vercel.app/)**. Bạn bè chỉ cần mở cùng link và đăng ký hai tài khoản khác nhau.

## Hệ thống đang dùng

- Cloudflare D1 **apexrush** tại APAC lưu tài khoản, phiên đăng nhập, chặng đã xuất phát và kết quả. Các [migration 0001–0006](cloudflare/migrations) bao gồm bảng hồ sơ và kết quả cho 24 mẫu xe trên 11 chặng. Bảng `open_rooms` lưu tạm các phòng công khai còn chỗ. Máy chủ kiểm tra lại khi người chơi chọn phòng. Không tạo lại database này khi cập nhật game.
- Vercel chuyển các yêu cầu `/apex-api` đến `https://apexrush-api.thanhdoi-it96.workers.dev/browser` để sử dụng cookie cùng tên miền. WebSocket kết nối trực tiếp tới Worker. URL Worker là địa chỉ backend, không phải link chơi.
- Mỗi phòng có một [Durable Object](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) tên lớp `RaceRoom`. Phòng chờ, danh sách xe và mật khẩu phòng đã băm được lưu tạm ở đây. Vé WebSocket dùng một lần, hết hạn sau 15 giây. Xe gửi tối đa 10 bản tin vị trí mỗi giây. Trình duyệt đo độ trễ qua WebSocket mỗi 2 giây và xin vé mới khi mất kết nối. Không ghi tọa độ vào D1.
- Vercel **doi96/apexrush** phục vụ game Vite và các tệp 3D. Máy người chơi chỉ cần trình duyệt hỗ trợ WebGL 2 hoặc WebGPU. Sau khi deploy, chủ phòng không phải chạy máy chủ trên PC.

## Tủ cúp, tài khoản và lời mời

- Trong **Garage** hoặc **Nhiệm vụ**, chọn **Tủ cúp** để xem 24 thành tựu và 6 danh hiệu. Chọn từng bậc để xem điều kiện, tiến độ và tiền thưởng.
- Cập nhật Worker và bản web trong cùng đợt phát hành để đồng bộ mức thưởng mới. Phát hành Worker trước, sau đó cập nhật web và tải lại các tab đang mở. `career.legacyRewards` lưu số trận, số vòng và tiền thưởng mốc đã nhận trước khi giảm 20%. Số dư và tổng tiền thưởng mốc đã nhận trong `career.awardCredits` được giữ nguyên. Không cần thêm cột D1.
- **Đăng nhập** trên thanh chính sẽ đưa bạn về menu sau khi xác thực. Khách vẫn có thể chơi đơn. Lần đầu trên thiết bị, tài khoản mới có thể tiếp nhận hồ sơ khách theo quy tắc nhập dữ liệu hiện có.
- **Mời bạn** cho phép sao chép hoặc chia sẻ liên kết. Liên kết cá nhân chỉ chứa mã mời ngẫu nhiên. Sau khi người mới đăng ký qua liên kết, đồng bộ lần đầu và hoàn thành một cuộc đua đơn, người mời có thể mở lại **Mời bạn** và chọn **Nhận thưởng**. Mỗi tài khoản mới chỉ được tính một lần, tối đa 10 lượt × 1.200 CR cho mỗi người mời. Cuộc đua nhập từ hồ sơ khách không tính. Việc xác thực vẫn dựa trên hồ sơ chơi đơn và tài khoản, chưa xác minh từng người ngoài đời.
- Trước khi phát hành, áp dụng các migration D1 còn thiếu đến `0006_vietnam_circuits.sql`, cập nhật Worker rồi build và phát hành web. Nếu thiếu API mới, nút chia sẻ cung cấp liên kết chung và thông báo không có thưởng. Khi đổi tên miền, đặt `VITE_APEX_PUBLIC_URL` cho đường dẫn mời và sửa URL ảnh xem trước trong `index.html`. Dùng `node tools/share-card.mjs` để dựng lại ảnh 1200 × 630.

## Cách chơi

1. Mở game ở hai trình duyệt hoặc thiết bị, dùng hai tài khoản khác nhau. Chọn xe trong **Garage** trước khi bấm **Trực tuyến**.
2. Đăng ký với email và mật khẩu riêng 8–128 ký tự. Nếu mở từ **Trực tuyến**, đăng ký hoặc đăng nhập thành công sẽ đưa bạn vào màn hình chọn phòng. Khi mở lại **Trực tuyến** trên cùng trình duyệt và tên miền, game khôi phục phiên tối đa 30 ngày bằng cookie HttpOnly. Các tab cùng hồ sơ dùng chung tài khoản. Dùng **Đăng xuất** để hủy phiên trên máy chủ, nhất là khi chơi trên máy dùng chung. Nếu xóa cookie, dùng cửa sổ riêng tư mới hoặc phiên hết hạn thì cần đăng nhập lại.
3. Chủ phòng chọn **Tạo phòng**, nhập tên tay đua, chọn một trong 11 chặng, 1–3 vòng và mật khẩu phòng nếu muốn. Phòng không có mật khẩu sẽ công khai tên tay đua của chủ phòng, ID, chặng, số vòng và số người trong mục Join. Đặt mật khẩu để ẩn phòng. Chia sẻ liên kết phòng hoặc ID 8 ký tự với bạn bè. Liên kết chỉ điền sẵn ID, người chơi vẫn cần đăng nhập và tự nhập mật khẩu của phòng riêng. Chỉ chia sẻ mật khẩu phòng.
4. Những người còn lại chọn **Join** rồi bấm **Vào** ở một trong tối đa ba phòng còn chỗ. Danh sách tự cập nhật mỗi 10 giây khi tab đang hiển thị hoặc khi bấm **Làm mới**. Bạn cũng có thể nhập ID và mật khẩu nếu có. Khi có 2–4 người, chủ phòng bấm **Bắt đầu đua**. Đợi các máy tải xong và đếm ngược. Dùng W hoặc ↑ để tăng ga.
5. **Esc** mở lựa chọn rời cuộc đua. Đồng hồ vẫn chạy. Khi về đích, bảng kết quả cập nhật theo thời gian máy chủ nhận thông báo. Chọn **Về garage** và tạo phòng mới để đua lại.

## Lưu hồ sơ

Khi đăng nhập, game tải tên tay đua, xe đang chọn, ngoại hình, CR, số trận đơn, xe đã mua, nâng cấp, nhiệm vụ và thành tích vòng từ D1. Khi chưa có dữ liệu trên D1, tài khoản đầu tiên được nhập tiến độ khách của trình duyệt này. Hãy mở game trên thiết bị đang giữ bản lưu trước khi đăng nhập trên thiết bị mới. Dữ liệu khách vẫn tách riêng sau khi đăng xuất. Thiết lập âm thanh và đồ họa thuộc từng máy.

Mở **Cài đặt** để xem trạng thái đồng bộ. Bản lưu chờ gửi có thể được gửi lại khi có mạng. Khi hai máy cùng thay đổi tiến độ, D1 chỉ nhận phiên bản khớp và giữ bản đã đồng bộ trước. Hãy tải lại trang khi nhận thông báo xung đột. Các bản lưu không tự gộp.

## Triển khai lại từ Windows

Trong PowerShell, dùng Node.js 24. Chạy từ thư mục có [vercel.json](vercel.json) và [wrangler.jsonc](wrangler.jsonc). Nếu Node trên máy này báo lỗi xác minh chứng chỉ Cloudflare, dùng kho chứng chỉ Windows như bên dưới.

```powershell
Set-Location D:\apexrush
$env:NODE_USE_SYSTEM_CA="1"
npm.cmd ci
npm.cmd test
npm.cmd run build
```

### Backend Cloudflare

Đăng nhập bằng `npx.cmd wrangler login` nếu chưa có phiên. Kiểm tra bằng `npx.cmd wrangler whoami`. Dùng đúng tài khoản đang sở hữu D1 và Worker. Khi có migration mới, sao lưu dữ liệu và chạy `npm.cmd run cf:migrate` trước khi triển khai code cần schema mới. Chạy `npm.cmd run cf:deploy` để cập nhật Worker.

Nếu triển khai trên một tài khoản khác, tạo database bằng `npx.cmd wrangler d1 create apexrush --location apac`, thay `database_id` trong cấu hình, giữ tên binding `DB` rồi chạy hai lệnh migrate và deploy. Xem [hướng dẫn D1](https://developers.cloudflare.com/d1/get-started/). Khi đổi URL Worker, cập nhật `VITE_APEX_API_URL`, đích chuyển tiếp trong `vercel.json` và URL mặc định trong `tools/play.mjs`.

### Giao diện Vercel

- **Dự án đã liên kết** — Bản hiện tại được đẩy trực tiếp bằng Vercel CLI. Chưa kết nối tự động với GitHub. Để cập nhật, chạy `npx.cmd vercel@latest --prod --scope doi96` từ thư mục gốc. Nếu cần đăng nhập lại, chạy `npx.cmd vercel@latest login`. Kiểm tra đúng team và tên dự án trước khi xác nhận.
- **Máy mới** — dùng `npx.cmd vercel@latest link` và chọn dự án đã có. Thư mục `.vercel` chỉ dùng trên máy. Có thể liên kết GitHub để Vercel tự build sau khi đẩy mã nguồn mới lên nhánh production. Xem [triển khai qua Git](https://vercel.com/docs/deployments/git).
- **Thiết lập dự án** — chọn Vite, gốc kho mã nguồn, Node.js 24.x, cài bằng `npm ci`, build bằng `npm run build`, thư mục đầu ra `dist`. Vercel cần đúng một biến công khai cho môi trường Production.

```dotenv
VITE_APEX_API_URL=https://apexrush-api.thanhdoi-it96.workers.dev
```

Giá trị không chứa `/api` ở cuối. Khi đổi biến, tạo deployment mới vì [Vite đưa giá trị vào mã khi build](https://vite.dev/guide/env-and-mode). Không đưa token Cloudflare, mật khẩu hay khóa đăng nhập vào biến `VITE_`. D1 và Durable Objects được truy cập qua bindings bên trong Worker.

- **Đổi tên miền** — thêm origin đầy đủ, ví dụ `https://game.example.com`, vào chuỗi `vars.ALLOWED_ORIGINS` trong `wrangler.jsonc`. Phân cách bằng dấu phẩy, không có đường dẫn hay dấu gạch chéo cuối. Chạy `npm.cmd run cf:deploy`. Chỉ thêm domain bạn kiểm soát. Mỗi domain Vercel Preview cần được cho phép riêng nếu muốn chơi Multiple trên bản thử.

## Chạy và kiểm tra trên máy

- Bản dựng có sẵn chạy bằng **Play Apex Rush.cmd** ở cổng 5189. Trên Windows, launcher bật kho chứng chỉ hệ thống cho Node. Khi phát triển trên máy này, đặt `$env:NODE_USE_SYSTEM_CA="1"` trong PowerShell, sau đó chạy `npm.cmd run dev` ở http://127.0.0.1:5188/. Dùng giá trị trong [.env.example](.env.example) cho `.env.local` để kết nối Cloudflare thật. Không commit `.env.local`.
- Nếu muốn phát triển với database tách biệt, chạy `npm.cmd run cf:local` để tạo bảng cục bộ, rồi `npm.cmd run cf:dev`. Trong cửa sổ PowerShell khác chạy `$env:VITE_APEX_API_URL="http://127.0.0.1:8787"` rồi `npm.cmd run dev`. Không dùng cờ `--remote` khi thử nghiệm dữ liệu cục bộ.
- `npm.cmd test` kiểm tra mô phỏng, tài khoản và luật phòng. `node tools/online-check.mjs` dùng hai phiên Edge và Worker cục bộ với D1 tạm thời. Bài thử đặt xe gần vạch đích để kiểm tra kết quả nhanh.
- Nếu Multiple không hoạt động, kiểm tra biến build, domain thực tế trong thanh địa chỉ, danh sách origin và quyền kết nối WebSocket. Kiểm tra Worker Logs và [giới hạn Workers](https://developers.cloudflare.com/workers/platform/limits/) khi tăng lượng người chơi. Đăng ký và kiểm tra mật khẩu tốn CPU hơn các yêu cầu thông thường.

## Giới hạn

- Email hiện dùng làm tên đăng nhập. Chưa có xác minh chủ sở hữu hộp thư và chưa có khôi phục mật khẩu. Không dùng email tài khoản để xác nhận danh tính thật. Mật khẩu được băm bằng scrypt kèm salt riêng. D1 chỉ lưu bản băm của token phiên.
- Sảnh tồn tại tối đa 30 phút, thời gian chờ tải tối đa 2 phút, cuộc đua tối đa 20 phút. Rời lâu hơn 45 giây ở sảnh hoặc 60 giây trong trận có thể mất chỗ. Tải lại trang không tự khôi phục cuộc đua.
- Multiple không có bot, va chạm hoặc núp gió giữa xe. Không áp dụng nâng cấp hiệu năng, không cộng thưởng chơi đơn. Worker kiểm tra quyền dùng xe và đối chiếu số dư với tiền mua xe, nâng cấp và khoảng thưởng theo số trận. Kết quả đua đơn vẫn do máy người chơi tính. Trò chơi dành cho đua giao hữu. Độ trễ mạng ảnh hưởng kết quả và máy chủ chưa xác minh toàn bộ hành trình.

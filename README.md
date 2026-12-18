# APEX RUSH

Game đua arcade góc nhìn thứ ba cho PC. Đua nhanh với năm đối thủ AI hoặc chọn **Multiple** để đua trực tuyến với 2–4 người. Mỗi đường có hai lối tắt, một nhánh nạp nitro, hai dốc nhảy, các mốc cứu xe và bản đồ nhỏ. Chọn 1–3 vòng và ba độ khó trong phần cài đặt. Thành tích vòng nhanh nhất, xe, tùy chỉnh và thiết lập được lưu trên trình duyệt theo địa chỉ truy cập.

## Multiple và Vercel

Xem [hướng dẫn triển khai Vercel, Cloudflare D1 và đăng nhập](DEPLOY.md). Chọn **Multiple → Tạo phòng** hoặc **Multiple → Join**. Đăng nhập bằng email để chơi online. Game ghi nhớ đăng nhập trên cùng trình duyệt tối đa 30 ngày. Chủ phòng chọn đường đua và số vòng. **Join** hiển thị tối đa ba phòng công khai còn chỗ, cập nhật mỗi 10 giây. Bấm **Vào** để tham gia ngay. Nếu muốn đua riêng, đặt mật khẩu rồi gửi ID phòng và mật khẩu cho bạn bè. Chế độ online đua không va chạm giữa các xe, tách riêng khỏi phần thưởng và nâng cấp chơi đơn.

## Chơi trên Windows

Mở **Play Apex Rush.cmd** trong thư mục dự án. Bản dựng có sẵn trong `dist`, chỉ cần Node.js và trình duyệt hỗ trợ WebGPU hoặc WebGL 2. Cửa sổ dòng lệnh hiển thị địa chỉ máy chủ cục bộ và phải mở trong lúc chơi. Cổng mặc định là 5189. Nếu cổng đang bận, launcher sẽ chọn cổng trống. Dùng Ctrl+C để dừng. Chơi đơn không cần mạng hay Blender. Multiple kết nối tới Cloudflare Worker và D1. Dùng đúng cổng 5188 hoặc 5189 theo danh sách địa chỉ được phép trong `wrangler.jsonc`.

| Phím | Tác dụng |
|---|---|
| W / ↑ | Giữ ga |
| S / ↓ | Phanh |
| A D / ← → | Lái, đổi làn, chọn lối tắt |
| Space + hướng lái | Drift khi có tốc độ |
| Shift hoặc N | Nitro |
| C | Đổi giữa ba góc máy |
| R | Quay về mốc vừa qua |
| Esc | Tạm dừng hoặc tiếp tục |
| M | Bật hoặc tắt âm khi đua |

Trong garage, kéo để xem quanh xe. Chọn thân xe, màu, lớp sơn, kiểu mâm và kẹp phanh, tem, cánh gió và màu nitro. Kestrel GT có cánh gió cố định. Xe có trợ lái theo hướng đường. Giữ ga vẫn cần chọn làn, phanh và xử lý lực trượt ở cua để giữ tốc độ. Bám đuôi, drift và đáp đất giúp nạp nitro. Lái về mép có biển **CUT** trước điểm chia làn. Dốc xanh ngọc có ký hiệu 360° cho phép lộn vòng ở tốc độ trên 112 km/h. Cọc tiêu chỉ là vật trang trí có thể bị hất văng.

Chọn **Vesper R9** và nhấn **Mở khoang V10** để xem cụm động cơ. Kéo để xoay góc nhìn. Khi đua, đường xanh vàng có biển **CUT** ngắn hơn đường chính. Nhánh xanh ngọc có biển **NITRO** dài hơn, có nhiều khúc chuyển hướng và nạp thêm 21,5% dung lượng bình mỗi giây. Đồng hồ trên tốc độ hiển thị số và vòng tua. Flux E6 dùng một tỉ số truyền.

Mức **Cân bằng** và **Chi tiết cao** bật hậu kỳ HDR, bóng tiếp xúc, nhiễu nhiệt, ánh đèn pha và tán xạ khí quyển theo độ sâu. Chọn **Hiệu năng** nếu GPU bị quá tải. Mục **Máu khi va đập** điều khiển hiệu ứng ở mép màn hình khi va mạnh, mặc định bật. Trò chơi nhập thiết lập và xe bản 1 khi dùng cùng địa chỉ. Kỷ lục cũ được lưu riêng do đường đua đã thay đổi.

## Tám chặng

| Chặng | Chiều dài một vòng | Điểm dễ nhận biết |
|---|---:|---|
| Tokyo Neon City | 3,15 km | Mưa, neon, hầm, cao tốc nhiều tầng |
| Nevada Desert | 3,60 km | Sa thạch, turbine và cầu giàn |
| Iceland Frozen Wilderness | 3,83 km | Băng, tuyết, cực quang và hồ |
| Venice Historic City | 2,40 km | Cầu vòm, phố cổ và kênh nước |
| Orbital Launch Facility | 3,83 km | Bệ phóng, tên lửa, hơi nước và đường ống |
| Dubai Luxury Metropolis | 4,68 km | Cao ốc kính, đại lộ và cát bụi |
| Riviera Mediterranean Coast | 3,44 km | Biển, thuyền, hải đăng và đường hầm |
| Alpine Mountain Pass | 4,28 km | Rừng thông, thác, cầu và chênh cao khoảng 116 m |

## Phát triển và tái tạo

- Dùng Node.js với `npm ci`, `npm run dev`, `npm test` và `npm run build`. Dev server mặc định ở http://127.0.0.1:5188/. Bản dựng đã thử bằng Node 26 trên Windows.
- `src/tracks.js` chứa các điểm khống chế của tám đường cong riêng biệt. `src/race.js` và `src/vehicleDynamics.js` mô phỏng theo quãng đường và độ lệch ngang với bước 1/120 giây. `src/cars.js` và `src/vehicleRig.js` sinh lưới xe và mô-đun động. `src/road.js`, `world*.js`, `geology.js`, `trees.js` và `trackLife.js` tạo môi trường. `sky.js` có hàm WGSL và GLSL riêng. `audio.js` tổng hợp âm thanh bằng Web Audio.
- Xe, cảnh, vật liệu, bản đồ bề mặt và âm thanh được tạo bằng mã của dự án. Không tải mô hình xe, bản đồ, ảnh nền hay bản ghi âm từ bên ngoài. Three.js cung cấp renderer và các thành phần PBR. Xem giấy phép trong `THREE-LICENSE.txt`.
- Dùng `blender -b --factory-startup --python-exit-code 1 -P tools/powertrain.py` trong thư mục dự án để tạo lại `tools/vesper-v10.blend` và `public/vesper.glb`. Lệnh ghi lại hai tệp này. Chạy `npm run build` sau khi thay mô hình.
- Cổng thời gian được tạo từ `tools/gantry.py`. Có thể chạy bằng Blender ở thư mục gốc dự án với `blender -b -P tools/gantry.py`. Bản thư viện đối tượng là `tools/timing-gate.blend`. Đèn đường do Forma tạo với `npx forma eval --strict --scene --out public/light.glb tools/light.forma`.
- MCP đã cấu hình trên máy phát triển bằng uvx và add-on Blender. Mở Blender 5.2.5 nếu cần thao tác, kiểm tra tab MCP for Blender trong thanh bên N. Máy chủ nghe trên localhost cổng 9876 và có khả năng chạy Python. Chỉ dùng với client tin cậy. `tools/blender-mcp.mjs` là client tái xuất cổng khi có Blender mở và không chạy đồng thời client MCP khác. Tác vụ này thêm hình học vào cảnh đang mở. Dùng cảnh riêng, không lưu đè công việc khác.
- Chạy `node tools/play.mjs` ở cổng 5189 trước khi chạy `node tools/lap.mjs` và `node tools/options.mjs`. Với `node tools/review.mjs all` hoặc `node tools/review.mjs gl`, đặt biến môi trường APEX_URL thành http://127.0.0.1:5189/ để thử bản build. Chạy `node tools/sheet.mjs` sau review để tổng hợp các ảnh. Playwright dùng Edge đã cài trên máy. Tham số `?qa` bật giao diện đo, `?gl` ép WebGL 2.

## Kiểm tra bản 2.0

Sau khi dựng game và chạy các bài kiểm tra, dùng `node tools/package-windows.mjs` trên Windows có tar.exe để đóng gói kèm bằng chứng và so sánh SHA-256 từng tệp. Nếu đã có gói cùng tên, truyền tên mới như `node tools/package-windows.mjs ApexRush-2.0-local.zip`.

Xem [garage](evidence/garage.jpg), [khoang V10](evidence/engine.jpg), [tám chặng](evidence/tracks.jpg), [dốc nhảy](evidence/ramps.jpg), [nhánh nitro](evidence/charge.jpg), [đường hầm](evidence/tunnel.jpg), [nhào lộn](evidence/stunt.jpg) và [vòng đua Tokyo](evidence/live.jpg).

- `npm test` kiểm tra mô phỏng, `node tools/vehicle-v2-check.mjs` kiểm tra chuyển động bánh, biến dạng và phục hồi lưới của bảy mẫu xe ở hai mức chi tiết.
- Chạy dev server trước `node tools/audio-check.mjs`. Bài đo [tín hiệu](evidence/audio-v2.json) cần các mô-đun nguồn ở cổng 5188.
- Với máy chủ bản dựng 5189, dùng `node tools/features.mjs` để kiểm tra [các tình huống riêng](evidence/features.json). Bài này chủ động đặt xe tại các điểm kiểm tra và tạo va chạm thử. `node tools/options.mjs` kiểm tra [thiết lập](evidence/options.json). `node tools/lap.mjs` chạy [một vòng liên tục](evidence/lap.json) với phím mô phỏng.
- Bài review tám chặng lấy mẫu ngắn ở lưới xuất phát, dịch xe tới dốc bằng API kiểm thử rồi tăng tốc mô phỏng tới bảng kết quả. Không suy ra tốc độ cả vòng từ các mẫu này. Thêm `?gl` vào địa chỉ chơi để ép WebGL 2.

Chế độ Đua nhanh có năm bot và trợ lái bám tuyến. Máy tính giải chuyển động hệ treo bốn góc và biến dạng cục bộ theo vùng va chạm, chưa mô phỏng phá hủy kết cấu. Cảnh tạo từ các mô-đun, đối thủ dùng lưới giảm chi tiết. Phản xạ dựa trên bản đồ môi trường và mặt phẳng cục bộ. Sương dùng xấp xỉ tán xạ đơn. Chưa có đánh giá độc lập về độ chân thực như ảnh, chất lượng AAA hoặc hiệu năng trên thiết bị khác.

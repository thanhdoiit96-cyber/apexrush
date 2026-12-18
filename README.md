# APEX RUSH

Game đua arcade góc nhìn thứ ba cho PC. Đua nhanh với năm đối thủ AI hoặc chọn **Multiple** để đua trực tuyến với 2–4 người. Mỗi đường có hai lối tắt, một nhánh nạp nitro, hai dốc nhảy, các mốc cứu xe và bản đồ nhỏ. Chọn 1–3 vòng và ba độ khó trong phần cài đặt. Thành tích vòng nhanh nhất, xe, tùy chỉnh và thiết lập được lưu trên trình duyệt theo địa chỉ truy cập.

## Xem chi tiết xe

Trong **Garage**, chọn **Đầu xe**, **Toàn xe** hoặc **Đuôi xe** rồi kéo chuột trên xe để đổi góc nhìn. [So sánh 13 mẫu xe](evidence/detail/compare.html) cho phép kéo vạch phân cách giữa ảnh trước và sau. Trang này dùng các ảnh trong hai thư mục bên cạnh, mở trực tiếp sau khi giải nén gói Windows.

- **Chi tiết cao** giữ độ phân giải cố định theo màn hình, tăng số mẫu sương và bóng che tiếp xúc. **Cân bằng** điều chỉnh độ phân giải cảnh đua từ 72% đến 100% khi cần. Chữ và bảng điều khiển vẫn ở độ phân giải gốc.
- **Hiệu năng** bỏ qua lớp hậu kỳ thể tích và bóng động. Xe đối thủ dùng mô hình rút gọn ở cả ba mức.
- Các mốc trên [màn hình tải](evidence/detail/launch.jpg) tương ứng với từng bước chuẩn bị xe, cảnh, đường đua và khung hình đầu tiên. Phần trăm biểu thị tiến độ theo bước.
- Chạy `node tools/fleet/inspection.mjs` để chụp lại 26 ảnh cận cảnh và tạo trang so sánh. Bộ ảnh gốc nằm trong `evidence/detail/before`.

## Bộ xe mới trong Garage

Garage có 13 xe. Chọn xe số 09–13 để lái ngay. Mỗi xe mới ghi nhớ ngoại hình riêng trên trình duyệt. [Thư viện ảnh ngoại tuyến](evidence/fleet/Apex-Rush.html) có bảng thiết kế, 9 góc chụp từ mô hình 3D, garage và đường đua cho từng xe.

| Xe | Đặc điểm | Tệp Blender |
|---|---|---|
| 09 · AUREX V12 R | Cam đồng, khoang V12 dưới kính, mâm trước 20 và sau 21 inch | [aurex.blend](tools/fleet/aurex.blend) |
| 10 · VORTEX X9 | Mở cửa cánh bướm trong garage, cánh gió tự động, ba ống xả giữa | [vortex.blend](tools/fleet/vortex.blend) |
| 11 · FERRON GT8 | Đỏ ngọc trai, mâm vàng năm chấu, hai ống xả đặt cao | [ferron.blend](tools/fleet/ferron.blend) |
| 12 · KAIRO R34X | Nắp carbon, khung chống lật, ốp vòm bánh tháo được | [kairo.blend](tools/fleet/kairo.blend) |
| 13 · ZENITH E-X | Xe điện một cấp, mui kính, đèn hậu liền dải, không có ống xả | [zenith.blend](tools/fleet/zenith.blend) |

[Thông số xe](src/fleet.json) dùng đơn vị mét. Các chỉ số tốc độ, tăng tốc và độ bám là giá trị cân bằng trong game. Năm xe dùng hệ treo, vật liệu sơn, hiệu ứng va chạm và âm thanh tổng hợp của Apex Rush. Mâm của từng xe mới có ba lựa chọn hoàn thiện bề mặt. Bảng thiết kế và mô hình 3D có thể khác nhau ở các chi tiết như khe gió, cản và nội thất.

Từ thư mục gốc, chạy `blender -b --factory-startup --python-exit-code 1 -P tools/fleet/build.py` với Blender 5.3 để tạo lại năm tệp trong `tools/fleet` và hai mức chi tiết GLB mỗi xe trong `public/fleet`. Lệnh này ghi lại các tệp cùng tên. Sau đó chạy `node tools/vehicle-v2-check.mjs` và `npm run build`. Dùng `node tools/fleet/windows.mjs` sau khi có thư viện ảnh để kiểm tra bản Windows với Edge.

Khi máy chủ phát triển chạy ở cổng 5188, dùng `node tools/fleet/review.mjs all`, `node tools/fleet/review.mjs race` và `node tools/fleet/review.mjs race gl`. Chạy `node tools/fleet/gallery.mjs` để ghép ảnh chụp và năm bảng thiết kế `evidence/fleet/*-design.png` vào một tệp HTML. Ảnh chụp đường đua chỉ kiểm tra giai đoạn xuất phát.

## Multiple và Vercel

Khi phát hành bộ xe mới, áp dụng [migration D1 0003](cloudflare/migrations/0003_fleet.sql) trước khi đưa Worker và bản giao diện mới lên máy chủ. Bảng kết quả cũ chỉ chấp nhận mã xe 0–7. Migration giữ lại kết quả cũ và cho phép mã xe đến 12.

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

- `npm test` kiểm tra mô phỏng, `node tools/vehicle-v2-check.mjs` kiểm tra chuyển động bánh, biến dạng và phục hồi lưới của 13 mẫu xe ở hai mức chi tiết.
- Chạy dev server trước `node tools/audio-check.mjs`. Bài đo [tín hiệu](evidence/audio-v2.json) cần các mô-đun nguồn ở cổng 5188.
- Với máy chủ bản dựng 5189, dùng `node tools/features.mjs` để kiểm tra [các tình huống riêng](evidence/features.json). Bài này chủ động đặt xe tại các điểm kiểm tra và tạo va chạm thử. `node tools/options.mjs` kiểm tra [thiết lập](evidence/options.json). `node tools/lap.mjs` chạy [một vòng liên tục](evidence/lap.json) với phím mô phỏng.
- Bài review tám chặng lấy mẫu ngắn ở lưới xuất phát, dịch xe tới dốc bằng API kiểm thử rồi tăng tốc mô phỏng tới bảng kết quả. Không suy ra tốc độ cả vòng từ các mẫu này. Thêm `?gl` vào địa chỉ chơi để ép WebGL 2.

Chế độ Đua nhanh có năm bot và trợ lái bám tuyến. Máy tính giải chuyển động hệ treo bốn góc và biến dạng cục bộ theo vùng va chạm, chưa mô phỏng phá hủy kết cấu. Cảnh tạo từ các mô-đun, đối thủ dùng lưới giảm chi tiết. Phản xạ dựa trên bản đồ môi trường và mặt phẳng cục bộ. Sương dùng xấp xỉ tán xạ đơn. Chưa có đánh giá độc lập về độ chân thực như ảnh, chất lượng AAA hoặc hiệu năng trên thiết bị khác.

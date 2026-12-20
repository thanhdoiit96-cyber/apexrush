# APEX RUSH

Game đua arcade cho PC. Đua nhanh với năm đối thủ AI hoặc chọn **Multiple** để đua trực tuyến với 2–4 người. Mỗi đường có sáu lối tắt, hai nhánh nạp nitro, bốn dốc nhảy, các mốc cứu xe và bản đồ nhỏ. Mặc định đua hai vòng. Có thể chọn 1–3 vòng và ba độ khó trong phần cài đặt. Đăng nhập trong **Multiple** để đồng bộ hồ sơ với Cloudflare D1. Khi chơi khách, tiến độ nằm trong trình duyệt theo địa chỉ truy cập.

## Thành tựu và chỉ số xe

Mở nút hình cúp trong **Garage** hoặc **Nhiệm vụ** để xem 12 thành tựu. Game dùng số cuộc đua đơn đã hoàn tất, dấu nhiệm vụ trên 8 đường đua, xe đã sở hữu và cấp nâng cấp của từng xe. Thành tựu ghi nhận cả tiến độ cũ. Huy hiệu không thay đổi tiền thưởng CR.

Trong garage, thanh xanh biểu thị điểm cơ bản. Phần màu vàng là điểm tăng nhờ nâng cấp, đã tính vào điểm tổng. Tốc độ km/h là giới hạn theo cấu hình động cơ trong game trước khi dùng nitro.

Ở góc nhìn mặc định, camera hướng vào tay đua khi bắt đầu đếm ngược rồi chuyển về sau xe trước lúc xuất phát. Bật chế độ giảm chuyển động của hệ thống để bỏ qua góc quay này. Trên Model X và VF 9, nhấn **C** để chuyển qua các góc nhìn đến khoang lái.

## Xem chi tiết xe

Ở **Đua nhanh**, bấm ảnh để xem cả tám đường đua hoặc chọn một vạch dưới ảnh để chuyển thẳng đến chặng đó. Bấm vào tên xe ở góc dưới bên trái để vào **Garage**. Dùng nút bốn góc ở bên phải để ẩn menu, kéo ngang để xoay xe, rồi bấm lại nút đó hoặc nhấn **Esc** để trở về. Các vũng nước trên nền bê tông phản chiếu xe và đèn theo góc nhìn.

Ảnh chọn đường đua nằm trong `public/circuits`. Khi thay đổi cảnh quan, chạy `node tools/track-posters.mjs` để chụp lại từ game bằng Edge.

Trong **Garage**, chọn **Đầu xe**, **Toàn xe** hoặc **Đuôi xe** rồi kéo chuột trên xe để đổi góc nhìn.

- **Chi tiết cao** giữ độ phân giải cố định theo màn hình, tăng số mẫu sương và bóng che tiếp xúc. **Cân bằng** điều chỉnh độ phân giải cảnh đua từ 72% đến 100% khi cần. Chữ và bảng điều khiển vẫn ở độ phân giải gốc.
- **Hiệu năng** bỏ qua lớp hậu kỳ thể tích và bóng động. Xe đối thủ dùng mô hình rút gọn ở cả ba mức.
- Các mốc trên màn hình tải tương ứng với từng bước chuẩn bị xe, cảnh, đường đua và khung hình đầu tiên. Phần trăm biểu thị tiến độ theo bước.
- Để so sánh 13 mẫu xe, chạy `node tools/fleet/inspection.mjs before` trước khi sửa và `node tools/fleet/inspection.mjs` sau khi sửa. Mở `evidence/detail/compare.html` để xem kết quả.

## Ngôn ngữ và đồng hồ đua

Mở **Cài đặt** ở góc trên bên phải, chọn **Tiếng Việt** hoặc **English** và chọn một kiểu **Đồng hồ HUD**. Nhấn **Áp dụng** để lưu trên trình duyệt. Các lựa chọn này dùng chung cho khách và tài khoản trên thiết bị.

- **Đồng hồ kép** hiển thị tốc độ và vòng tua trên hai mặt số riêng. Đây là kiểu mặc định.
- **Đồng hồ đơn** đặt tốc độ và số trong vòng cung tua máy, với ga và nitro bên dưới.
- **Điện tử** có dải đèn tua máy, tốc độ lớn và số đang sử dụng. Xe điện hiển thị D.

Chạy `npm run build` rồi `node tools/hud-check.mjs` trên máy có Edge để kiểm tra các màn hình, đổi ngôn ngữ và lái thử hai kiểu mới. Dùng bản build không cấu hình máy chủ trực tuyến cho bài kiểm tra này.

## Bộ xe mới trong Garage

Người chơi mới bắt đầu với Nissan Z Proto và Dodge Challenger SRT Demon. 22 xe còn lại có giá từ 18.000 đến 300.000 CR. Kiếm CR bằng cách hoàn thành chặng và nhiệm vụ trong Đua nhanh. Chọn xe chưa sở hữu để thấy **Mở khóa xe** và giá ngay tại vị trí **Bắt đầu đua**. Bấm nút hoặc nhấn Enter để xem số dư, số còn thiếu hoặc số dư sau giao dịch. Chỉ khi xác nhận mua, game mới trừ tiền. Bản lưu cũ giữ xe đã sở hữu và các nâng cấp.

Mỗi xe có ba cấp cho từng hạng mục. Mức tăng tính theo chỉ số gốc và chỉ áp dụng khi đua đơn. [Bảng giá trong game](src/career.js) dùng chung cho giao diện và máy chủ.

| Nâng cấp | Mỗi cấp | Cấp 1 | Cấp 2 | Cấp 3 |
|---|---|---:|---:|---:|
| Động cơ | Tăng tốc +6%, tốc độ tối đa +4% | 1.200 CR | 3.600 CR | 9.600 CR |
| Lốp và hệ treo | Độ bám +5% | 900 CR | 2.700 CR | 7.200 CR |
| Bình nitro | Lực đẩy +8%, tiêu hao −6% | 1.000 CR | 3.000 CR | 8.000 CR |

Lux A2.0, VF 3 Plus, Tesla Model X và VF 9 dùng [model từ Sketchfab](MODERN-CARS.md). Hai SUV ở ô 15 và 16 dùng khoang lái V-Line của game được điều chỉnh theo thân xe mới. Trong Garage, nhấn **ⓘ** bên cạnh **Chọn xe** để xem tác giả, giấy phép và nguồn model. Mỗi mẫu có hai mức chi tiết GLB. Three.js dựng hệ treo, trục lái, bánh quay và sơn theo điều kiện đường đua. Chỉ số vận hành được chỉnh cho game.

Với Lux A2.0, Model X và VF 9, bấm **Xem nội thất** trong Garage rồi kéo ngang để nhìn quanh. Bấm **Xem ngoại thất** để quay lại bảng tùy chỉnh. Trên Model X và VF 9 khi đua, từ camera mặc định, nhấn **C** ba lần để vào góc nhìn người lái và thêm một lần để quay lại. Trên màn hình rộng từ 5:3, màn hình trung tâm thay đồng hồ và bản đồ nổi. Gương dùng phản chiếu môi trường tĩnh.

Xem [hướng dẫn dựng bộ ảnh concept V-Line](tools/fleet/V-Line.md). Bản VF 3 Plus chỉ có ngoại thất.

| Xe | Giá | Đặc điểm trong game |
|---|---:|---|
| Lux A2.0 | 22.000 CR | Sedan tăng áp, sơn đỏ ngọc trai, hộp số 8 cấp |
| VF 3 Plus 2026 | 18.000 CR | SUV điện nhỏ gọn, nóc đen, một cấp số |
| [Tesla Model X](https://sketchfab.com/3d-models/tesla-model-x-6a5469a1b776431cb1e1e17a72a2c4f5) | 52.000 CR | SUV điện 5 chỗ, sơn xanh kim loại, thay VF 8 |
| [VF 9](https://vinfastauto.com/vn_vi/cau-hoi-thuong-gap/cau-hoi-xe-o-to/san-pham/vf-9) | 32.000 CR | Trục cơ sở dài, thân nặng, cần vào cua sớm hơn |

Chạy `node tools/fleet/vinfast.mjs` để chụp năm góc mỗi xe và tạo ảnh so sánh trong `evidence/fleet/VinFast.jpg`.

**Ô 17** dùng [Porsche 911 GT3 đời 2022 của Ddiaz Design](MODERN-CARS.md). Khi đua, đèn hậu tăng sáng theo lực phanh và ánh sáng trong hầm. Hai nguồn sáng sau xe người chơi chiếu lên đường và các bề mặt gần xe. Đường mưa và băng có thêm vệt phản chiếu theo góc nhìn.

**Nhạc lúc tải** luân phiên giữa *Racing* của Alex-Productions và *Carbon Fiber* của Punch Deck. Vào **Cài đặt → Âm thanh → Nhạc tải game** để chọn bài và nghe thử. Nếu trình duyệt chặn tự phát, chạm **Bật nhạc** trên màn hình tải. Để tạo lại hai đoạn lặp, tải MP3 từ [hai trang nguồn và giấy phép CC BY 3.0](public/music-credits.txt) vào `tools/audio-sources/racing.mp3` và `tools/audio-sources/carbon.mp3`, sau đó chạy `node tools/loading-theme.mjs`.

**Nhóm xe từ ô 09 đến 13** gồm năm xe nhập từ GLB. Xem [danh sách xe và nguồn model](MODERN-CARS.md) để biết cách dựng lại từng xe.

| Xe | Đặc điểm | Nguồn |
|---|---|---|
| 09 · Lamborghini Sián FKP 37 | Xanh ô liu, mâm đồng, động cơ V12 hybrid | [Tiaan.Pretorius, CC BY 4.0](public/modern-cars.txt) |
| 10 · McLaren P1 GTR | Cửa cánh bướm, cánh gió tự động, hai ống xả giữa, giá 300.000 CR | [ALIEEEN, CC BY 4.0](public/modern-cars.txt) |
| 11 · Corvette C8 Stingray | Đỏ ngọc trai, mâm năm chấu, bốn đầu xả, hộp số 8 cấp | [Hyap, CC BY 4.0](public/modern-cars.txt) |
| 12 · Nissan GT-R 2020 | Nắp carbon, tem bạc, cánh gió trước và sau tháo riêng, giá 69.000 CR | [seibold1simon, CC BY 4.0](public/modern-cars.txt) |
| 13 · VinFast Lux A2.0 | Hai đầu xả, nội thất da, kính màu và đèn chữ V | [Dave Love SketchFab, CC BY 4.0](public/modern-cars.txt) |

[Thông số xe](src/fleet.json) dùng đơn vị mét. Các chỉ số tốc độ, tăng tốc và độ bám là giá trị cân bằng trong game. Năm xe dùng hệ treo, vật liệu sơn, hiệu ứng va chạm và âm thanh tổng hợp của Apex Rush. Mâm của từng xe mới có ba lựa chọn hoàn thiện bề mặt. Bảng thiết kế và mô hình 3D có thể khác nhau ở các chi tiết như khe gió, cản và nội thất.

Chạy `node tools/vehicle-v2-check.mjs` để kiểm tra cả hai mức chi tiết và `npm run build` để tạo bản web. Dùng `node tools/fleet/windows.mjs` sau khi có thư viện ảnh để kiểm tra bản Windows với Edge.

Khi máy chủ phát triển chạy ở cổng 5188, dùng `node tools/fleet/review.mjs all`, `node tools/fleet/review.mjs race` và `node tools/fleet/review.mjs race gl`. Chạy `node tools/fleet/gallery.mjs` để ghép ảnh chụp vào một tệp HTML. Ảnh chụp đường đua chỉ kiểm tra giai đoạn xuất phát.

## Multiple và Vercel

Cập nhật D1 qua [0003](cloudflare/migrations/0003_fleet.sql) và [0004](cloudflare/migrations/0004_profiles.sql) trước khi triển khai Worker rồi giao diện. D1 giữ kết quả cũ, chấp nhận mã xe 0–15 và lưu hồ sơ từng tài khoản.

Xem [hướng dẫn triển khai Vercel, Cloudflare D1 và đăng nhập](DEPLOY.md). Chọn **Multiple → Tạo phòng** hoặc **Multiple → Join**. Đăng nhập bằng email để chơi online. Game ghi nhớ đăng nhập trên cùng trình duyệt tối đa 30 ngày. Chủ phòng chọn đường đua và số vòng. **Join** hiển thị tối đa ba phòng công khai còn chỗ, cập nhật mỗi 10 giây. Bấm **Vào** để tham gia ngay. Nếu muốn đua riêng, đặt mật khẩu rồi gửi ID phòng và mật khẩu cho bạn bè. Chế độ online đua không va chạm giữa các tay đua, tách riêng khỏi phần thưởng và nâng cấp chơi đơn.

## Chơi trên Windows

Mở **Play Apex Rush.cmd** trong thư mục dự án. Bản dựng có sẵn trong `dist`, chỉ cần Node.js và trình duyệt hỗ trợ WebGPU hoặc WebGL 2. Cửa sổ dòng lệnh hiển thị địa chỉ máy chủ cục bộ và phải mở trong lúc chơi. Cổng mặc định là 5189. Nếu cổng đang bận, launcher sẽ chọn cổng trống. Dùng Ctrl+C để dừng. Chơi đơn không cần mạng hay Blender. Multiple kết nối tới Cloudflare Worker và D1. Dùng đúng cổng 5188 hoặc 5189 theo danh sách địa chỉ được phép trong `wrangler.jsonc`.

| Phím | Tác dụng |
|---|---|
| W / ↑ | Tăng ga, nhả nhanh theo gợi ý để lên số mượt |
| S / ↓ | Phanh |
| A D / ← → | Lái, đổi làn, chọn lối tắt |
| Space + hướng lái | Drift khi có tốc độ |
| Shift hoặc N | Nitro |
| C | Đổi giữa ba góc máy |
| R | Quay về mốc vừa qua |
| Esc | Tạm dừng hoặc tiếp tục |
| M | Bật hoặc tắt âm khi đua |

Trong garage, kéo để xem quanh xe. Chọn thân xe, màu, lớp sơn, kiểu mâm và kẹp phanh, tem, cánh gió và màu nitro. Nhấn **G**, bấm tên xe ở chân màn hình hoặc bấm **Chọn xe** trong Garage để mở bảng ảnh. Tìm theo tên, số ô hoặc lọc **Đã sở hữu**. Nhấn Esc để đóng.

Dodge Challenger SRT Demon thay Forge 440 ở ô 03, Koenigsegg Gemera thay Lyra X ở ô 06 (195.000 CR), Tesla Roadster Concept thay Flux E6 ở ô 07 (132.000 CR). Người chơi giữ màu sơn, nâng cấp và quyền sở hữu của từng ô. Xem [nguồn model và thay đổi](MODERN-CARS.md).

Toyota GR Supra thay Sirocco V ở ô 04 với giá 36.000 CR. Trong mục **Ngoại hình**, bật hoặc tắt riêng tem trụ C và cánh gió carbon. Aston Martin Valkyrie ở ô 05 thay Kestrel GT và có giá mở khóa 265.000 CR.

Trong lúc đếm ngược, nhấp **W** hoặc **↑** để đưa kim vào vạch xanh khi xuất phát. Với xe xăng, vùng này nằm khoảng 2.700–3.600 vòng/phút. Với xe điện, nhìn vạch xanh trên cung ga. Khi thấy **NHẢ GA**, nhả phím trong khoảng 0,1–0,15 giây rồi vào ga lại. Hộp số vẫn tự chuyển nếu giữ ga, nhưng xe dễ trượt bánh khi đề-pa và mất lực kéo lâu hơn lúc lên số.

Khi nhả phím lái, xe vẫn trượt ngang theo quán tính. Nhả ga hoặc phanh trước cua, đánh lái sớm và trả lái dần khi ra khỏi cua. Lốp mất bám sớm hơn khi vừa tăng tốc vừa đổi hướng, đặc biệt trên đường ướt và mặt băng. Ở lối tắt, người lái cần chủ động giữ xe trong làn. Giữ ga vẫn cần chọn làn, phanh và xử lý lực trượt ở cua để giữ tốc độ. Bám đuôi, drift và đáp đất giúp nạp nitro. Lái về mép có biển **CUT** trước điểm chia làn. Dốc xanh ngọc có ký hiệu 360° cho phép lộn vòng ở tốc độ trên 112 km/h. Cọc tiêu nhẹ có thể bị hất văng.

Biển cảnh báo và rào tạm sọc cam trắng có thể làm xe lệch hướng khi đâm trúng. Rào nặng hơn nên xe mất nhiều tốc độ hơn. Vũng nước chỉ xuất hiện trên đường có mưa ở TP.HCM và Đà Lạt. Khi chỉ một bên bánh lăn qua vũng nước, xe bị kéo về phía đó.

Các đoạn lan can có sọc cam có thể vỡ khi xe đâm mạnh từ bên hông. Trên dốc nhảy, xe có thể bay qua lan can nếu lệch hướng. Sau tai nạn, xe trở lại điểm kiểm tra gần nhất sau 2,4 giây và được bảo vệ trong 1,75 giây. Trong chế độ Multiple, mỗi máy tính riêng trạng thái vật cản và lan can.

Chọn **McLaren Senna** ở ô 01 và nhấn **Xem nội thất** để xem khoang lái. Chọn **Lamborghini Huracán STO** ở ô 08 và nhấn **Mở khoang V10** để xem cụm động cơ minh họa của Apex Rush. Tem STO trên hai cửa có thể bật hoặc tắt trong phần **Ngoại hình**. Kéo để xoay góc nhìn. Khi đua, đường xanh vàng có biển **CUT** ngắn hơn đường chính. Nhánh xanh ngọc có biển **NITRO** dài hơn, có nhiều khúc chuyển hướng và nạp thêm 21,5% dung lượng bình mỗi giây.

Đồng hồ lớn hiển thị tốc độ theo km/h và lượng nitro còn lại. Đồng hồ nhỏ hiển thị vòng tua, số đang gài và mức ga. Các xe điện dùng một tỉ số truyền.

Lửa nitro thay đổi theo kích thước miệng xả, ga, vòng tua và côn. Khi bắt đầu tăng áp, sang số hoặc nhả nitro ở vòng tua cao, xe động cơ đốt trong có thể phát ra tiếng nổ ngắn kèm chớp lửa. Xe điện giữ hiệu ứng ánh sáng và không có tiếng nổ ống xả.

Nhạc về đích có ba giai điệu cho hạng nhất, hạng hai đến ba và các hạng còn lại. Trong chế độ trực tuyến, nhạc tiếp tục phát khi bảng kết quả mở.

Khi xe rời dốc, tiếng động cơ lắng xuống, tiếng gió nổi lên và chuyển động của thân xe, bánh cùng vệt tốc độ chậm lại gần đỉnh cú nhảy. Thời gian, quãng đường, tính điểm và đồng bộ mạng vẫn chạy bình thường. Khi đáp, tiếng chạm đất phụ thuộc tốc độ rơi và khoảng cách giữa hai trục bánh.

Trên cả tám đường đua, xe ngược chiều chạy trên tuyến chính và chuyển làn để tránh dốc nhảy. Khi thấy **⚠ XE NGƯỢC CHIỀU**, hãy nhìn về phía trước và chuyển sang làn trống. Va chạm làm giảm tốc độ và gây hư hại. Xe giao thông không tính vào thứ hạng hay nhiệm vụ phá xe. Mỗi lượt Đua nhanh có dòng xe ngẫu nhiên. Trong **Multiple**, các tay đua dùng chung dòng xe và có thể va chạm với xe giao thông.

Mức **Cân bằng** và **Chi tiết cao** bật hậu kỳ HDR, bóng tiếp xúc, nhiễu nhiệt, ánh đèn pha và tán xạ khí quyển theo độ sâu. Chọn **Hiệu năng** nếu GPU bị quá tải. Mục **Máu khi va đập** điều khiển hiệu ứng ở mép màn hình khi va mạnh, mặc định bật. Trò chơi nhập thiết lập và xe bản 1 khi dùng cùng địa chỉ. Kỷ lục cũ được lưu riêng do đường đua đã thay đổi.

## Tám chặng

| Chặng | Chiều dài một vòng | Điểm dễ nhận biết |
|---|---:|---|
| TP.HCM · Ba Son và Thủ Thiêm | 7,03 km | Cầu Ba Son, Bitexco, Landmark 81, chợ Bến Thành và hầm Thủ Thiêm trong mưa đêm |
| Moab · Red Canyon | 8,50 km | Vòm sa thạch, gió cát và nắng gắt |
| Tromsø · Polar Fjord | 8,11 km | Bến cá, băng, tuyết và cực quang |
| Hội An · Sông Hoài | 6,98 km | Chùa Cầu, Hội quán Phước Kiến, dãy nhà phố và đèn lồng bên sông Hoài |
| Cape Canaveral · Launch Complex | 8,74 km | Đường băng bê tông, radar và bệ phóng |
| Doha · West Bay | 8,64 km | Vòm đồng, cao ốc kính và bụi cát |
| Đà Nẵng · Hải Vân | 8,40 km | Cầu Rồng, cầu Sông Hàn, khách sạn ven sông và đường đèo qua hầm |
| Đà Lạt · Đèo Prenn | 8,34 km | Ga Đà Lạt, quảng trường Lâm Viên, rừng thông và ba đoạn lội suối |

Các tuyến lấy cảm hứng từ địa danh thật. Chiều dài tính dọc tim đường chính. Khi qua suối ở Đà Lạt, giảm tốc trước hàng cọc trắng cam và giữ thẳng lái. Nước làm giảm độ bám và tăng lực cản theo tốc độ. Lần đầu mở phiên bản có các tuyến mới, game đặt lại số vòng về hai. Các lần sau game dùng lựa chọn của người chơi.

## Đồ họa đường đua

Chọn **Chi tiết cao** để xem phản chiếu mặt đường ở TP.HCM, Tromsø và Đà Lạt, giọt nước trên sơn xe trong mưa và bóng cây dọc đường. Mức **Cân bằng** tự chỉnh độ phân giải khi đua. Cả hai mức đều tính ánh sáng xuyên sương theo chiều sâu của cảnh và hướng đèn pha. Độ phản chiếu phụ thuộc độ nhám và nước trên từng bề mặt. Phản chiếu dùng mặt phẳng cục bộ và bản đồ môi trường nên có thể lệch trên dốc gắt.

Để đo trên Windows với Microsoft Edge, chạy `node tools/visual-profile.mjs --drive w=1280 0 7`. Lệnh giữ ga trong 120 khung hình sau khi xuất phát và báo tốc độ khung hình trung bình cùng thời gian khung hình ở phân vị 95. Thêm `--gl` để thử WebGL 2 hoặc `q=1` để thử mức Cân bằng.

Để so sánh tại các mốc cố định theo mét, chạy `node tools/visual-profile.mjs --grid w=1280 frames=12 0:152:760:4040 7:1300`. Giá trị `ms` là trung vị thời gian dựng hình có chờ GPU hoàn tất. Ảnh kiểm tra nằm trong thư mục tạm `apex-frames` của hệ điều hành. Dùng `node tools/track-posters.mjs` để cập nhật ảnh chọn chặng.

Chạy `node tools/frame-spikes.mjs` để đo khung hình chậm nhất khi mở garage, đổi camera đếm ngược, xuất phát, va chạm và hồi sinh. Công cụ dùng cuộc đua ở TP.HCM và kích hoạt hai va chạm cùng một lần nổ xe. Thêm `--gl` để đo WebGL 2 hoặc `--high` để chọn Chi tiết cao. Thời gian chờ GPU trong màn tải được ghi riêng. Hai luồng nền tạo vật liệu mặt đường và xử lý biến dạng xe. Trình duyệt chặn Web Worker sẽ tính trên luồng chính.

Lệnh `blender -b --factory-startup --python-exit-code 1 -P tools/verge.py` tạo lại thân cây, tán lá, bụi cây và đá ven đường trong `public/verge.glb`. Chạy lại bản dựng sau khi thay tài nguyên.

## Phông chữ

Game dùng Fz Montserrat do FontZin.Com Việt hóa theo [SIL Open Font License](public/FzMontserrat-OFL.txt). Tệp `src/fonts/FzMontserrat-VF.woff2` được nén từ `Fz Montserrat-VF.ttf` trong `FzMontserrat.zip` và chứa các độ đậm từ 100 đến 900. Trình duyệt tạo độ nghiêng cho tiêu đề và đồng hồ.

## Phát triển và tái tạo

- Dùng Node.js với `npm ci`, `npm run dev`, `npm test` và `npm run build`. Dev server mặc định ở http://127.0.0.1:5188/. Bản dựng đã thử bằng Node 26 trên Windows.
- `src/tracks.js` chứa các điểm khống chế của tám đường cong riêng biệt. `src/race.js` và `src/vehicleDynamics.js` mô phỏng theo quãng đường và độ lệch ngang với bước 1/120 giây. `src/cars.js` và `src/vehicleRig.js` sinh lưới xe và mô-đun động. `src/roadSites.js` bố trí chướng ngại vật, `src/roadImpact.js` xử lý va chạm và `src/roadProps.js` dựng chuyển động của vật thể. `src/road.js`, `saigon.js`, `vietnam.js`, `world*.js`, `geology.js`, `trees.js` và `trackLife.js` tạo môi trường. `sky.js` có hàm WGSL và GLSL riêng. `audio.js` phối tiếng động cơ theo vòng tua, tải ga và ly hợp. `engineSound.js` chọn cấu hình theo động cơ. Hai [bản thu CC BY 3.0](public/engine-credits.txt) của Supra A80 và 911 Turbo được cắt thành đoạn lặp dùng chung cho xe xăng và hybrid. Xe điện dùng âm thanh tổng hợp. Chạy `node tools/engine-samples.mjs` với hai tệp gốc để tạo lại các đoạn WAV. Khi máy chủ phát triển chạy ở cổng 5188, dùng `node tools/audio-check.mjs` để kiểm tra mức tín hiệu, va chạm, tắt tiếng và âm thanh không gian.
- Game sử dụng xe tự dựng và các model CC BY 4.0 được phục vụ cùng bản build. Xem [xe thể thao](public/modern-cars.txt), [Collect Cars](public/collect-cars.txt) và [giấy phép Three.js](public/THREE-LICENSE.txt).
- Dùng `blender -b --factory-startup --python-exit-code 1 -P tools/powertrain.py` trong thư mục dự án để tạo lại `tools/vesper-v10.blend` và `public/vesper.glb`. Lệnh ghi lại hai tệp này. Chạy `npm run build` sau khi thay mô hình.
- Cổng thời gian được tạo từ `tools/gantry.py`. Có thể chạy bằng Blender ở thư mục gốc dự án với `blender -b -P tools/gantry.py`. Bản thư viện đối tượng là `tools/timing-gate.blend`. Đèn đường do Forma tạo với `npx forma eval --strict --scene --out public/light.glb tools/light.forma`.
- MCP đã cấu hình trên máy phát triển bằng uvx và add-on Blender. Mở Blender 5.2.5 nếu cần thao tác, kiểm tra tab MCP for Blender trong thanh bên N. Máy chủ nghe trên localhost cổng 9876 và có khả năng chạy Python. Chỉ dùng với client tin cậy. `tools/blender-mcp.mjs` là client tái xuất cổng khi có Blender mở và không chạy đồng thời client MCP khác. Tác vụ này thêm hình học vào cảnh đang mở. Dùng cảnh riêng, không lưu đè công việc khác.
- Chạy `node tools/play.mjs` ở cổng 5189 trước khi chạy `node tools/lap.mjs` và `node tools/options.mjs`. Với `node tools/review.mjs all` hoặc `node tools/review.mjs gl`, đặt biến môi trường APEX_URL thành http://127.0.0.1:5189/ để thử bản build. Chạy `node tools/sheet.mjs` sau review để tổng hợp các ảnh. Playwright dùng Edge đã cài trên máy. Tham số `?qa` bật giao diện đo, `?gl` ép WebGL 2.

## Kiểm tra bản 2.0

Thư mục `evidence/` lưu ảnh, báo cáo thử nghiệm và bộ nhớ đệm của công cụ nhập xe. Game dùng tài nguyên từ `public/`. Có thể xóa `evidence/` sau khi duyệt. Khi cần nhập lại xe, một số công cụ sẽ tải lại tệp gốc. Giữ các bản thu gốc dùng để cắt nhạc và tiếng động cơ ở `tools/audio-sources/` trên máy phát triển.

Sau khi dựng game và chạy các bài kiểm tra, dùng `node tools/package-windows.mjs --without-evidence` trên Windows có tar.exe để tạo gói không kèm ảnh và báo cáo. Lệnh `node tools/package-windows.mjs` vẫn kiểm tra và đóng gói bộ báo cáo đầy đủ nếu đã tạo lại. Cả hai chế độ đều kiểm tra SHA-256 từng tệp và bỏ qua các bản thu gốc. Nếu đã có gói cùng tên, truyền tên mới như `node tools/package-windows.mjs --without-evidence ApexRush-2.1-local.zip`.

- `npm test` kiểm tra mô phỏng, `node tools/vehicle-v2-check.mjs` kiểm tra chuyển động bánh, biến dạng và phục hồi lưới của cả 24 mẫu xe ở hai mức chi tiết.
- Chạy dev server trước `node tools/audio-check.mjs`. Bài đo tín hiệu cần các mô-đun nguồn ở cổng 5188.
- Với máy chủ bản dựng 5189, dùng `node tools/features.mjs` để kiểm tra các tình huống riêng. Bài này chủ động đặt xe tại các điểm kiểm tra và tạo va chạm thử. `node tools/options.mjs` kiểm tra thiết lập. `node tools/lap.mjs` chạy một vòng liên tục với phím mô phỏng.
- Bài review tám chặng lấy mẫu ngắn ở lưới xuất phát, dịch xe tới dốc bằng API kiểm thử rồi tăng tốc mô phỏng tới bảng kết quả. Không suy ra tốc độ cả vòng từ các mẫu này. Thêm `?gl` vào địa chỉ chơi để ép WebGL 2.

Chế độ Đua nhanh có năm bot và trợ lái bám tuyến. Máy tính giải chuyển động hệ treo bốn góc và biến dạng cục bộ theo vùng va chạm, chưa mô phỏng phá hủy kết cấu. Cảnh tạo từ các mô-đun, đối thủ dùng lưới giảm chi tiết. Phản xạ dựa trên bản đồ môi trường và mặt phẳng cục bộ. Sương dùng xấp xỉ tán xạ đơn. Chưa có đánh giá độc lập về độ chân thực như ảnh, chất lượng AAA hoặc hiệu năng trên thiết bị khác.

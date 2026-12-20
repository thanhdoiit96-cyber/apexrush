# Xe thể thao và xe đua

## Quy trình thêm xe vào garage

1. Đối chiếu tên xe, đời xe, tác giả, nguồn tải và điều kiện dùng bản đã chỉnh sửa trong game trên web. Lưu liên kết, giấy phép, tác giả và thay đổi trong [ghi công xe](public/modern-cars.txt) hoặc [Collect Cars](public/collect-cars.txt). Kiểm tra nút thông tin trong garage dẫn tới đúng tài liệu.
2. Chọn mã xe duy nhất gồm tối đa 16 chữ cái thường và chữ số. Đăng ký nguồn, mã kiểm tra SHA-256 khi có và quy tắc tách vật liệu trong [trình nhập](tools/fleet/import-supercars.mjs). Lệnh `node tools/fleet/import-supercars.mjs senna` dựng lại riêng Senna. BMW M4 dùng `node tools/fleet/import-m4.mjs`. Bộ Collect Cars dùng `node tools/fleet/import-collect.mjs endurance` với mã mẫu tương ứng. Không chạy lại cả bộ khi chỉ đổi thông số đua.
3. Đặt đầu xe theo trục −Z và đo kích thước bằng mét. Kiểm tra tâm bánh, khoảng cách trục, bề rộng vệt bánh và bán kính lốp. Tách vành, lốp, cùm phanh, đĩa phanh, sơn, kính và cụm đèn. Xuất bản người chơi và bản đối thủ `-low.glb` có nén Meshopt. Giữ tên ảnh trong `extras.texture` trùng với tệp tại `public/fleet`.
4. Khai báo thông số mẫu trong [danh sách xe](src/cars.js) hoặc nhóm cấu hình được nhập ở đó. Thêm cặp mã xe và giá **ở cuối** danh sách `slots` trong [career.js](src/career.js). Vị trí là mã lưu quyền sở hữu, nâng cấp và xe trong phòng online. Khi thay mẫu cũ, giữ nguyên vị trí và chuyển mã màu sơn trong [profile.js](src/profile.js). Dùng cùng danh sách ở trình duyệt và máy chủ khi phát hành.
5. Căn ghế trong [driver.js](src/driver.js), cấu hình âm thanh, đèn, ống xả, camera và các tùy chọn ngoại thất. Xe điện không có lửa ống xả. Chạy `node tools/fleet/thumbnails.mjs senna` với mã cần dựng để chỉ cập nhật một ảnh. Công cụ cũng nhận số thứ tự bắt đầu từ 0.
6. Chạy `npm run fleet:audit`, `node tools/vehicle-v2-check.mjs` và `npm test`. Xem xe từ trước, sau, bên hông và khi đua. Kiểm tra bánh, đèn, va chạm, hồi sinh và bản đối thủ. Khi đã dựng bản phát hành theo [DEPLOY.md](DEPLOY.md), dùng `npm run fleet:audit -- --dist` để so sánh từng tài nguyên với bản gốc. Lệnh kiểm kê chỉ báo tệp thừa để người phát triển xem xét.

## Cân bằng trước khi thêm xe

Giá trong game nằm ở [career.js](src/career.js). Hai xe khởi đầu là Z Proto và Challenger. Các mức tham chiếu hiện tại là 18.000–52.000 CR cho xe phổ thông, 69.000–112.000 CR cho xe thể thao, 132.000–195.000 CR cho xe chuyên biệt và 210.000–300.000 CR cho nhóm đầu bảng. Một lần về nhất hai vòng được 1.200 CR tiền hạng, cộng thưởng nhiệm vụ. Ba nhánh nâng cấp tối đa tốn tổng cộng 37.200 CR.

So xe mới với những xe cùng tầm giá bằng tốc độ cuối, thời gian tăng tốc, độ bám và khả năng vào cua. Giữ chỗ tăng chỉ số đến cấp 3. Với hệ số hiện tại, điểm nguyên tối đa khi xe còn nguyên bản là 89 tốc độ, 84 tăng tốc và 86 độ bám. Chạy thử cả đường thẳng và đường đèo vì khối lượng, lực ép và hộp số khác nhau.

Các số dưới đây được đo trong mô phỏng ở 120 Hz, đường thẳng khô, cùng thời gian mớm ga, không nitro và không núp gió. Cột điểm lần lượt là tốc độ, tăng tốc và độ bám. Đây là số liệu trong game.

| Xe | Giá CR | Điểm gốc sau chỉnh | 400 m trước | 400 m sau | 400 m nâng tối đa |
|---|---:|---:|---:|---:|---:|
| VF 3 | 18.000 | 49 / 58 / 69 | 9,32 s | 9,55 s | 8,74 s |
| Lux A2.0 | 22.000 | 59 / 60 / 69 | 9,68 s | 9,56 s | 8,76 s |
| VF 9 | 32.000 | 60 / 64 / 54 | 9,04 s | 9,13 s | 8,37 s |
| BMW M4 Competition | 48.000 | 68 / 65 / 70 | 9,32 s | 9,32 s | 8,54 s |
| Tesla Model X | 52.000 | 62 / 71 / 59 | 8,85 s | 8,92 s | 8,19 s |

## Ô 01 · McLaren Senna

[Model của LiteBeet](https://sketchfab.com/3d-models/mclaren-senna-42a67f79f3d64ba58c7746b6d48d0ab7) dùng giấy phép [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Đây là ngoại lệ cho ưu tiên xe đời 2020 trở về sau. Senna thay Vesper R9 ở ô 01 với giá 185.000 CR và dùng lại màu sơn, nâng cấp cùng thông số đua của ô này. Chế độ xem nội thất thay cho chức năng mở khoang V10. Lamborghini Huracán STO ở ô 08 giữ chức năng mở khoang V10.

Bản cho người chơi có 315.961 tam giác, bản cho đối thủ có 53.675 tam giác. Chạy `node tools/fleet/import-supercars.mjs senna` để tạo lại hai tệp từ GLB trong `tools/fleet/sources`, sau đó chạy `node tools/fleet/thumbnails.mjs 0`. Xem [ghi công và thay đổi](public/modern-cars.txt).

## Xe đã có trong Apex Rush

| Ô Garage | Xe | Tác giả | Tam giác người chơi / đối thủ | Mở khóa |
| --- | --- | --- | --- | --- |
| 02 | Nissan Z Proto | [Lexyc16](https://sketchfab.com/3d-models/nissan-z-proto-db9a5f7ae9d84a0fb01cac96afe3e69c) | 74.660 / 19.582 | Mở sẵn, giữ màu sơn và nâng cấp của Orion S4 |
| 03 | Dodge Challenger SRT Demon | [javadbayat](https://sketchfab.com/3d-models/dodge-challenger-demon-free-model-c91bea8c7d114555a0d5ca400dc17db6) | 93.690 / 20.830 | Mở sẵn, thay Forge 440 |
| 04 | Toyota GR Supra | [3dmodels.cars](https://sketchfab.com/3d-models/toyota-gr-supra-86f609515557438e93bd3c6145ef99ca) | 630.432 / 65.134 | Giữ quyền sở hữu và nâng cấp của Sirocco V, giá 36.000 CR nếu chưa mua |
| 05 | Aston Martin Valkyrie | [Jojoking0611](https://sketchfab.com/3d-models/aston-martin-valkyrie-62925942d1b94097bd778c320cb0439a) | 257.924 / 54.716 | Giữ quyền sở hữu và nâng cấp của Kestrel GT, giá 265.000 CR nếu chưa mua |
| 06 | Koenigsegg Gemera | [ALIEEEN](https://sketchfab.com/3d-models/free-koenigsegg-gemera-8bae74bd359940508717afb5c1f212a3) | 64.098 / 17.303 | Thay Lyra X, giá 195.000 CR nếu chưa mua |
| 07 | Tesla Roadster Concept | [metarex.4d](https://sketchfab.com/3d-models/tesla-roadster-2020-1fbf29e297bd4a17ac39a00a378441d8) | 608.850 / 101.937 | Thay Flux E6, giá 132.000 CR nếu chưa mua |
| 08 | Lamborghini Huracán STO | [Raakesh.Madan](https://sketchfab.com/3d-models/lamborghini-huracan-sto-2020-1d10481ff96246d4b67242bddd394d43) | 248.669 / 39.527 | Thay Vesper LM, 148.000 CR nếu chưa mua |
| 09 | Lamborghini Sián FKP 37 | [Tiaan.Pretorius](https://sketchfab.com/3d-models/2020-lamborghini-sian-df1917d8890d454d9cb72347729efd2d) | 233.659 / 42.882 | Thay AUREX V12 R, 210.000 CR nếu chưa mua |
| 10 | McLaren P1 GTR | [ALIEEEN](https://sketchfab.com/3d-models/free-mclaren-p1-gtr-d805bec04cf5407fa7c036c20c726d39) | 76.628 / 18.274 | Thay VORTEX X9, 300.000 CR nếu chưa mua |
| 11 | Corvette C8 Stingray | [Hyap](https://sketchfab.com/3d-models/chevrolet-corvette-c8-stingray-1f805cf2bf1544248c2cdebe16e6a913) | 127.069 / 24.655 | Giữ quyền sở hữu Ferron GT8, giá 82.000 CR nếu chưa mua |
| 12 | Nissan GT-R 2020 | [seibold1simon](https://sketchfab.com/3d-models/nissan-gtr-2020-c8381102444843d49b0e8fb1c1434389) | 767.347 / 57.996 | Thay KAIRO R34X, 69.000 CR nếu chưa mua |
| 13 | VinFast Lux A2.0 | [Dave Love SketchFab](https://sketchfab.com/3d-models/vinfast-lux-a20-9089d4d7f1ea4de5a4cf924ed6e01410) | 709.382 / 63.733 | Thay ZENITH E-X, 22.000 CR nếu chưa mua |
| 14 | VinFast VF 3 Plus 2026 | [Hoàng Huy](https://sketchfab.com/3d-models/vinfast-vf3-plus-2026-aa87e1cd1fdd42ae92e5a397e3d5b125) | 49.212 / 9.574 | Thay VF 7, 18.000 CR nếu chưa mua |
| 15 | Tesla Model X | [Abdul.Hannan](https://sketchfab.com/3d-models/tesla-model-x-6a5469a1b776431cb1e1e17a72a2c4f5) | 388.646 / 50.636 | Thay VF 8, 52.000 CR nếu chưa mua |
| 16 | VinFast VF 9 | [Giang Trần](https://sketchfab.com/3d-models/vinfast-vf9-model-no-interior-cac6cb95b9084d0abee37dccb46fa10b) | 879.384 / 65.868 | Giữ ô VF 9, 32.000 CR nếu chưa mua |
| 17 | Porsche 911 GT3 (992) 2022 | [Ddiaz Design](https://sketchfab.com/3d-models/2022-porsche-911-gt3-992-ba01afbaf32846e598db315be3507db3) | 235.199 / 22.466 | Thay 911 Turbo S, giữ giá 112.000 CR |
| 18 | Lamborghini Revuelto | [SDC Performance](https://sketchfab.com/3d-models/revuelto-30tm-669d08892c9048e0897b053ab3f8e251), dựa trên [Sloftm_Carz](https://skfb.ly/oTCWG) | 406.682 / 106.373 | 225.000 CR, thay cả hai phiên bản E30 |

**Ô 17** giữ quyền sở hữu và các cấp nâng cấp. Cấu hình sơn cũ được chuyển từ `turbo992` sang `gt3`. Bản GT3 có hai đầu xả ở giữa, dải LED liền, động cơ sáu xi-lanh đối đỉnh và hộp số 7 cấp. Dựng lại từ `tools/fleet/sources/gt3.glb` với `node tools/fleet/import-supercars.mjs gt3`, sau đó chạy `node tools/fleet/thumbnails.mjs 16`. Xem [ghi công và các chỉnh sửa theo CC BY 4.0](public/modern-cars.txt).

[Nissan giới thiệu Z Proto vào tháng 9/2020](https://global.nissannews.com/en/releases/nissanz-proto-unveiled?origin=channel-NNG243). Đây là xe nguyên mẫu với màu vàng ngọc trai, mui đen và động cơ V6 tăng áp kép. Trong game, xe tự sang số qua 6 cấp. Bản nhập có thêm tay nắm cửa, cùm phanh, ốc mâm và hai đèn phản quang sau.

Tệp **Toyota GR Supra** ghi tác giả Rtag63, trang Sketchfab hiện hiển thị 3dmodels.cars. Tệp không ghi năm sản xuất. Game lấy [GR Supra 3.0 đời 2021](https://www.toyota.com/content/dam/toyota/brochures/pdf/2021/gr-supra_ebrochure.pdf#page=42) làm tham chiếu cho kích thước và hộp số 8 cấp. Sơn xanh, ốp gương carbon, tem ở trụ C và cánh gió lấy cảm hứng từ [bản A91](https://pressroom.toyota.com/toyota-gr-supra-races-into-2021-with-more-power-and-first-ever-four-cylinder-turbo-model/). Bản đối thủ dùng kính tối màu và lược bỏ nội thất chi tiết.

[Aston Martin hoàn thành chiếc Valkyrie đầu tiên cho khách hàng năm 2021](https://media.astonmartin.com/first-aston-martin-valkyrie-customer-car-complete/?lang=eng). Game dùng khung xe dài 4,5 m, giữ chỉ số đua của ô 05. Bộ chuyển đổi tách các tấm vỏ dùng chung vật liệu, làm mượt bề mặt, thêm kính bên, đĩa và cùm phanh, gắn đèn và hai luồng nitro.

Các ô **03, 06 và 07** giữ màu sơn, quyền sở hữu và nâng cấp cũ. Challenger là bản Demon thế hệ trước, không phải Demon 170. Game bổ sung lưới tản nhiệt và vòng đèn trước, chỉnh vị trí mâm và dùng hộp số 8 cấp. Gemera giữ khoang máy và logo gốc, có lốp được làm tròn và hai điểm phụt nitro trên cao. Roadster là xe ý tưởng, tên tệp nguồn có năm 2020 nhưng không xác nhận năm sản xuất. Xe dùng một cấp số và không có ống xả.

Để tạo lại ba xe, chạy lần lượt `node tools/fleet/import-supercars.mjs challenger`, `node tools/fleet/import-supercars.mjs gemera`, `node tools/fleet/import-supercars.mjs roadster` rồi chạy `node tools/fleet/thumbnails.mjs 2 5 6` để cập nhật ảnh chọn nhanh. Chỉ số lệnh tạo ảnh bắt đầu từ 0.

**Huracán STO** giữ cánh gió cố định và tách nắp khoang máy để xem động cơ. Cụm V10 là mô hình minh họa của Apex Rush được căn lại theo khoang xe. Tem cửa được tách từ bản đồ màu gốc để bật tắt độc lập với màu sơn. **Sián FKP 37** dùng sơn xanh ô liu, mâm đồng, đèn hậu lục giác và huy hiệu gốc. Cả hai xe giữ chỉ số đua, màu đã lưu, các nâng cấp và quyền sở hữu của ô cũ.

Chạy `node tools/fleet/import-supercars.mjs sto`, `node tools/fleet/import-supercars.mjs sian` rồi `node tools/fleet/thumbnails.mjs 7 8` để tạo lại model và ảnh chọn nhanh. Các số tam giác tính trên GLB, chưa cộng động cơ và các chi tiết lắp thêm khi chạy game.

**Lux A2.0 và VF 3 Plus** dùng hai bản GLB ghi CC BY 4.0 trong metadata, tải qua [TonyLikeDev](https://github.com/TonyLikeDev/3d_car/tree/ab3321a55e6edfdf807963fd3227d46405fe6977/public/models/luxa) và [thanhhaikia](https://github.com/thanhhaikia/danang-mega-drive-3d/blob/4afb81535e7db291b130e5f19664f129a5d822b8/public/ASSETS_CREDITS.md). Lux A2.0 giữ lưới thân vỏ và kính ngoài, giảm chi tiết cụm đèn và nội thất. VF 3 Plus dùng bản ngoại thất đã tối ưu, tách bốn cụm bánh, bổ sung viền cửa, tay nắm và đèn. Bản nhẹ của VF 3 dùng cả cho xe ngược chiều. Hai xe kế thừa màu, nâng cấp và quyền sở hữu của ô cũ. Các chỉ số lái được cân bằng cho game.

Chạy `node tools/fleet/import-supercars.mjs luxa`, `node tools/fleet/import-supercars.mjs vf3` và `node tools/fleet/thumbnails.mjs 12 13` để tạo lại hai xe và ảnh chọn nhanh. Trình nhập kiểm tra SHA-256 của các tệp nguồn.

**Model X và VF 9** dùng ngoại thất CC BY 4.0 với [ghi công và nguồn tải](public/modern-cars.txt). Model X thay VF 8 khi chưa tìm được bản VF 8 miễn phí cho phép phân phối trong game. Cả hai dùng khoang lái tương tác của Apex Rush từ `tools/fleet/sources/v-line`. Bộ nhập tách vành, lốp và cụm đèn, thêm phanh đĩa, giảm mật độ gai lốp và loại bỏ nội thất ở bản nhẹ. VF 9 bản nhẹ cũng được dùng cho xe ngược chiều.

Chạy lần lượt `node tools/fleet/import-supercars.mjs modelx`, `node tools/fleet/import-supercars.mjs vf9` và `node tools/fleet/thumbnails.mjs 14 15` để tạo lại hai xe và ảnh chọn nhanh. Kiểm tra giao diện và góc nhìn người lái bằng `node tools/fleet/vf-drive.mjs`.

**McLaren P1 GTR** là [mẫu đua năm 2015](https://www.ultimatecarpage.com/spec/5921/McLaren-P1-GTR.html), ngoại lệ cho ưu tiên xe từ 2020. Bản nhập tách cửa, kính và gương để mở cửa cánh bướm, giữ cơ chế cánh gió tự động trong game. **Nissan GT-R** dùng [cấu hình V6 tăng áp kép và hộp số 6 cấp](https://www.nissanusa.com/content/dam/Nissan/us/vehicle-brochures/2020/2020-nissan-gt-r-brochure-en.pdf#page=10). Người chơi có thể bật tắt độc lập tem, cánh gió trước và cánh sau. Bản nhẹ phục vụ cả đối thủ và xe ngược chiều. Tùy chọn ốp vòm bánh cũ của KAIRO chuyển sang cánh gió trước.

Chạy `node tools/fleet/import-supercars.mjs p1gtr`, `node tools/fleet/import-supercars.mjs gtr20` và `node tools/fleet/thumbnails.mjs 9 11` để dựng lại hai cặp GLB và ảnh chọn nhanh.

Các tệp nguồn trong bảng ghi CC BY 4.0. Nissan, Dodge, Toyota, Aston Martin, Koenigsegg, Tesla, Huracán STO, Sián, McLaren P1 GTR và Corvette được lấy từ [Objaverse](https://huggingface.co/datasets/allenai/objaverse), Revuelto từ [bản lưu trên GitHub](https://github.com/k41ts/hypercar-garage/blob/5d1580f270225c491f9b20fceda573d0513b9c07/public/models/lamborghini-revuelto.glb). Các liên kết và ghi công nằm ở [modern-cars.txt](public/modern-cars.txt). Các con số trong bảng tính trên lưới GLB sau chuyển đổi, gồm dải LED bổ sung của Corvette và gương của Revuelto. Nissan Z Proto, Corvette và Revuelto dùng kính tối màu do thiếu nội thất đầy đủ.

Chạy `node tools/fleet/import-supercars.mjs supra`, `node tools/fleet/import-supercars.mjs valkyrie`, `node tools/fleet/import-supercars.mjs zproto`, `node tools/fleet/import-supercars.mjs revuelto` hoặc `node tools/fleet/import-supercars.mjs c8` để tái tạo từng cặp tệp GLB. Công cụ kiểm tra SHA-256 và dùng bản nguồn trong `evidence/modern` nếu có. Chạy `node tools/vehicle-v2-check.mjs`, `npm test` và `npm run build` sau khi thay đổi. Chạy `node tools/fleet/thumbnails.mjs` để cập nhật ảnh chọn nhanh hoặc thêm chỉ số bắt đầu từ 0 như `node tools/fleet/thumbnails.mjs 4` cho riêng Valkyrie. Máy người chơi chỉ tải các tệp đã đóng gói.

**BMW M4 Competition G82** ở vị trí 24 trong Garage, giá 48.000 CR. Từ xe đầu tiên, bấm mũi tên trái một lần để chọn. Bật **Tem đua** để xem bộ tem M của model gốc.

[BMW xác nhận M4 Coupé bắt đầu được sản xuất tại Dingolfing tháng 11/2020](https://www.press.bmwgroup.com/deutschland/article/attachment/T0319883DE/464470#page=2). Xe [ra thị trường tháng 3/2021](https://www.press.bmwgroup.com/united-kingdom/article/detail/T0316947EN_GB/the-new-bmw-m3-competition-saloon-and-bmw-m4-competition-coup%C3%A9?language=en_GB). Đây là lý do Garage hiển thị 2021.

Tệp dùng trong game là [bản lưu GLB](https://github.com/lukaizj/car-mod-saas/blob/2a4cbf3b06769d7dff84bfdd3d1f445ef672be1a/public/models/bmw-m4.glb) của SRT Performance. Đây là nguồn thay thế, độc lập với hai trang khảo sát. Tệp ghi CC BY 4.0 trong metadata và có [bản ghi nguồn](https://github.com/lukaizj/car-mod-saas/blob/main/public/models/ATTRIBUTION.md). Liên kết Sketchfab gốc chưa xác minh lại được. Thông tin tác giả và thay đổi nằm trong [modern-cars.txt](public/modern-cars.txt).

| Thành phần | Đã tích hợp |
| --- | --- |
| Hình học | 206.593 tam giác cho người chơi, 49.051 cho đối thủ |
| Vật liệu | 8 ảnh gốc dùng chung, sơn kim loại, lì hoặc ngọc trai, kính màu, vân carbon và đèn phanh |
| Vận hành | Tách mâm, lốp, đĩa phanh, cùm phanh, bốn ống xả và hộp số 8 cấp. Các thông số vận hành được cân chỉnh cho game |
| Dựng lại dữ liệu | Chạy `node tools/fleet/import-m4.mjs` từ thư mục dự án. Công cụ kiểm tra SHA-256 của GLB trước khi chuyển đổi |

## CGTrader

Các trang sau có niêm yết miễn phí. Trình duyệt thử tải trong môi trường dự án nhận thông báo 403 từ CloudFront trên cả năm trang. Chưa có tệp nào từ CGTrader trong bản game. Cần kiểm tra nội dung thực tế và điều kiện sử dụng của từng tệp khi tải được.

| Mẫu và liên kết tải | Đối chiếu đời xe | Đánh giá |
| --- | --- | --- |
| [Chevrolet Corvette C8](https://www.cgtrader.com/free-3d-models/car/sport-car/2020-corvette-c8) | [Bắt đầu sản xuất năm 2020](https://www.thedrive.com/news/32070/2020-chevrolet-corvette-c8-stingray-production-officially-started-today) | OBJ, FBX. Ưu tiên kiểm tra cấu trúc bánh và vật liệu |
| [Ferrari 296 GTB GT3](https://www.cgtrader.com/free-3d-models/car/sport-car/ferrari-296-gtb-gt3-5ddbf36e-dcaf-457a-aaa5-03ea44673131) | [296 GT3 thi đấu lần đầu tại Daytona năm 2023](https://cdn.ferrari.com/cms/network/media/pdf/Ferrari%20NV%20Annual%20Report%202023%20%28SEC%20Filing%29.pdf#page=64) | Blender. Tên trang ghép GTB và GT3, cần xác định đúng biến thể trong tệp |
| [Bugatti Bolide Hypercar Track Performance](https://www.cgtrader.com/free-3d-models/car/racing-car/bugatti-bolide-hypercar-track-performance) | [Bugatti công bố kế hoạch sản xuất từ 2024](https://newsroom.bugatti.com/press-releases/bolide-customers-find-inspiration-in-bugattis-racing-history) | Có glTF, FBX, Blender và PNG. Trang ghi có dùng AI, cần kiểm tra độ chính xác của thân xe |
| [F1 2023](https://www.cgtrader.com/free-3d-models/car/racing-car/f1-2023-livery-low-poly-3d-model) | Mô tả nhắc tới thế hệ F1 2022 | Chưa xác định được đội và khung xe thật, loại khỏi nhóm đã xác minh |
| [2022 Porsche 911 Cayman GT3](https://www.cgtrader.com/free-3d-models/car/racing-car/2022-porsche-911-cayman-gt3) | Tên đăng gộp 911 và Cayman | Chưa đủ căn cứ xác định phiên bản, không nhập |

## Open3DModel

Đã đối chiếu tên, mô tả và ảnh mẫu. Năm đăng tệp không xác định được đời xe. Trong số các kết quả đã xem, chưa có tệp đủ căn cứ xác nhận đúng phiên bản sản xuất từ năm 2020.

| Mẫu | Lý do loại |
| --- | --- |
| [Toyota GR Supra](https://open3dmodel.com/3d-models/realistic-toyota-gr-supra-car_402681.html) | [Ảnh mẫu](https://media.open3dmodel.com/img/105/104742-realistic-toyota-gr-supra-car-3d-model.jpg) cho thấy kiểu thân Supra thế hệ cũ |
| [Bugatti Chiron](https://open3dmodel.com/3d-models/bugatti-chiron-sports-car_590508.html) | [Tên ảnh gốc](https://media.open3dmodel.com/2022/06/Bugatti-Chiron-2017-Sports-Car.jpeg) ghi 2017 |
| [Ford Mustang GT500](https://open3dmodel.com/3d-models/ford-mustang-gt500_590270.html) | [Hình ảnh](https://media.open3dmodel.com/2022/06/Ford-Mustang-GT500-Lowpoly.jpeg) cho thấy bản ít chi tiết, kiểu thân đời cũ |
| [Ford Mustang Mach 1](https://open3dmodel.com/3d-models/ford-mustang-mach1-car_591184.html) | [Ảnh mẫu](https://media.open3dmodel.com/2022/06/Ford-Mustang-Mach-1-Muscle-Car.jpeg) là bản cổ điển |
| [GT 500](https://open3dmodel.com/3d-models/sports-car-gt-500_620028.html) | [Tên ảnh gốc](https://media.open3dmodel.com/2022/11/gt-500-2007.jpg) ghi 2007 |

# Xe thể thao và xe đua từ năm 2020

## Xe đã có trong Apex Rush

| Ô Garage | Xe | Tác giả | Tam giác người chơi / đối thủ | Mở khóa |
| --- | --- | --- | --- | --- |
| 02 | Nissan Z Proto | [Lexyc16](https://sketchfab.com/3d-models/nissan-z-proto-db9a5f7ae9d84a0fb01cac96afe3e69c) | 74.660 / 19.582 | Mở sẵn, giữ màu sơn và nâng cấp của Orion S4 |
| 05 | Aston Martin Valkyrie | [Jojoking0611](https://sketchfab.com/3d-models/aston-martin-valkyrie-62925942d1b94097bd778c320cb0439a) | 257.924 / 54.716 | Giữ quyền sở hữu và nâng cấp của Kestrel GT, giá 1.400 CR nếu chưa mua |
| 11 | Corvette C8 Stingray | [Hyap](https://sketchfab.com/3d-models/chevrolet-corvette-c8-stingray-1f805cf2bf1544248c2cdebe16e6a913) | 127.069 / 24.655 | Giữ quyền sở hữu Ferron GT8, giá 2.800 CR nếu chưa mua |
| 18 | Lamborghini Revuelto | [SDC Performance](https://sketchfab.com/3d-models/revuelto-30tm-669d08892c9048e0897b053ab3f8e251), dựa trên [Sloftm_Carz](https://skfb.ly/oTCWG) | 406.682 / 106.373 | Mở sẵn, thay cả hai phiên bản E30 |

[Nissan giới thiệu Z Proto vào tháng 9/2020](https://global.nissannews.com/en/releases/nissanz-proto-unveiled?origin=channel-NNG243). Đây là xe nguyên mẫu với màu vàng ngọc trai, mui đen và động cơ V6 tăng áp kép. Trong game, xe tự sang số qua 6 cấp. Bản nhập có thêm tay nắm cửa, cùm phanh, ốc mâm và hai đèn phản quang sau.

[Aston Martin hoàn thành chiếc Valkyrie đầu tiên cho khách hàng năm 2021](https://media.astonmartin.com/first-aston-martin-valkyrie-customer-car-complete/?lang=eng). Game dùng khung xe dài 4,5 m, giữ chỉ số đua của ô 05. Bộ chuyển đổi tách các tấm vỏ dùng chung vật liệu, làm mượt bề mặt, thêm kính bên, đĩa và cùm phanh, gắn đèn và hai luồng nitro.

Bốn tệp nguồn ghi CC BY 4.0. Nissan, Aston Martin và Corvette được lấy từ [Objaverse](https://huggingface.co/datasets/allenai/objaverse), Revuelto từ [bản lưu trên GitHub](https://github.com/k41ts/hypercar-garage/blob/5d1580f270225c491f9b20fceda573d0513b9c07/public/models/lamborghini-revuelto.glb). Các liên kết và ghi công nằm ở [modern-cars.txt](public/modern-cars.txt). Các con số trong bảng tính trên lưới GLB sau chuyển đổi, gồm dải LED bổ sung của Corvette và gương của Revuelto. Nissan, Corvette và Revuelto dùng kính tối màu do thiếu nội thất đầy đủ.

Chạy `node tools/fleet/import-supercars.mjs valkyrie`, `node tools/fleet/import-supercars.mjs zproto`, `node tools/fleet/import-supercars.mjs revuelto` hoặc `node tools/fleet/import-supercars.mjs c8` để tái tạo từng cặp tệp GLB. Công cụ kiểm tra SHA-256 và dùng bản nguồn trong `evidence/modern` nếu có. Chạy `node tools/vehicle-v2-check.mjs`, `npm test` và `npm run build` sau khi thay đổi. Chạy `node tools/fleet/thumbnails.mjs` để cập nhật ảnh chọn nhanh hoặc thêm chỉ số bắt đầu từ 0 như `node tools/fleet/thumbnails.mjs 4` cho riêng Valkyrie. Máy người chơi chỉ tải các tệp đã đóng gói.

**BMW M4 Competition G82** ở vị trí 24 trong Garage, mở khóa sẵn. Từ xe đầu tiên, bấm mũi tên trái một lần để chọn. Bật **Tem đua** để xem bộ tem M của model gốc.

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

# Apex Rush 2.0 • Bàn giao 17/12/2026

Dự án riêng ở `F:\GameProjects\ApexRush`. Giữ bản 1 trong `ApexRush-Windows.zip`. Bản 2 có mã nguồn, bản dựng, tệp Blender, ảnh và số đo trong `ApexRush-2.0-Windows.zip`. Mở `Play Apex Rush.cmd` để chạy bằng Node.js trên Windows.

## Xe và chuyển động

- Vesper R9 có cụm V10 dựng bằng Blender Python, đường nạp, dây, ống, puly, két tản nhiệt và nắp kính. [Xem khoang V10](evidence/engine.jpg). Chỉ Vesper của người chơi có chức năng xem máy. Các mẫu còn lại dùng thân tham số khác nhau và được nâng cấp các bộ phận dùng chung.
- Động học ngược hệ treo tay đòn kép tính giao cung chuyển động của khớp, lò xo, giảm chấn và góc nghiêng bánh. Bộ mô phỏng 120 Hz tính chuyển tải, độ trượt kết hợp, lực cản, lực ép, truyền động, phanh, vòng tua và sang số. Trục trước bắt dốc trước trục sau, góc chúi trở về theo tiếp tuyến đường khi đáp.
- Bánh có lớp nhòe quay. Thân xe tích bụi theo mặt đường, biến dạng cục bộ và xước theo vùng va đập. Có thể tắt hiệu ứng máu ở rìa màn hình. Không có hình ảnh người bị thương.
- Năm đối thủ AI chọn làn vượt, phanh trước cua, núp gió, drift và chọn đường phụ. Xe đứng yên không thể tự nạp nitro. Camera chuyển êm giữa ba vị trí, theo độ cong, gia tốc và tiếp đất.

## Chặng đua và cảnh

Tám đường khép kín dài tổng cộng khoảng 29,21 km. Mỗi chặng có hai lối tắt, một nhánh nạp nitro, hai dốc, biển chỉ dẫn, bản đồ và mốc cứu xe. Độ chênh cao ở Alpine khoảng 116 m. Kỷ lục cũ giữ trong khóa apex-v1. Bản 2 nhập tùy chỉnh cũ cùng địa chỉ và lưu bảng vòng nhanh riêng.

- Ba mức hình ảnh trên Three.js 0.187. Shader bầu trời WGSL và GLSL. Hai mức trên dùng hậu kỳ HDR, GTAO, quầng sáng giới hạn cường độ, nhiễu nhiệt sau ống xả, phản xạ phẳng cục bộ trên đường ướt và sương lấy mẫu theo độ sâu. Sương dùng sáu điểm lấy mẫu dọc tia nhìn. Phản xạ thân xe dùng bản đồ môi trường.
- Garage bổ sung sàn bê tông, cửa cuốn, trạm dụng cụ và đèn. Cảnh có lớp ốp hầm liên tục, chi tiết lan can, mái hiên, mặt tiền, ống công nghiệp, tháp quặng, vách đá và đá vụn. [Tám chặng](evidence/tracks.jpg) · [Đường hầm](evidence/tunnel.jpg) · [Nhánh nạp](evidence/charge.jpg) · [Nhào lộn](evidence/stunt.jpg).
- Web Audio tổng hợp động cơ, chuyển số, ga, lốp, hệ treo, hạ cánh, va chạm và hiệu ứng môi trường. Âm thanh đối thủ dùng HRTF và Doppler. Độ trễ trái phải và âm vang thay đổi trong hầm. Nguồn âm của các công trình lấy vị trí từ cảnh thực.

## Kết quả kiểm tra

| Hạng mục | Bằng chứng |
|---|---|
| Mô phỏng | 18/18 bài `npm test` đạt. Kiểm tra hai vòng mỗi chặng, 24 nhánh và 16 dốc ở ba tốc độ tiếp cận |
| Mô hình xe | `node tools/vehicle-v2-check.mjs` đạt 14 cấu hình cho xe người chơi và đối thủ |
| Bản dựng | `npm run build` thành công, Vite cảnh báo gói JS khoảng 1,11 MB trước nén |
| Trình duyệt | [WebGPU](evidence/profile.json) và [WebGL 2](evidence/gl-profile.json) đều đã qua 8 chặng trong Edge. Lấy mẫu ngắn, đặt xe tại dốc và mô phỏng nhanh đến kết quả. Có lúc các phiên kiểm tra chạy đồng thời |
| Tình huống | [Kiểm tra riêng](evidence/features.json) nắp kính, chuyển góc máy, bật tắt hiệu ứng va chạm, hầm, nhánh nitro và tiếp đất. Bài thử có đặt trạng thái xe trực tiếp. [Thiết lập](evidence/options.json) gồm chọn 7 xe, lưu tùy chỉnh, hồi xe, tạm dừng và tiếp tục |
| Một vòng liên tục | [Tokyo](evidence/lap.json), Edge 159 headless WebGPU 1366×768, mức Cân bằng. 3.254 mẫu requestAnimationFrame, trung bình 78,8 FPS, phân vị 95 là 19,8 ms và 99 là 27 ms. Phím mô phỏng, về hạng 2/6 sau 41,13 giây. [Ảnh về đích](evidence/real-finish.jpg) |
| Âm thanh | [Đo 48 kHz](evidence/audio-v2.json) trên tám chặng đạt đỉnh 0,7293, không clipping hay mẫu không hợp lệ. Hướng âm đổi theo xe đối thủ, không còn nguồn âm chạy sau khi dừng |

## Giới hạn còn lại

Game đua với bot, chưa có multiplayer qua mạng. Vật lý arcade trợ lái theo tuyến, va chạm tính gần đúng theo kích thước và hướng, chưa có phá hủy kết cấu. Cảnh còn lặp mô-đun, một số góc vẫn lộ cạnh lưới. Ánh sáng và sương dùng xấp xỉ thời gian thực. Chưa có thẩm định chất lượng AAA hoặc chân thực như ảnh. Các số đo trên một máy không đảm bảo hiệu năng máy khác. Chưa nghe thử qua tai nghe thật hay kiểm thử độc lập trên nhiều máy.

## Công cụ

Codex đã thêm máy chủ stdio `blender` chạy `uvx mcp-for-blender` với `DISABLE_TELEMETRY=true`. Add-on 2.9 dùng giao thức 22 trên Blender 5.2.5 LTS. Đã kiểm tra kết nối, đọc cảnh và chạy Python tạo cổng 6.272 mặt qua MCP. Dùng `Open Blender MCP.cmd` để mở lại Blender khi cần làm tài sản. Chạy game không cần Blender.

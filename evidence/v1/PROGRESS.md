# Apex Rush • Bàn giao ngày 17/12/2026

Phạm vi là dự án riêng ở `F:\GameProjects\ApexRush`. Không thay đổi game Đăm Xăn hay các mốc duyệt của dự án đó.

## Đã triển khai

- Xe và mỹ thuật kỹ thuật. Bảy bộ thông số hình dáng và vận hành, mô hình sinh từ mặt cong, bánh độc lập, lớp sơn PBR, tem, đèn phanh, đĩa phanh nóng lên, kính, gương, cánh, ống xả, hiệu ứng phun nitro và độ nén thân khi đáp.
- Thiết kế đường đua. Tám spline khép kín dài tổng cộng khoảng 27,94 km. Mỗi tuyến có hai lối tắt, một dốc nhảy thẳng, một dốc lộn vòng, mốc hồi xe, bản đồ và cấu hình độ bám. Năm bot lái theo quỹ đạo, tránh xe khác, có thể dùng lối tắt và nitro.
- Đồ họa và âm thanh. Three.js 0.187, WebGPU và WebGL 2. Bầu trời dùng hàm WGSL và GLSL, địa hình và mặt nước dùng TSL. Đá phân lớp, tán cây tạo từ hình học và texture riêng, bóng động, phản chiếu ở garage, mặt đường Tokyo và Iceland, kênh và biển, hạt, cọc tiêu bật khi va chạm, tên lửa phóng và biển quảng cáo động. Web Audio tạo tiếng động cơ, lốp, va chạm, gió và tín hiệu môi trường.
- Công cụ. Codex đã thêm máy chủ stdio `blender` chạy `uvx mcp-for-blender` với `DISABLE_TELEMETRY=true`. Add-on 2.9 dùng giao thức 22 trên Blender 5.2.5 LTS. Đã kiểm tra kết nối, đọc cảnh và chạy Python tạo cổng 6.272 mặt qua MCP. Dùng `Open Blender MCP.cmd` để mở lại Blender khi cần làm tài sản. Chạy game không cần Blender.

## Bằng chứng

- `npm test` đạt 12/12, gồm hoàn thành hai vòng mỗi chặng, 16 lối tắt, nhảy và đáp, cùng điều khiển và cứu xe. `npm run build` thành công. Vite cảnh báo kích thước gói JavaScript khoảng 1 MB chưa nén.
- `evidence/tracks.jpg` và `evidence/ramps.jpg` tổng hợp ảnh Edge. `evidence/profile.json` và `evidence/gl-profile.json` là mẫu ngắn, không dùng để suy ra tốc độ cả vòng. Các ảnh dốc dùng trạng thái kiểm thử, có thể hiện số đếm ngược.
- `evidence/lap.json` và `evidence/real-finish.jpg` ghi một vòng Tokyo thời gian thực trên Edge 159 chạy headless, 1366×768, WebGPU. Máy Windows được nhận diện có RTX 2060. 5.382 mẫu, trung bình 131 FPS theo requestAnimationFrame, phân vị 95 là 10,5 ms. Kết quả hạng 2/6 sau 41,08 giây, có núp gió, nitro, drift, nhảy và va chạm. Chạy trước lần chỉnh kênh Venice và phản xạ nước biển. Đây không phải phép đo thời gian GPU riêng hay cam kết cho thiết bị khác.
- `evidence/options.json` ghi kết quả chọn bảy xe, giữ thiết lập khi tải lại, chơi thử ở mức thấp và cao, kiểm tra hồi xe, tạm dừng và tiếp tục. Âm thanh đã kiểm tra tín hiệu, chưa được đánh giá chủ quan bằng loa.

## Giới hạn

Bản chơi với bot chưa có kết nối đa người chơi. Hệ lái có trợ lực bám tuyến, không mô phỏng vật lý bốn lốp độc lập. Bảy xe dùng chung bộ dựng thân tham số và một số chi tiết. Hiệu ứng hư hại thay đổi độ sáng, độ nhám lớp sơn. Chưa mô phỏng xước và biến dạng theo điểm va chạm, hiệu ứng nhòe từng bánh, khúc xạ nhiệt ống xả hay tán xạ thể tích đầy đủ. Địa hình và kiến trúc dùng mô-đun lặp, một số góc còn thấy cạnh lưới. Chưa có đánh giá xác nhận độ chân thực như ảnh hoặc tiêu chuẩn AAA. Chưa kiểm thử trên nhiều cấu hình, điện thoại, hay bằng người chơi độc lập.

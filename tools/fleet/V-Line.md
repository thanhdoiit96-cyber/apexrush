# APEX RUSH  /  V-LINE
## Prompt tạo bảng concept và mô hình ba SUV điện

Dùng phần chỉ dẫn chung, **một** khối thiết kế xe và danh sách máy ảnh cho mỗi lượt. Chuyển sang mẫu tiếp theo sau khi xuất đủ chín góc. Màu sơn ở dạng sRGB. Chiều rộng thân xe không tính gương. Các tỷ lệ và đặc tính trang trí phục vụ thiết kế concept trong game.

### 01  /  Master prompt

Act as an automotive industrial designer, Blender technical artist and real-time vehicle artist. Create a cohesive studio reference set of a single original electric performance SUV derived from the proportions specified below. Design an independent Apex V-Line interpretation with a small open, double-chevron badge. Keep the cabin volume, wheelbase, tyre diameters and ride height plausible for the source SUV. Sculpt a continuous shoulder above the wheel openings, a shallow concave lower door, a clean rocker and generous radii along the hood. Use restrained pressure lines and real depth at the panel edges. Fit four passenger doors, a rear liftgate, two body-colour mirrors with signal repeaters, a split panoramic canopy, dark pillars, rear defroster filaments, a short roof spoiler and a recessed lower grille. The light blades sweep down to the badge on both ends. Use compact separate projectors below the daytime running lights. Keep the EV rear valance clean with a subtle diffuser.

Build one metric master mesh per vehicle in Blender. Assign separate parts for the unsprung steering knuckles, rotating tyres, rims and rotors, fixed calipers and sprung body. Use metallic layered paint, glossy black trim, thin smoke-tinted glazing with an angle-dependent reflection, machined alloy highlights, fine rubber grooves, dark inserts, red calipers and emissive LED cores. Render in a neutral cool-grey photo cyclorama with a real contact shadow, a soft floor reflection, a broad key, an overhead sweep, a cool rim strip and controlled reflections that describe the surface. Keep the same lights, exposure, white balance, lens family, ground plane, trim, stance, tyre rotation and badge for all nine images. Show the complete vehicle including mirrors, wheels and roof in every shot. Leave clear space around it.

Lock the vehicle in world space and move only the camera. Retain one scene and nine named exterior cameras. Add a tenth camera between the front seats for a separate cockpit image. Frame the mirror, stitched dash, steering wheel, navigation screen, light guides and brushed console trim. Keep the cabin visible through the side windows and panoramic roof. Arrange the seats in a 2+3 layout in VF 7 and VF 8 and a 2+3+2 layout in VF 9. Fit terracotta upholstery to VF 7, sand to VF 8 and warm ivory to VF 9. Render a separate 1440 × 900 PNG per view. Verify panel lines across adjacent views using the profile and plan as registration references. Preserve straight steering, closed doors, unoccupied cabin, consistent materials and stock aero. Exclude people, backgrounds with scenery, wide-angle distortion, illustrated shading, floating wheels, exhaust outlets, extra doors, changing badges, racing decals and text overlaid on the vehicle. Disable depth of field and motion blur. Save an editable Blender file with the camera markers. Use the same source geometry for a full-resolution GLB and a reduced-detail race opponent.

### 02  /  VF 7  ·  Garnet

Create the compact, agile five-seat derivative. Length 4545 mm, body width 1890 mm, roof height 1636 mm, wheelbase 2840 mm. Front axle 910 mm aft of the nose. Fore and aft track 1565 mm. Tyre radius 361 mm. Use deep garnet #B32233 with a black floating roof. Pull the top of the fastback liftgate forward and raise the lower edge of the rear quarter glass. Use a compact wedge silhouette, black window reveals, swept five-pair dark graphite wheels #484C54, three vertical light elements per corner and a wide, low air intake with stacked outer vanes. Retain these cues from all angles.

### 03  /  VF 8  ·  Fjord

Create the balanced mid-size five-seat crossover. Length 4750 mm, body width 1934 mm, roof height 1667 mm, wheelbase 2950 mm. Front axle 965 mm aft of the nose. Fore and aft track 1609 mm. Tyre radius 369 mm. Use saturated fjord blue #176288, a painted roof frame, brushed bright window surrounds, slim dark rails, seven double-spoke silver alloy wheels #B8C1C8 and paired vertical projectors. Round the transition into the rear quarter, leave the liftgate at an intermediate rake and fit a tapered central lower intake with thin swept silver accents.

### 04  /  VF 9  ·  Porcelain

Create a stately long-wheelbase seven-seat electric SUV. Length 5118 mm, body width 2004 mm, roof height 1696 mm, wheelbase 3150 mm. Front axle 1010 mm aft of the nose. Fore and aft track 1679 mm. Tyre radius 387 mm. Use warm porcelain #E5E1D7, an elongated panoramic roof, long metal rails, an upright tailgate, a distinct brushed blade between the rear door glass and third-row quarter glass, polished sills and ten broad swept graphite spokes #686E79. Use a high front shoulder, twin horizontal projectors, a wide lower intake and a bright crossbar above the diffuser.

### 05  /  Camera manifest

The nose points along Blender +Y, the left flank lies at −X and Z is up. Frames 1 to 9 correspond to camera IDs. Orthographic scale is the horizontal extent of the image in metres. Perspective views use a 69 mm lens on a 36 mm sensor, an 11.45 m horizontal radius, 3.02 m height and a 0.847 m target height.

| ID | Camera | Projection |
|---|---|---|
| 01 | Front | Orthographic 3.84 m |
| 02 | Front left 45° | Perspective |
| 03 | Left | Orthographic 6.14 m |
| 04 | Rear left 45° | Perspective |
| 05 | Rear | Orthographic 3.84 m |
| 06 | Rear right 45° | Perspective |
| 07 | Right | Orthographic 6.14 m |
| 08 | Front right 45° | Perspective |
| 09 | Top, nose left | Orthographic 6.14 m |
| 10 | Cockpit, supplementary | Perspective 18.5 mm |

### 06  /  Mở và dựng lại

Mở tệp .blend của xe, chọn cảnh Studio rồi chuyển khung hình từ 1 đến 9 để đổi góc ngoại thất. Khung 10 đặt máy 18,5 mm giữa hai ghế trước. Trong mỗi thư mục ảnh, thứ tự tên tệp trùng với khung hình. Khi chồng các bản chiếu trong Blender, dùng 3,84 m cho ảnh đầu và đuôi xe, 6,14 m cho ảnh ngang và nhìn từ trên. Bốn ảnh chéo có phối cảnh nên chỉ dùng để đối chiếu hình khối.

Các xe concept được lưu riêng trong `tools/fleet/sources/v-line`. Blender sẽ ghi đè bản concept tại đây. Chỉ khoang lái được dùng lại cho [Model X và VF 9 trong game](../../MODERN-CARS.md). Chạy các lệnh sau từ thư mục gốc để dựng lại cả bộ ảnh concept và hai mẫu xe trong game.

```powershell
& 'D:\Blender Foundation\Blender 5.3\blender.exe' -b --factory-startup --python-exit-code 1 -P tools/fleet/vf.py -- build render
node tools/fleet/compress.mjs tools/fleet/sources/v-line
node tools/fleet/import-supercars.mjs modelx
node tools/fleet/import-supercars.mjs vf9
node tools/fleet/thumbnails.mjs 14 15
node tools/vehicle-v2-check.mjs
node tools/fleet/vf-drive.mjs
node tools/fleet/vf-gallery.mjs
npm.cmd run build
```

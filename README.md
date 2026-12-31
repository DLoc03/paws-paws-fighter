# Paws Paws Fighter

Game đối kháng meme vật lý vui nhộn: mèo OIA biến dạng từ ảnh gốc đấu Shiba meme cầm gậy, sau này mở rộng thêm nhân vật và nhân vật ẩn.

## Chạy lát 1 (local)

Mở thẳng `index.html` bằng trình duyệt, hoặc chạy server tĩnh:

```powershell
# Windows (PowerShell/CMD) tại thư mục repo
python -m http.server 8080
# rồi mở http://localhost:8080
```

```bash
# Ubuntu/Linux tại thư mục repo
python3 -m http.server 8080
# rồi mở http://localhost:8080
```

## Chế độ chơi

- **Đánh máy**: đấu CPU với 3 mức độ khó Dễ / Thường / Khó. Máy biết dùng chiêu riêng và tuyệt chiêu khi đủ năng lượng.
- **Luyện tập**: đối thủ đứng yên, đỡ đòn hoặc đánh lại; khóa máu, khóa đầy năng lượng, hiện hitbox/tầm đánh để nghiệm thu.
- **2P online**: lát sau, trên cùng lõi mô phỏng, dự định Cloudflare Worker + Durable Object (server giữ trạng thái authoritative, client gửi input, vào phòng bằng link).

## Điều khiển

| Phím | Hành động |
|---|---|
| A / D | Di chuyển |
| W | Nhảy |
| S | Cúi |
| J | Đánh thường (chiêu riêng từng nhân vật); trên không là chiêu đánh trên không |
| K | Đánh mạnh (chiêu riêng từng nhân vật); trên không là chiêu lao xuống |
| L | Đỡ đòn |
| U | Tuyệt chiêu — chỉ khi thanh năng lượng đầy |
| P / Esc | Tạm dừng |
| R | Đánh lại |
| M | Bật/tắt âm thanh |

Trên màn hình cảm ứng có nút bấm trực tiếp trên sân đấu.

## Nhân vật lát 1

- **Mèo OIA**: giữ nguyên ảnh gốc tách nền, chuyển động bằng biến dạng ép bẹp / kéo dài / nghiêng / xoắn / xoay. Đánh thường là tát mèo, đánh mạnh là húc đầu, tuyệt chiêu đủ năng lượng là xoay vòng lăn về phía đối thủ kèm tiếng kêu "OIA" liên tục (âm thanh tổng hợp tạm thời), hết xoay thì chóng mặt một nhịp.
- **Shiba**: giữ nguyên thiết kế meme. Đánh thường vung gậy tầm rộng, đánh mạnh bổ gậy hất đối thủ nảy sàn, tuyệt chiêu đủ năng lượng biến hình thành Shiba cơ bắp trong vài giây với tầm đánh rộng và mạnh hơn, hết giờ xẹp lại.

Mọi nhân vật đều **flip horizontal** để luôn quay mặt về phía đối thủ — áp dụng cho hình, hướng tấn công, vệt hiệu ứng và hitbox. Mọi nhân vật cũng có **viền trắng kiểu sticker** bao quanh hình, vừa tạo phong cách sticker vừa nuốt phần viền trắng dư không đều của ảnh meme tách nền (như Cheems) thành một đường viền sạch, đồng nhất.

## Cơ chế chống spam và ngã

Spam một chiêu không khóa chết được đối thủ:

- Mỗi chiêu có **thời gian hồi** sau khi vung, không nối chiêu tức thì.
- Đòn nối tiếp trong cùng một chuỗi **giảm dần sát thương và thời gian choáng**, đồng thời **hất đối thủ xa hơn** và **đẩy người đánh lùi lại**, nên khoảng trống mở ra để đối thủ đỡ, nhảy hoặc phản đòn. Đỡ đòn chỉ mất 1 máu và đẩy người đánh lùi mạnh hơn.
- Ăn đòn mạnh hoặc chuỗi dài rồi rơi chạm sàn thì **ngã**: nằm bất tử, sao quay quanh đầu, nhấn A/D để lăn chọn chỗ dậy, dậy xong còn bất tử ngắn. Đánh vào người đang ngã không gây sát thương.
- Trên không mỗi lượt nhảy đánh được **một lần** (J nhẹ, K lao xuống), chạm sàn mới đánh tiếp được.

Mọi trạng thái đều có tư thế riêng: đứng thở, đi lắc lư/dậm chân, nhảy kéo dài, rơi ép bẹp, chạm sàn nhún, cúi, đỡ có khiên, bị đánh xoắn người, ngã nằm, thắng nhảy mừng. Cheems biến hình thành dạng cơ bắp thì đổi hẳn bộ tư thế: đứng gồng cơ, đi dậm chân, đỡ ép bẹp, đấm lao người — không phải cùng một món đồ chơi phóng to.

## Lớp cảnh và background

Cảnh vẽ theo lớp từ sau ra trước:

1. **Background (lớp sau cùng)**: đặt file tên `background.png` (hoặc `background.jpg` / `background.webp`) ngay cạnh `index.html`, khuyến nghị 1920×1080. Game tự cắt phủ kín sân (cover) và vẽ sau mọi thứ. Chưa có file thì game dùng nền trời tạm.
2. **Sàn đấu**: bệ gỗ phối cảnh có viền vàng, huy hiệu dấu chân ở giữa, mặt trước ghi PAWS PAWS ARENA và hai cột cờ ở góc sau. Nhân vật đứng trên mặt sàn này.
3. Nhân vật, hiệu ứng, thanh máu/năng lượng.

## Ghi chú kỹ thuật

- Mô phỏng cố định 60 Hz (`src/game.js`) để lõi này dùng lại được cho 2P online authoritative sau này.
- Sprite lát 1 nhúng trong `src/assets.js` để mở `index.html` trực tiếp từ đĩa là chơi được và lần push đầu tiên chỉ gồm file text. Khi làm online/hosting sẽ tách asset thành file riêng.
- Checklist nghiệm thu lát 1: `docs/nghiem-thu-lat-1.md`.
- Lộ trình: `docs/ROADMAP.md`.

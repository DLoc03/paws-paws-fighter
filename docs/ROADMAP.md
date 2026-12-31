# Lộ trình Paws Paws Fighter

## Lát 1 — Lõi local (đang nghiệm thu)

- Sân đấu đơn giản, mèo OIA vs Shiba.
- Di chuyển / nhảy / cúi / đỡ, flip horizontal theo hướng đối thủ.
- Chiêu riêng từng nhân vật, thanh năng lượng, tuyệt chiêu khi đầy.
- Máu, thắng/thua, đánh lại.
- Chế độ Đánh máy (3 độ khó) và Luyện tập (hành vi đối thủ, khóa máu/năng lượng, hiện hitbox).

Mục tiêu của lát này là nghiệm thu **chuyển động và cảm giác đánh** với đúng hai nhân vật trước, rút kinh nghiệm rồi mới áp dụng cho nhân vật sau.

## Lát 2 — 2P online

- Cloudflare Worker + Durable Object trên tài khoản cá nhân (`workers.dev`), vào phòng bằng link.
- Server giữ trạng thái authoritative trên cùng lõi mô phỏng 60 Hz, client chỉ gửi input.
- Flip horizontal theo hướng đối thủ như local.

## Sau đó

- Thêm nhân vật meme mới theo bài học từ lát 1.
- Nhân vật ẩn mở bằng mã bí mật (mạnh nhất, để chơi khăm bạn bè) — chưa chốt mã, cách kích hoạt hay chỉ số.
- Âm thanh OIA thật thay cho tiếng tổng hợp tạm thời nếu có nguồn phù hợp.
- Cân bằng sát thương / năng lượng / độ khó CPU theo phản hồi chơi thử.

## Lưu ý phạm vi

- Meme/ảnh gốc có rủi ro bản quyền nếu mở công khai hoặc thương mại; phạm vi hiện tại là chơi kín với bạn bè. Không tự mở rộng phạm vi công khai/thương mại khi chưa chốt.

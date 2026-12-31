# Nghiệm thu lát 1 — Paws Paws Fighter

Cách mở: mở `index.html` trực tiếp, hoặc `python -m http.server 8080` (Windows) / `python3 -m http.server 8080` (Ubuntu) tại thư mục repo rồi vào `http://localhost:8080`.

| # | Thao tác | Kết quả mong đợi |
|---|---|---|
| 1 | Mở game | Menu hiện đủ 3 chế độ: Đánh máy, Luyện tập, 2P online (mờ, ghi "SẮP CÓ"). Chọn được nhân vật OIA hoặc Shiba, chọn độ khó. |
| 2 | Đánh máy, chọn OIA | Mèo OIA bên trái, Shiba máy bên phải; thanh máu/năng lượng và đồng hồ 99 hiện rõ. |
| 3 | A/D, W, S | Mèo di chuyển, nhảy kéo dài người, cúi ép bẹp. Chạy qua phía bên kia đối thủ thì mèo lật ngang quay mặt lại đối thủ. |
| 4 | J gần Shiba | Tát mèo: thân kéo dài, vệt đánh về phía đối thủ, Shiba mất 5 máu, văng ra, năng lượng hai bên tăng. |
| 5 | K gần Shiba | Húc đầu: lao tới, Shiba mất 10 máu, bị hất mạnh hơn đòn thường. |
| 6 | Giữ L khi máy đánh | Đỡ đòn dạng bánh mèo, chỉ mất 1 máu, hiện chữ "ĐỠ!". |
| 7 | Đánh đến khi năng lượng đầy rồi nhấn U | Mèo xoay vòng lăn về phía Shiba, chữ và tiếng "OIA" lặp liên tục, chạm là Shiba mất máu và văng; hết xoay mèo chóng mặt một nhịp. Chưa đầy năng lượng nhấn U thì không tung được. |
| 8 | Đánh máy, chọn Shiba | J vung gậy tầm rộng (6 máu), K bổ gậy (12 máu) hất đối thủ nảy lên. |
| 9 | Shiba đầy năng lượng, nhấn U | Biến hình cơ bắp vài giây, thân to hơn, đấm tầm rộng và mạnh hơn, đồng hồ cơ bắp đếm ngược; hết giờ xẹp lại. |
| 10 | Để máy đánh ở 3 độ khó | Máy tự tiến/lùi/nhảy/đỡ/đánh; độ khó càng cao phản ứng càng nhanh và đỡ càng giỏi; máy đủ năng lượng biết tung tuyệt chiêu. |
| 11 | Luyện tập | Đối thủ đứng yên mặc định; đổi sang "Đỡ đòn" hoặc "Đánh lại" có tác dụng ngay. Khóa máu giữ máu đầy; khóa đầy năng lượng cho thử tuyệt chiêu liên tục; hiện hitbox vẽ khung thân (xanh) và khung đánh (đỏ) đúng hướng mặt. |
| 12 | Đánh máy đến hết máu hoặc hết giờ | Hiện K.O./HẾT GIỜ, người thắng nhảy mừng, có nút Đánh lại và Về menu. |
| 13 | P, R, M | P tạm dừng/tiếp tục, R đánh lại trận, M tắt/bật tiếng. |

| 14 | Nhìn sàn đấu | Bệ gỗ phối cảnh viền vàng, huy hiệu dấu chân giữa sàn, mặt trước PAWS PAWS ARENA, hai cột cờ góc sau; chân nhân vật chạm mặt sàn, bóng đổ nằm trên sàn. |
| 15 | Đặt file `background.png` (1920×1080) cạnh `index.html` rồi tải lại trang | Ảnh thành lớp sau cùng phủ kín sân; sàn đấu, nhân vật và thanh máu vẫn nằm phía trước, không bị ảnh che. Bỏ file đi thì quay về nền trời tạm. |
| 16 | Nhìn kỹ mép nhân vật, nhất là Cheems | Mọi nhân vật có viền trắng đều kiểu sticker bao quanh; không còn vệt trắng dư loang lổ tách rời khỏi hình, kể cả khi xoay vòng, biến hình hay lật mặt. |
| 17 | Đứng sát đối thủ, spam J liên tục trong Luyện tập (đối thủ đứng yên) | Không khóa chết được: sát thương mỗi đòn giảm dần, hiện COMBO, đối thủ bị hất xa dần và người đánh bị đẩy lùi, cuối cùng đòn hụt vì hết tầm. Đối thủ đỡ (chọn "Đỡ đòn") thì chỉ mất 1 máu/đòn và người spam bị đẩy lùi rõ. |
| 18 | Nhảy (W) rồi nhấn J, nhảy lại rồi nhấn K | J là chiêu trên không lao nhẹ về phía đối thủ, K là chiêu lao xuống mạnh hơn, mỗi nhân vật một kiểu. Một lượt nhảy chỉ đánh được một lần, chạm sàn mới đánh tiếp. |
| 19 | Đánh mạnh (K) hoặc chuỗi dài cho đối thủ rơi chạm sàn | Đối thủ ngã nằm, sao quay quanh đầu, đánh tiếp không mất máu; nhấn A/D khi ngã thì lăn ra chỗ khác rồi dậy, dậy xong bất tử ngắn. |
| 20 | Cho Cheems biến hình rồi đi/nhảy/cúi/đỡ/đánh; so với dạng thường và mèo OIA | Dạng cơ bắp đổi hẳn tư thế: đứng gồng, đi dậm chân, đỡ ép bẹp có khiên, đấm lao người. Mèo OIA cũng đổi hình theo trạng thái (đi lắc, nhảy kéo dài, rơi ép bẹp, đỡ bánh mèo, ngã nằm) chứ không trượt như đồ chơi. |

Chưa có trong lát này (đúng phạm vi): 2P online, nhân vật ẩn Bạc Xỉu, nhân vật thứ ba, tiếng OIA thật (đang là tiếng tổng hợp tạm), background chính thức (tự kiếm và đặt file như mục 15).

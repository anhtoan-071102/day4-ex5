Bài tập 4.5 – So sánh UI Kit vs Custom UI

Mục tiêu: Hiểu khi nào chọn cái nào qua trải nghiệm thực tế.

Yêu cầu:

Lấy Sprint Dashboard từ bài 4.4 (Custom UI):
"""Yêu cầu từ bài 4.4:

jira:projectPage với 3 subpages: Overview, Burndown Chart, Issues

Routing với view.createHistory() + react-router-dom

Overview: Sprint name, start/end date, tổng số issues

Burndown Chart: Recharts LineChart với Ideal vs Actual (data mock OK)

Issues: Bảng HTML thuần hoặc TanStack Table — sort được theo Key

Tất cả navigation links trong sidebar hoạt động, F5 trang bất kỳ vẫn đúng

Checklist kiểm tra routing:

Click Overview trong sidebar → render OverviewPage

Click Burndown trong sidebar → render BurndownPage với chart

F5 khi đang ở /burndown → vẫn render BurndownPage (không về Overview)

Browser Back button → quay về trang trước đúng """
 
Rebuild bằng UI Kit (dùng BarChart/LineChart built-in thay Recharts)

So sánh thực tế: thời gian setup, dòng code, performance (thời gian load)

Viết nhận xét cá nhân: bao giờ chọn UI Kit, bao giờ chọn Custom UI


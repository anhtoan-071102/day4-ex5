# Bài 4.5 – Sprint Dashboard: UI Kit vs Custom UI

## Tổng quan

Bài này rebuild Sprint Dashboard từ bài 4.4 (Custom UI) sang **Forge UI Kit**, sau đó so sánh hai cách tiếp cận theo các tiêu chí thực tế: thời gian setup, số dòng code, và performance.

---

## Kiến trúc của ứng dụng

```
sprint-dashboard-uikit/
├── manifest.yml              # Khai báo module jira:projectPage
├── src/
│   ├── index.js              # Entry point backend (re-export resolver)
│   ├── resolvers/
│   │   └── index.js          # Resolver (không dùng vì data là mock)
│   └── frontend/
│       └── index.jsx         # Toàn bộ UI – 3 tabs trong một file
└── docs/
    └── guide.md              # File này
```

### Luồng hoạt động

```
Jira Project Page
       │
       ▼
manifest.yml (jira:projectPage module)
       │  render: native  ← quan trọng: "native" = dùng UI Kit
       ▼
src/frontend/index.jsx
       │
       ├── <Tabs>
       │     ├── Tab "Overview"       → <OverviewPage />
       │     ├── Tab "Burndown Chart" → <BurndownPage />
       │     └── Tab "Issues"         → <IssuesPage />
       │
       └── ForgeReconciler.render() ← điểm vào UI Kit
```

---

## Các khái niệm Forge cần biết

### 1. `render: native` trong manifest

```yaml
modules:
  jira:projectPage:
    - key: my-page
      resource: main
      render: native      # ← "native" = UI Kit
      # render: native    # ← "native" = UI Kit (Atlaskit components)
      # render: custom    # ← "custom" = Custom UI (React + bất kỳ lib)
```

Đây là điểm phân biệt quan trọng nhất. `render: native` báo cho Forge biết frontend của bạn dùng UI Kit (render phía server, sandbox an toàn).

### 2. `ForgeReconciler` thay vì `ReactDOM`

```jsx
// Web React thông thường:
import ReactDOM from 'react-dom/client';
ReactDOM.createRoot(document.getElementById('root')).render(<App />);

// Forge UI Kit:
import ForgeReconciler from '@forge/react';
ForgeReconciler.render(<App />);
```

Forge UI Kit không chạy trong browser DOM thật. `ForgeReconciler` là bridge giữa code React của bạn và rendering engine của Forge.

### 3. Chỉ được import components từ `@forge/react`

```jsx
// ❌ SAI – sẽ crash:
import { Button } from '@atlaskit/button';
import { LineChart } from 'recharts';
import <div>, <table>, <p>, etc.

// ✅ ĐÚNG:
import { Button, LineChart, DynamicTable, Tabs } from '@forge/react';
```

Lý do: Forge UI Kit chạy trong môi trường sandbox riêng, không có DOM browser. Chỉ các component của `@forge/react` được whitelist để render trong sandbox này.

### 4. Hooks vẫn import từ `react`

```jsx
import React, { useState, useEffect } from 'react';          // hooks: từ 'react'
import ForgeReconciler, { Text, Box } from '@forge/react';   // components: từ '@forge/react'
```

---

## Implementation: Các component chính

### Navigation – Tabs + `view.createHistory()` (thay react-router-dom)

Cả hai đều dùng `view.createHistory()` từ `@forge/bridge` — đây là API chính thức của Forge để tích hợp với URL của Forge page. Điểm khác biệt là Custom UI cần thêm `react-router-dom` làm layer routing, còn UI Kit tự quản lý state bằng `useState`.

**Custom UI (bài 4.4)** — `view.createHistory()` + react-router-dom:
```jsx
// history object từ Forge bridge truyền vào Router của react-router-dom
import { Router, Route, Switch } from 'react-router-dom';
import { view } from '@forge/bridge';

const [history, setHistory] = useState(null);
useEffect(() => {
  view.createHistory().then(setHistory);
}, []);

// react-router-dom lắng nghe history và render đúng Route tự động
if (!history) return null;
return (
  <Router history={history}>
    <Switch>
      <Route exact path="/"         component={OverviewPage} />
      <Route path="/burndown"       component={BurndownPage} />
      <Route path="/issues"         component={IssuesPage} />
    </Switch>
  </Router>
);
```

**UI Kit (bài 4.5)** — `view.createHistory()` + `Tabs` controlled mode:
```jsx
// Không có react-router-dom → tự map URL ↔ tab index bằng useState
import { view } from '@forge/bridge';
import { Tabs, TabList, Tab, TabPanel } from '@forge/react';

const TAB_PATHS  = ['/', '/burndown', '/issues'];
const PATH_TO_TAB = { '/': 0, '/burndown': 1, '/issues': 2 };

const [selectedTab, setSelectedTab] = useState(0);
const [history, setHistory]         = useState(null);

useEffect(() => {
  let unlisten;
  view.createHistory().then((hist) => {
    // F5: đọc pathname hiện tại → khôi phục đúng tab
    setSelectedTab(PATH_TO_TAB[hist.location.pathname] ?? 0);
    setHistory(hist);
    // Back/Forward: cập nhật tab theo URL mới
    unlisten = hist.listen((location) => {
      setSelectedTab(PATH_TO_TAB[location.pathname] ?? 0);
    });
  });
  return () => { if (unlisten) unlisten(); };
}, []);

const handleTabChange = (index) => {
  setSelectedTab(index);
  if (history) history.push(TAB_PATHS[index]); // cập nhật URL
};

// Tabs ở controlled mode: selected + onChange do App quản lý
<Tabs id="sprint-dashboard-tabs" selected={selectedTab} onChange={handleTabChange}>
  <TabList>
    <Tab>Overview</Tab>
    <Tab>Burndown Chart</Tab>
    <Tab>Issues</Tab>
  </TabList>
  <TabPanel><OverviewPage /></TabPanel>
  <TabPanel><BurndownPage /></TabPanel>
  <TabPanel><IssuesPage /></TabPanel>
</Tabs>
```

**Tại sao UI Kit không dùng react-router-dom?**
`react-router-dom` render các component HTML thuần (`<div>`, `<a>`) để xây dựng layout router — những thứ bị cấm trong Forge UI Kit sandbox. Vì vậy ta phải thay bằng cách dùng `Tabs` controlled mode + tự map URL ↔ tab index. Kết quả cuối cùng là tương đương: F5 giữ đúng tab, Back/Forward điều hướng trong app.

| Hành vi | Custom UI (react-router-dom) | UI Kit (Tabs controlled) |
|---------|------------------------------|--------------------------|
| F5      | ✅ giữ đúng route            | ✅ giữ đúng tab          |
| Back    | ✅ quay lại route trước      | ✅ quay lại tab trước    |
| Forward | ✅ tiến tới route tiếp       | ✅ tiến tới tab tiếp     |
| Deep link URL | ✅ share được URL     | ✅ share được URL        |

### Burndown Chart – LineChart (thay Recharts)

**Custom UI** cần cài thêm Recharts và config phức tạp:
```jsx
// Custom UI
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend } from 'recharts';
<LineChart data={idealData} width={600} height={300}>
  <Line dataKey="points" stroke="#0052CC" />
  <XAxis dataKey="day" />
  <YAxis />
  <Tooltip />
  <Legend />
</LineChart>
// + cần ghép 2 datasets lại thủ công để vẽ 2 đường
```

**UI Kit** dùng `LineChart` built-in với `colorAccessor` để tự tách thành nhiều đường:
```jsx
// UI Kit
import { LineChart } from '@forge/react';

// Dữ liệu: trộn chung Ideal và Actual vào một mảng
const data = [
  { day: 'Day 1', remainingPoints: 50, series: 'Ideal' },
  { day: 'Day 1', remainingPoints: 50, series: 'Actual' },
  // ...
];

<LineChart
  data={data}
  xAccessor="day"           // field nào làm trục X
  yAccessor="remainingPoints" // field nào làm trục Y
  colorAccessor="series"    // field nào để tách thành nhiều đường
  title="Sprint Burndown"
  height={380}
/>
```

`colorAccessor` là tính năng mạnh nhất: chart tự động tạo N đường tương ứng với N giá trị unique trong field đó. Không cần khai báo từng `<Line>` riêng lẻ.

### Issues Table – DynamicTable (thay TanStack Table)

**Custom UI** với TanStack Table cần config nhiều:
```jsx
// Custom UI
import { useReactTable, getCoreRowModel, getSortedRowModel } from '@tanstack/react-table';
const table = useReactTable({
  data: issues,
  columns,
  getCoreRowModel: getCoreRowModel(),
  getSortedRowModel: getSortedRowModel(),
  // ... nhiều config khác
});
// render bảng HTML thủ công
```

**UI Kit** với DynamicTable, sorting tích hợp sẵn:
```jsx
// UI Kit
import { DynamicTable } from '@forge/react';

const head = {
  cells: [
    { key: 'issueKey', content: 'Key',     isSortable: true },
    { key: 'summary',  content: 'Summary', isSortable: true },
    { key: 'status',   content: 'Status',  isSortable: true },
  ],
};

const rows = issues.map(issue => ({
  key: issue.key,
  cells: [
    { key: issue.key,     content: issue.key },
    { key: issue.summary, content: issue.summary },
    { key: issue.status,  content: <Lozenge>{issue.status}</Lozenge> },
  ],
}));

<DynamicTable
  head={head}
  rows={rows}
  defaultSortKey="issueKey"
  defaultSortOrder="ASC"
  rowsPerPage={10}        // tự động có pagination
/>
```

Lưu ý quan trọng: `cell.key` không phải là React key (dù cũng là string) – nó là **giá trị dùng để so sánh khi sort** cột đó. Ví dụ khi sort cột Status, Forge sẽ so sánh các `key` của cells trong cột status.

---

## So sánh thực tế: UI Kit vs Custom UI

### Thời gian setup

| Hạng mục                        | Custom UI (4.4)      | UI Kit (4.5)        |
|---------------------------------|----------------------|---------------------|
| Cài thêm thư viện               | recharts + @tanstack/react-table + react-router-dom | Không cần |
| Config chart                    | ~40 dòng (axes, tooltip, legend, ghép data) | ~10 dòng |
| Config bảng với sorting         | ~50 dòng (columns, hooks, render thủ công) | ~30 dòng |
| Setup routing (F5 + Back/Fwd)   | ~25 dòng (history, Router, Routes, Switch) | ~30 dòng (history + map thủ công URL↔tab) |
| **Ước tính thời gian code UI**  | **~4–5 giờ**         | **~2–3 giờ**        |

### Số dòng code (chỉ file frontend)

| Phần                  | Custom UI | UI Kit  | Chênh lệch |
|-----------------------|-----------|---------|------------|
| Imports               | ~15 dòng  | ~15 dòng| tương đương|
| Mock data             | ~40 dòng  | ~45 dòng| tương đương|
| OverviewPage          | ~35 dòng  | ~50 dòng| UI Kit nhiều hơn vì dùng Box/Stack thay div |
| BurndownPage          | ~60 dòng  | ~25 dòng| **UI Kit ít hơn ~60%** |
| IssuesPage            | ~80 dòng  | ~55 dòng| **UI Kit ít hơn ~30%** |
| Routing               | ~25 dòng  | ~30 dòng| Custom UI ít hơn (react-router-dom làm thay) |
| **Tổng**              | **~250**  | **~205**| **UI Kit ít hơn ~18%** |

### Performance (thời gian load)

| Tiêu chí                        | Custom UI          | UI Kit             |
|---------------------------------|--------------------|--------------------|
| Bundle size                     | Lớn hơn (Recharts ~300KB, TanStack ~50KB) | Nhỏ hơn (0KB thêm) |
| Thời gian render lần đầu        | Chậm hơn (~200-400ms thêm) | Nhanh hơn          |
| Render phía                     | Client-side        | Server-side (Forge render engine) |
| Isolation overhead              | iFrame             | Lightweight sandbox |

UI Kit nhanh hơn đáng kể vì không cần tải thêm thư viện third-party và render được thực hiện phía server của Atlassian, không phải trong iFrame của browser.

---

## Nhận xét cá nhân: Khi nào chọn cái nào?

### Chọn UI Kit khi:

1. **Dashboard nội bộ, admin tools, forms** – những thứ cần nhanh, consistent với Jira/Confluence design system, không cần UI độc đáo
2. **Team ít frontend experience** – UI Kit có guardrails rõ ràng, khó làm sai hơn
3. **Cần ship nhanh** – setup nhanh gấp đôi, ít config hơn
4. **Hiển thị data từ Jira** – DynamicTable, Lozenge, Badge là những component đã được thiết kế cho Jira data
5. **Performance là ưu tiên** – không tải thêm JS, render nhanh hơn
6. **App đơn giản đến trung bình** – CRUD, dashboard, settings pages

### Chọn Custom UI khi:

1. **UI đặc biệt** – animation phức tạp, drag-and-drop, canvas, interactive data viz
2. **Third-party integrations** – cần embed Google Maps, iframe từ service khác
3. **Rich text editing** – WYSIWYG editors (Slate.js, TipTap)
4. **Team có React expertise** – muốn dùng full power của React ecosystem
5. **Complex state management** – app phức tạp cần Redux, Zustand, React Query
6. **App lớn với nhiều trang và routing phức tạp** – nested routes, lazy loading, code splitting, guard routes (UI Kit chỉ hỗ trợ flat URL ↔ tab index, không có nested routing)

### Kết luận tổng hợp

> **Quy tắc đơn giản:** Luôn bắt đầu với UI Kit. Chỉ chuyển sang Custom UI khi gặp hard blocker từ UI Kit (component không tồn tại, tính năng không hỗ trợ).

UI Kit ngày càng mạnh hơn với mỗi phiên bản (LineChart, DynamicTable, InlineEdit... đều là additions gần đây). 80% use case của Forge apps có thể giải quyết tốt bằng UI Kit với ít effort hơn đáng kể.

---

## Checklist kiểm tra

- [ ] Tab "Overview" hiển thị sprint name, start/end date, progress bar, issue breakdown
- [ ] Tab "Burndown Chart" hiển thị LineChart với 2 đường Ideal và Actual
- [ ] Tab "Issues" hiển thị DynamicTable có thể sort theo mọi cột
- [ ] Sort mặc định theo cột Key, thứ tự ASC
- [ ] Lozenge hiển thị đúng màu cho Done (xanh), In Progress (xanh dương), To Do (xám)
- [ ] Pagination hoạt động (10 issues/trang)
- [ ] F5 khi đang ở Burndown Chart → vẫn render Burndown (không về Overview)
- [ ] F5 khi đang ở Issues → vẫn render Issues
- [ ] Browser Back → quay về tab trước đúng (không thoát khỏi trang)
- [ ] Browser Forward → tiến tới tab tiếp đúng
- [ ] `forge lint` không có lỗi

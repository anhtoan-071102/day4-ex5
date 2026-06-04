/**
 * Sprint Dashboard – UI Kit Version (Bài 4.5)
 *
 * Đây là bản rebuild của Sprint Dashboard từ bài 4.4 (Custom UI) sang Forge UI Kit.
 *
 * ĐIỂM KHÁC BIỆT SO VỚI CUSTOM UI (bài 4.4):
 * ─────────────────────────────────────────────
 * | Tính năng     | Custom UI (4.4)           | UI Kit (4.5)                  |
 * | Navigation    | react-router-dom           | Tabs component                |
 * | Chart         | Recharts LineChart         | @forge/react LineChart        |
 * | Table         | TanStack Table             | @forge/react DynamicTable     |
 * | Components    | HTML + any React lib       | ONLY @forge/react exports     |
 * | Routing       | view.createHistory() + react-router-dom | view.createHistory() + Tabs controlled |
 * ─────────────────────────────────────────────
 *
 * Tại sao UI Kit không dùng react-router-dom?
 * → react-router-dom render HTML elements (<div>, <a>...) bị cấm trong Forge sandbox.
 *   Thay vào đó, dùng Tabs controlled mode + tự map URL ↔ tab index bằng useState.
 *   Kết quả tương đương: F5 giữ đúng tab, Back/Forward điều hướng trong app.
 */

// React cốt lõi – import hooks từ 'react', KHÔNG import JSX components từ 'react'.
// Chỉ có ForgeReconciler và UI components mới lấy từ '@forge/react'.
import React, { useState, useEffect } from 'react';

// view.createHistory() tạo một history object (history v4) tích hợp với Forge page URL.
// Nhờ đó F5 phục hồi đúng tab và browser Back/Forward điều hướng trong app.
import { view } from '@forge/bridge';

import ForgeReconciler, {
  Badge,
  Box,
  DynamicTable,
  Heading,
  Inline,
  LineChart,
  Lozenge,
  ProgressBar,
  SectionMessage,
  Stack,
  Strong,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
} from '@forge/react';

// ─── Tab Routing ───────────────────────────────────────────────────────────────

/**
 * Ánh xạ giữa tab index và URL path trong Forge history.
 *
 * view.createHistory() trả về một history object (history v4) tích hợp với
 * URL của Forge page. Khi người dùng F5, Forge khôi phục đúng path → app
 * đọc path và set đúng tab. Khi back/forward, history.listen() fires → app
 * cập nhật tab tương ứng.
 */
const TAB_PATHS = ['/', '/burndown', '/issues'];

const PATH_TO_TAB = {
  '/':         0,
  '/burndown': 1,
  '/issues':   2,
};

// ─── Mock Data ──────────────────────────────────────────────────────────────────

/**
 * Thông tin sprint – trong thực tế lấy từ Jira REST API:
 * GET /rest/agile/1.0/sprint/{sprintId}
 */
const SPRINT = {
  name: 'Sprint 12 – Dashboard Features',
  startDate: '2026-05-26',
  endDate: '2026-06-06',
  totalIssues: 14,
  completedIssues: 8,
  inProgressIssues: 4,
  todoIssues: 2,
};

/**
 * Dữ liệu Burndown Chart – kết hợp cả hai đường Ideal và Actual thành một mảng.
 *
 * Cách LineChart của @forge/react xử lý multi-line:
 * - data: mảng các objects
 * - xAccessor: tên field dùng làm trục X
 * - yAccessor: tên field dùng làm trục Y
 * - colorAccessor: tên field để phân nhóm thành nhiều đường (mỗi giá trị unique = 1 line)
 *
 * Ví dụ: series = 'Ideal' → đường xanh; series = 'Actual' → đường cam
 */
const BURNDOWN_DATA = [
  // Đường Ideal: đường thẳng từ 50 → 0 trong 10 ngày (giảm đều 5 points/ngày)
  { day: 'Day 1',  remainingPoints: 50, series: 'Ideal' },
  { day: 'Day 2',  remainingPoints: 45, series: 'Ideal' },
  { day: 'Day 3',  remainingPoints: 40, series: 'Ideal' },
  { day: 'Day 4',  remainingPoints: 35, series: 'Ideal' },
  { day: 'Day 5',  remainingPoints: 30, series: 'Ideal' },
  { day: 'Day 6',  remainingPoints: 25, series: 'Ideal' },
  { day: 'Day 7',  remainingPoints: 20, series: 'Ideal' },
  { day: 'Day 8',  remainingPoints: 15, series: 'Ideal' },
  { day: 'Day 9',  remainingPoints: 10, series: 'Ideal' },
  { day: 'Day 10', remainingPoints: 0,  series: 'Ideal' },

  // Đường Actual: tiến độ thực tế của team (chậm hơn Ideal một chút)
  { day: 'Day 1',  remainingPoints: 50, series: 'Actual' },
  { day: 'Day 2',  remainingPoints: 47, series: 'Actual' },
  { day: 'Day 3',  remainingPoints: 43, series: 'Actual' },
  { day: 'Day 4',  remainingPoints: 38, series: 'Actual' },
  { day: 'Day 5',  remainingPoints: 32, series: 'Actual' },
  { day: 'Day 6',  remainingPoints: 28, series: 'Actual' },
  { day: 'Day 7',  remainingPoints: 22, series: 'Actual' },
  { day: 'Day 8',  remainingPoints: 19, series: 'Actual' },
];

/**
 * Danh sách issues trong sprint – trong thực tế lấy từ:
 * GET /rest/agile/1.0/sprint/{sprintId}/issue
 */
const ISSUES = [
  { key: 'DASH-101', summary: 'Setup project structure',             status: 'Done',        assignee: 'Alice' },
  { key: 'DASH-102', summary: 'Implement Overview tab',              status: 'Done',        assignee: 'Bob' },
  { key: 'DASH-103', summary: 'Build Burndown Chart component',      status: 'Done',        assignee: 'Alice' },
  { key: 'DASH-104', summary: 'Create Issues table',                 status: 'In Progress', assignee: 'Carol' },
  { key: 'DASH-105', summary: 'Add sorting to Issues table',         status: 'In Progress', assignee: 'Bob' },
  { key: 'DASH-106', summary: 'Write unit tests',                    status: 'To Do',       assignee: 'Dave' },
  { key: 'DASH-107', summary: 'Deploy to development environment',   status: 'Done',        assignee: 'Alice' },
  { key: 'DASH-108', summary: 'Performance audit',                   status: 'To Do',       assignee: 'Carol' },
  { key: 'DASH-109', summary: 'Fix routing edge cases',              status: 'Done',        assignee: 'Bob' },
  { key: 'DASH-110', summary: 'Documentation & guide',               status: 'In Progress', assignee: 'Dave' },
  { key: 'DASH-111', summary: 'UI review with designer',             status: 'Done',        assignee: 'Carol' },
  { key: 'DASH-112', summary: 'Accessibility audit',                 status: 'Done',        assignee: 'Alice' },
  { key: 'DASH-113', summary: 'Cross-browser testing',               status: 'Done',        assignee: 'Bob' },
  { key: 'DASH-114', summary: 'Release notes',                       status: 'To Do',       assignee: 'Dave' },
];

// ─── Helper Functions ──────────────────────────────────────────────────────────

/**
 * Ánh xạ status string → Lozenge appearance.
 * Lozenge của @forge/react hỗ trợ: 'default' | 'inprogress' | 'moved' | 'new' | 'removed' | 'success'
 */
function getStatusAppearance(status) {
  switch (status) {
    case 'Done':        return 'success';
    case 'In Progress': return 'inprogress';
    case 'To Do':       return 'default';
    default:            return 'default';
  }
}

/**
 * Tính số ngày còn lại đến ngày kết thúc sprint.
 * Trả về 0 nếu sprint đã kết thúc.
 */
function getDaysRemaining(endDateStr) {
  const diff = new Date(endDateStr) - new Date();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

// ─── Tab 1: Overview Page ──────────────────────────────────────────────────────

/**
 * OverviewPage – hiển thị thông tin tổng quan của sprint.
 *
 * Tương đương OverviewPage trong bản Custom UI, nhưng không dùng <div>, <p>, etc.
 * Tất cả layout đều dùng Box, Stack, Inline từ @forge/react.
 */
function OverviewPage() {
  const daysLeft = getDaysRemaining(SPRINT.endDate);
  // Tỷ lệ hoàn thành: completedIssues / totalIssues, dùng cho ProgressBar (0.0 → 1.0)
  const completionRatio = SPRINT.completedIssues / SPRINT.totalIssues;

  return (
    <Box padding="space.300">
      <Stack space="space.300">

        {/* Sprint name & period */}
        <Heading as="h2">{SPRINT.name}</Heading>

        <SectionMessage title="Sprint Period" appearance="information">
          <Stack space="space.100">
            <Text><Strong>Start:</Strong> {SPRINT.startDate}</Text>
            <Text><Strong>End:</Strong>   {SPRINT.endDate}</Text>
            <Text><Strong>Days remaining:</Strong> {daysLeft}</Text>
          </Stack>
        </SectionMessage>

        {/* Completion progress */}
        <Stack space="space.100">
          <Heading as="h3">Sprint Progress</Heading>
          <Text>
            {SPRINT.completedIssues} of {SPRINT.totalIssues} issues completed
            ({Math.round(completionRatio * 100)}%)
          </Text>
          {/*
            ProgressBar.value là số từ 0.0 đến 1.0.
            appearance='success' hiển thị màu xanh lá khi gần hoàn thành.
          */}
          <ProgressBar
            value={completionRatio}
            appearance={completionRatio >= 1 ? 'success' : 'default'}
            ariaLabel={`Sprint completion: ${Math.round(completionRatio * 100)}%`}
          />
        </Stack>

        {/* Issue breakdown */}
        <Stack space="space.150">
          <Heading as="h3">Issue Breakdown</Heading>

          <Inline space="space.200" alignBlock="center">
            <Text>Done:</Text>
            {/*
              Badge dùng để hiển thị con số.
              appearance='added' = màu xanh lá (positive).
              appearance='important' = màu đỏ.
              appearance='default' = màu xám trung tính.
            */}
            <Badge appearance="added">{SPRINT.completedIssues}</Badge>
          </Inline>

          <Inline space="space.200" alignBlock="center">
            <Text>In Progress:</Text>
            <Badge appearance="primary">{SPRINT.inProgressIssues}</Badge>
          </Inline>

          <Inline space="space.200" alignBlock="center">
            <Text>To Do:</Text>
            <Badge appearance="default">{SPRINT.todoIssues}</Badge>
          </Inline>

          <Inline space="space.200" alignBlock="center">
            <Text>Total:</Text>
            <Badge appearance="default">{SPRINT.totalIssues}</Badge>
          </Inline>
        </Stack>

      </Stack>
    </Box>
  );
}

// ─── Tab 2: Burndown Chart Page ────────────────────────────────────────────────

/**
 * BurndownPage – hiển thị biểu đồ burndown của sprint.
 *
 * Dùng LineChart từ @forge/react thay thế Recharts trong bản Custom UI.
 *
 * API của LineChart:
 *   data         – mảng dữ liệu (array of objects hoặc array of arrays)
 *   xAccessor    – tên field (hoặc index) cho trục X
 *   yAccessor    – tên field (hoặc index) cho trục Y
 *   colorAccessor – tên field để tách nhiều đường (mỗi giá trị unique = 1 line)
 *   title        – tiêu đề chart
 *   subtitle     – phụ đề chart
 *   height       – chiều cao chart tính bằng pixel (default: 400)
 */
function BurndownPage() {
  return (
    <Box padding="space.300">
      <Stack space="space.200">

        <Heading as="h2">Burndown Chart</Heading>

        <SectionMessage appearance="information" title="Cách đọc biểu đồ">
          <Text>
            Đường <Strong>Ideal</Strong> là tốc độ lý tưởng (giảm đều mỗi ngày).
            Đường <Strong>Actual</Strong> là tiến độ thực tế của team.
            Khi Actual nằm dưới Ideal → team đang đi trước kế hoạch.
          </Text>
        </SectionMessage>

        {/*
          LineChart tự động tạo legend và nhiều đường dựa vào colorAccessor.
          Ở đây colorAccessor="series" → có 2 giá trị 'Ideal' và 'Actual'
          → chart tự tạo 2 đường với 2 màu khác nhau.
        */}
        <LineChart
          title="Sprint 12 – Burndown Chart"
          subtitle="Story points remaining by sprint day"
          data={BURNDOWN_DATA}
          xAccessor="day"
          yAccessor="remainingPoints"
          colorAccessor="series"
          height={380}
          showBorder={true}
        />

      </Stack>
    </Box>
  );
}

// ─── Tab 3: Issues Page ────────────────────────────────────────────────────────

/**
 * IssuesPage – hiển thị danh sách issues trong sprint, có thể sort theo cột.
 *
 * Dùng DynamicTable từ @forge/react thay thế TanStack Table trong bản Custom UI.
 * Sorting được tích hợp sẵn – không cần viết logic sort thủ công.
 *
 * Cấu trúc DynamicTable:
 *   head.cells  – định nghĩa các cột; isSortable: true cho phép click để sort
 *   rows        – mảng rows; mỗi row có key (unique) và cells (nội dung từng ô)
 *   defaultSortKey   – key của cột được sort mặc định (phải khớp với head cell key)
 *   defaultSortOrder – 'ASC' hoặc 'DESC'
 */
function IssuesPage() {
  /**
   * Định nghĩa header của bảng.
   * - key: định danh cột, dùng để sort và làm React key
   * - isSortable: true → hiển thị mũi tên sort, click để sort theo cột này
   * - width: phần trăm chiều rộng cột
   */
  const tableHead = {
    cells: [
      { key: 'issueKey', content: 'Key',     isSortable: true, width: 12 },
      { key: 'summary',  content: 'Summary', isSortable: true, width: 48 },
      { key: 'status',   content: 'Status',  isSortable: true, width: 20 },
      { key: 'assignee', content: 'Assignee',isSortable: true, width: 20 },
    ],
  };

  /**
   * Map mỗi issue thành một row cho DynamicTable.
   *
   * Lưu ý:
   * - row.key:  unique key của row (dùng để React diff)
   * - cell.key: giá trị dùng để so sánh khi sort cột đó
   * - cell.content: nội dung hiển thị (có thể là string hoặc JSX @forge/react component)
   */
  const tableRows = ISSUES.map((issue) => ({
    key: issue.key, // unique row key
    cells: [
      {
        key: issue.key,
        content: issue.key,
      },
      {
        key: issue.summary,
        content: issue.summary,
      },
      {
        key: issue.status,
        // Lozenge hiển thị status với màu tương ứng
        // appearance: 'success' | 'inprogress' | 'default' | 'moved' | 'new' | 'removed'
        content: (
          <Lozenge appearance={getStatusAppearance(issue.status)}>
            {issue.status}
          </Lozenge>
        ),
      },
      {
        key: issue.assignee,
        content: issue.assignee,
      },
    ],
  }));

  return (
    <Box padding="space.300">
      <Stack space="space.200">

        <Heading as="h2">Sprint Issues</Heading>

        <Inline space="space.150" alignBlock="center">
          <Text>Total issues in sprint:</Text>
          <Badge appearance="default">{ISSUES.length}</Badge>
        </Inline>

        {/*
          DynamicTable với defaultSortKey="issueKey" → sort theo cột Key mặc định.
          Người dùng có thể click header bất kỳ để thay đổi sort.
          rowsPerPage: số issues hiển thị mỗi trang (tự động có pagination).
        */}
        <DynamicTable
          head={tableHead}
          rows={tableRows}
          defaultSortKey="issueKey"
          defaultSortOrder="ASC"
          rowsPerPage={10}
          caption="Sprint issues – click column headers to sort"
          isFixedSize
        />

      </Stack>
    </Box>
  );
}

// ─── Root App ──────────────────────────────────────────────────────────────────

/**
 * App component – root của toàn bộ Sprint Dashboard.
 *
 * Dùng view.createHistory() từ @forge/bridge để đồng bộ Tabs với Forge page URL:
 *
 *   F5 (refresh)       → hist.location.pathname → khôi phục đúng tab
 *   Click tab          → hist.push(path)         → cập nhật URL
 *   Browser Back       → hist.listen() fires      → tab quay lại tab trước
 *   Browser Forward    → hist.listen() fires      → tab tiến tới tab tiếp
 *
 * Tabs chạy ở "controlled mode": selected + onChange do App quản lý,
 * không dùng defaultSelected (uncontrolled) để có thể điều khiển từ ngoài.
 */
const App = () => {
  // Tab index đang active (0 = Overview, 1 = Burndown, 2 = Issues)
  const [selectedTab, setSelectedTab] = useState(0);

  // Lưu history object để có thể gọi hist.push() khi đổi tab
  const [history, setHistory] = useState(null);

  useEffect(() => {
    let unlisten = null;
    let mounted = true; // guard: tránh setState sau khi component unmount

    view.createHistory().then((hist) => {
      if (!mounted) return;

      // Đọc pathname hiện tại → khôi phục tab khi F5
      const currentPath = hist.location.pathname;
      const initialTab = PATH_TO_TAB[currentPath] ?? 0;
      setSelectedTab(initialTab);
      setHistory(hist);

      // Lắng nghe sự kiện Back/Forward của trình duyệt.
      // history v4: listen((location, action) => void) → trả về unlisten fn.
      unlisten = hist.listen((location) => {
        const tab = PATH_TO_TAB[location.pathname] ?? 0;
        setSelectedTab(tab);
      });
    });

    // Cleanup: huỷ listener khi component unmount
    return () => {
      mounted = false;
      if (unlisten) unlisten();
    };
  }, []); // chỉ chạy 1 lần khi mount

  /**
   * Xử lý khi user click tab.
   * onChange của Tabs nhận (index, analyticsEvent) – chỉ cần index.
   */
  const handleTabChange = (tabIndex) => {
    setSelectedTab(tabIndex);
    // Đẩy path mới vào history → URL thay đổi → F5 sẽ khôi phục đúng tab
    if (history) {
      history.push(TAB_PATHS[tabIndex]);
    }
  };

  return (
    /*
     * Tabs ở controlled mode:
     *   selected  = tab đang active, do useState quản lý
     *   onChange  = callback khi user click tab khác
     */
    <Tabs
      id="sprint-dashboard-tabs"
      selected={selectedTab}
      onChange={handleTabChange}
    >
      <TabList>
        <Tab>Overview</Tab>
        <Tab>Burndown Chart</Tab>
        <Tab>Issues</Tab>
      </TabList>

      <TabPanel><OverviewPage /></TabPanel>
      <TabPanel><BurndownPage /></TabPanel>
      <TabPanel><IssuesPage /></TabPanel>
    </Tabs>
  );
};

// ForgeReconciler.render() là điểm vào duy nhất của UI Kit app.
// Tương đương ReactDOM.render() trong React web thông thường.
ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

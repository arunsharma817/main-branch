// Menu for each role. Add a page here to show it in the sidebar.
const DASH = { title: null, items: [{ href: "/dashboard", label: "Dashboard" }] };

const MENUS = {
  ADMIN: [
    DASH,
    {
      title: "People and classes",
      items: [
        { href: "/dashboard/classes", label: "Classes" },
        { href: "/dashboard/students", label: "Students" },
        { href: "/dashboard/students/import", label: "Import students" },
        { href: "/dashboard/parents", label: "Parents" },
        { href: "/dashboard/designations", label: "Staff designations" },
      ],
    },
    {
      title: "Attendance",
      items: [
        { href: "/dashboard/attendance", label: "Attendance" },
        { href: "/dashboard/attendance/alerts", label: "Parent alerts" },
      ],
    },
    {
      title: "Fees",
      items: [
        { href: "/dashboard/fees", label: "Fees overview" },
        { href: "/dashboard/fees/students", label: "Student ledgers" },
        { href: "/dashboard/fees/defaulters", label: "Defaulters" },
        { href: "/dashboard/fees/receipts", label: "Receipts register" },
        { href: "/dashboard/fees/online", label: "Online payments" },
        { href: "/dashboard/fees/concessions", label: "Concessions" },
        { href: "/dashboard/fees/generate", label: "Generate fees" },
        { href: "/dashboard/fees/structures", label: "Fee structures" },
        { href: "/dashboard/fees/calendar", label: "Fee calendar" },
        { href: "/dashboard/fees/heads", label: "Fee heads" },
      ],
    },
  ],
  TEACHER: [DASH, { title: "Classroom", items: [{ href: "/dashboard/attendance", label: "Attendance" }] }],
  PARENT: [DASH, { title: "My family", items: [{ href: "/dashboard/children", label: "My children" }, { href: "/dashboard/my-fees", label: "Fees and payments" }] }],
  STUDENT: [DASH],
};

export const menuFor = (role) => MENUS[role] ?? [DASH];
export const ROLE_LABEL = { ADMIN: "Administrator", TEACHER: "Teacher", PARENT: "Parent", STUDENT: "Student" };

"use strict";

const STORAGE_KEY = "taskbuddy.tasks";
const THEME_KEY = "taskbuddy.theme";
const VALID_PRIORITIES = ["low", "medium", "high"];

const form = document.querySelector("#task-form");
const taskInput = document.querySelector("#task-input");
const priorityInput = document.querySelector("#task-priority");
const dueDateInput = document.querySelector("#task-due-date");
const searchInput = document.querySelector("#task-search");
const taskList = document.querySelector("#task-list");
const filterButtons = document.querySelectorAll("[data-filter]");
const navItems = document.querySelectorAll("[data-view]");
const dashboardView = document.querySelector("#dashboard-view");
const calendarView = document.querySelector("#calendar-view");
const settingsView = document.querySelector("#settings-view");
const breadcrumbCurrent = document.querySelector("#breadcrumb-current");
const calendarMonthLabel = document.querySelector("#calendar-month");
const calendarTaskSummary = document.querySelector("#calendar-task-summary");
const calendarGrid = document.querySelector("#calendar-grid");
const calendarDayTitle = document.querySelector("#calendar-day-title");
const calendarDayCount = document.querySelector("#calendar-day-count");
const calendarTaskList = document.querySelector("#calendar-task-list");
const totalCount = document.querySelector("#total-count");
const pendingCount = document.querySelector("#pending-count");
const completedCount = document.querySelector("#completed-count");
const taskTotalPill = document.querySelector("#task-total-pill");
const navTaskCount = document.querySelector("#nav-task-count");
const progressPercent = document.querySelector("#progress-percent");
const progressFill = document.querySelector("#progress-fill");
const progressBar = document.querySelector("#progress-bar");
const progressCaption = document.querySelector("#progress-caption");
const analyticsRange = document.querySelector("#analytics-range");
const weeklyChart = document.querySelector("#weekly-chart");
const weeklyTotal = document.querySelector("#weekly-total");
const bestDay = document.querySelector("#best-day");
const bestDayCaption = document.querySelector("#best-day-caption");
const storageMessage = document.querySelector("#storage-message");
const todayDate = document.querySelector("#today-date");
const topbarDate = document.querySelector("#topbar-date");
const themeToggle = document.querySelector("#theme-toggle");
const settingsThemeToggle = document.querySelector("#settings-theme-toggle");
const sidebar = document.querySelector("#sidebar");
const menuToggle = document.querySelector("#menu-toggle");
const drawerBackdrop = document.querySelector("#drawer-backdrop");
const mobileNavigationQuery = window.matchMedia("(max-width: 760px)");

let activeFilter = "all";
let activeView = "dashboard";
let isMobileDrawerViewport = mobileNavigationQuery.matches;
let tasks = loadTasks();
let selectedCalendarDate = toDateString(new Date());
const initialCalendarDate = new Date();
let calendarMonth = new Date(initialCalendarDate.getFullYear(), initialCalendarDate.getMonth(), 1);

setDrawerClosedState();
applyTheme(loadTheme());
setDateLabels();
render();

menuToggle.addEventListener("click", () => {
  if (sidebar.classList.contains("is-open")) closeDrawer(true);
  else openDrawer();
});

drawerBackdrop.addEventListener("click", () => closeDrawer(true));

mobileNavigationQuery.addEventListener("change", handleDrawerViewportChange);
window.addEventListener("resize", handleDrawerViewportChange);
window.addEventListener("storage", (event) => {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  tasks = loadTasks();
  render();
});

function handleDrawerViewportChange() {
  if (mobileNavigationQuery.matches === isMobileDrawerViewport) return;
  isMobileDrawerViewport = mobileNavigationQuery.matches;
  closeDrawer(false);
  setDrawerClosedState();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = taskInput.value.trim();

  if (!title) {
    taskInput.focus();
    return;
  }

  tasks.unshift({
    id: createTaskId(),
    title,
    completed: false,
    createdAt: new Date().toISOString(),
    priority: VALID_PRIORITIES.includes(priorityInput.value) ? priorityInput.value : "medium",
    dueDate: isDateString(dueDateInput.value) ? dueDateInput.value : "",
    completedAt: null,
  });

  form.reset();
  activeFilter = "all";
  activeView = "tasks";
  searchInput.value = "";
  syncControls();
  saveTasks();
  render();
  taskInput.focus();
});

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    activeView = "tasks";
    syncControls();
    render();
  });
});

navItems.forEach((item) => {
  item.addEventListener("click", (event) => {
    event.preventDefault();
    activeView = item.dataset.view;
    activeFilter = activeView === "completed" ? "completed" : "all";
    searchInput.value = "";
    syncControls();
    render();
    closeDrawer(true);
  });
});

searchInput.addEventListener("input", renderTasks);

taskList.addEventListener("click", (event) => {
  handleTaskAction(event);
});

calendarTaskList.addEventListener("click", (event) => {
  handleTaskAction(event);
});

function handleTaskAction(event) {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const actionButton = target.closest("button[data-action]");
  if (!actionButton) return;

  const taskItem = actionButton.closest("[data-task-id]");
  const task = tasks.find((item) => item.id === taskItem?.dataset.taskId);
  if (!task) return;

  if (actionButton.dataset.action === "toggle") {
    task.completed = !task.completed;
    task.completedAt = task.completed ? new Date().toISOString() : null;
  } else if (actionButton.dataset.action === "delete") {
    tasks = tasks.filter((item) => item.id !== task.id);
  } else {
    return;
  }

  saveTasks();
  render();
}

document.querySelector("#calendar-previous").addEventListener("click", () => {
  calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1);
  selectedCalendarDate = toDateString(calendarMonth);
  renderCalendar();
});

document.querySelector("#calendar-next").addEventListener("click", () => {
  calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1);
  selectedCalendarDate = toDateString(calendarMonth);
  renderCalendar();
});

document.querySelector("#calendar-today").addEventListener("click", () => {
  const today = new Date();
  calendarMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  selectedCalendarDate = toDateString(today);
  renderCalendar();
});

calendarGrid.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const dateButton = target.closest("button[data-calendar-date]");
  if (!dateButton) return;
  selectedCalendarDate = dateButton.dataset.calendarDate;
  const [year, month] = selectedCalendarDate.split("-").map(Number);
  calendarMonth = new Date(year, month - 1, 1);
  renderCalendar();
});

themeToggle.addEventListener("click", toggleTheme);
settingsThemeToggle.addEventListener("click", toggleTheme);

document.addEventListener("keydown", (event) => {
  if (sidebar.classList.contains("is-open")) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeDrawer(true);
      return;
    }

    if (event.key === "Tab") {
      trapDrawerFocus(event);
    }
  }

  if (event.key === "/" && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLTextAreaElement)) {
    event.preventDefault();
    searchInput.focus();
  }
  if (event.key === "Escape" && document.activeElement === searchInput) {
    searchInput.value = "";
    renderTasks();
    searchInput.blur();
  }
});

function setDrawerClosedState() {
  const mobile = mobileNavigationQuery.matches;
  sidebar.inert = mobile;
  if (mobile) sidebar.setAttribute("aria-hidden", "true");
  else sidebar.removeAttribute("aria-hidden");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open navigation menu");
  drawerBackdrop.hidden = true;
}

function openDrawer() {
  if (!mobileNavigationQuery.matches) return;

  sidebar.inert = false;
  sidebar.removeAttribute("aria-hidden");
  sidebar.classList.add("is-open");
  drawerBackdrop.hidden = false;
  requestAnimationFrame(() => drawerBackdrop.classList.add("is-visible"));
  menuToggle.setAttribute("aria-expanded", "true");
  menuToggle.setAttribute("aria-label", "Close navigation menu");

  const scrollPosition = window.scrollY;
  document.body.dataset.drawerScrollY = String(scrollPosition);
  document.body.style.position = "fixed";
  document.body.style.top = `-${scrollPosition}px`;
  document.body.style.width = "100%";
  document.body.classList.add("drawer-open");

  const activeNavigationItem = sidebar.querySelector(".nav-item.is-active");
  (activeNavigationItem || sidebar.querySelector(".brand")).focus();
}

function closeDrawer(restoreFocus) {
  const wasOpen = sidebar.classList.contains("is-open");
  sidebar.classList.remove("is-open");
  sidebar.inert = mobileNavigationQuery.matches;
  if (mobileNavigationQuery.matches) sidebar.setAttribute("aria-hidden", "true");
  else sidebar.removeAttribute("aria-hidden");
  drawerBackdrop.classList.remove("is-visible");
  drawerBackdrop.hidden = true;
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open navigation menu");

  if (document.body.classList.contains("drawer-open")) {
    const scrollPosition = Number(document.body.dataset.drawerScrollY) || 0;
    document.body.classList.remove("drawer-open");
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.width = "";
    delete document.body.dataset.drawerScrollY;
    window.scrollTo(0, scrollPosition);
  }

  if (wasOpen && restoreFocus && mobileNavigationQuery.matches) menuToggle.focus();
}

function trapDrawerFocus(event) {
  const focusableElements = Array.from(sidebar.querySelectorAll(
    'a[href]:not([tabindex="-1"]), button:not([disabled]):not([tabindex="-1"]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
  )).filter((element) => element.getClientRects().length > 0);

  if (focusableElements.length === 0) {
    event.preventDefault();
    sidebar.focus();
    return;
  }

  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];
  if (event.shiftKey && (document.activeElement === firstElement || !sidebar.contains(document.activeElement))) {
    event.preventDefault();
    lastElement.focus();
  } else if (!event.shiftKey && (document.activeElement === lastElement || !sidebar.contains(document.activeElement))) {
    event.preventDefault();
    firstElement.focus();
  }
}

function createTaskId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function loadTasks() {
  try {
    const savedTasks = localStorage.getItem(STORAGE_KEY);
    if (!savedTasks) return [];

    const parsedTasks = JSON.parse(savedTasks);
    if (!Array.isArray(parsedTasks)) {
      throw new Error("Saved tasks must be a list.");
    }

    return parsedTasks.filter((task) =>
      task &&
      typeof task.id === "string" &&
      typeof task.title === "string" &&
      typeof task.completed === "boolean" &&
      typeof task.createdAt === "string"
    ).map((task) => ({
      ...task,
      priority: VALID_PRIORITIES.includes(task.priority) ? task.priority : "medium",
      dueDate: isDateString(task.dueDate) ? task.dueDate : "",
      completedAt: task.completed && isValidTimestamp(task.completedAt) ? task.completedAt : null,
    }));
  } catch (error) {
    console.error("TaskBuddy could not load saved tasks:", error);
    storageMessage.textContent = "Your saved tasks could not be loaded. You can still add tasks in this session.";
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    storageMessage.textContent = "";
  } catch (error) {
    console.error("TaskBuddy could not save tasks:", error);
    storageMessage.textContent = "Changes could not be saved. Check your browser storage settings.";
  }
}

function loadTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch (error) {
    console.error("TaskBuddy could not load the saved appearance:", error);
    return "light";
  }
}

function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (error) {
    console.error("TaskBuddy could not save the appearance:", error);
    storageMessage.textContent = "Your appearance preference could not be saved. Check your browser storage settings.";
  }
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const nextTheme = theme === "dark" ? "light" : "dark";
  const label = `Switch to ${nextTheme} mode`;
  themeToggle.setAttribute("aria-label", label);
  themeToggle.setAttribute("title", label);
  settingsThemeToggle.textContent = label;
}

function toggleTheme() {
  const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(nextTheme);
  saveTheme(nextTheme);
}

function setDateLabels() {
  const now = new Date();
  const longDate = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(now);
  todayDate.textContent = longDate.toUpperCase();
  topbarDate.textContent = longDate;

  const hour = now.getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  document.querySelector("#welcome-title").innerHTML = `${greeting}, <span>let’s focus.</span>`;
}

function syncControls() {
  filterButtons.forEach((button) => {
    const isActive = button.dataset.filter === activeFilter;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });

  navItems.forEach((item) => {
    const isActive = item.dataset.view === activeView;
    item.classList.toggle("is-active", isActive);
    if (isActive) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });

  const labels = {
    dashboard: "Dashboard",
    tasks: "My Tasks",
    today: "Today",
    calendar: "Calendar",
    upcoming: "Upcoming",
    completed: "Completed",
    settings: "Settings",
  };
  breadcrumbCurrent.textContent = labels[activeView];
  dashboardView.hidden = activeView === "settings" || activeView === "calendar";
  calendarView.hidden = activeView !== "calendar";
  settingsView.hidden = activeView !== "settings";
}

function render() {
  syncControls();
  renderStats();
  renderAnalytics();
  renderTasks();
  renderCalendar();
}

function renderStats() {
  const completed = tasks.filter((task) => task.completed).length;
  const pending = tasks.length - completed;
  const progress = tasks.length === 0 ? 0 : Math.round((completed / tasks.length) * 100);

  totalCount.textContent = String(tasks.length);
  pendingCount.textContent = String(pending);
  completedCount.textContent = String(completed);
  taskTotalPill.textContent = String(tasks.length);
  navTaskCount.textContent = String(pending);
  progressPercent.textContent = `${progress}%`;
  progressFill.style.width = `${progress}%`;
  progressBar.setAttribute("aria-valuenow", String(progress));
  progressCaption.textContent = tasks.length === 0
    ? "Add a task to start tracking your rate"
    : progress === 100
      ? "You did it — everything is complete!"
      : `${completed} of ${tasks.length} ${tasks.length === 1 ? "task" : "tasks"} complete`;
}

function renderAnalytics() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - 6 + index);
    return { date, key: toDateString(date), count: 0 };
  });
  const daysByDate = new Map(days.map((day) => [day.key, day]));

  tasks.forEach((task) => {
    if (!task.completed || !isValidTimestamp(task.completedAt)) return;
    const completedDay = daysByDate.get(toDateString(new Date(task.completedAt)));
    if (completedDay) completedDay.count += 1;
  });

  const rangeFormatter = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
  const startDate = days[0].date;
  const startOptions = startDate.getFullYear() === today.getFullYear()
    ? { month: "short", day: "numeric" }
    : { month: "short", day: "numeric", year: "numeric" };
  analyticsRange.textContent = `${new Intl.DateTimeFormat(undefined, startOptions).format(startDate)} – ${rangeFormatter.format(today)}`;

  const weekTotal = days.reduce((sum, day) => sum + day.count, 0);
  const maximum = Math.max(...days.map((day) => day.count));
  const productiveDays = maximum > 0 ? days.filter((day) => day.count === maximum) : [];
  const dayFormatter = new Intl.DateTimeFormat(undefined, { weekday: "short" });
  const fullDateFormatter = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  weeklyChart.replaceChildren();
  weeklyChart.setAttribute(
    "aria-label",
    `Tasks completed each day in the last 7 days: ${days.map((day) => `${fullDateFormatter.format(day.date)}, ${day.count} ${day.count === 1 ? "task" : "tasks"}`).join("; ")}.`
  );

  days.forEach((day) => {
    const isBestDay = maximum > 0 && day.count === maximum;
    const dayColumn = document.createElement("div");
    dayColumn.className = `chart-day${isBestDay ? " is-best-day" : ""}`;
    dayColumn.setAttribute("aria-hidden", "true");

    const count = document.createElement("span");
    count.className = "chart-value";
    count.textContent = String(day.count);

    const track = document.createElement("span");
    track.className = "chart-track";
    const bar = document.createElement("span");
    bar.className = "chart-bar";
    bar.style.height = day.count === 0 ? "0%" : `${Math.max(8, (day.count / maximum) * 100)}%`;
    track.append(bar);

    const dayName = document.createElement("span");
    dayName.className = "chart-day-name";
    dayName.textContent = dayFormatter.format(day.date);

    const dayNumber = document.createElement("span");
    dayNumber.className = "chart-day-date";
    dayNumber.textContent = String(day.date.getDate());

    dayColumn.append(count, track, dayName, dayNumber);
    weeklyChart.append(dayColumn);
  });

  weeklyTotal.textContent = `${weekTotal} ${weekTotal === 1 ? "task" : "tasks"} completed in the last 7 days`;

  if (productiveDays.length === 0) {
    bestDay.textContent = "No tracked day yet";
    bestDayCaption.textContent = "New completions will build your weekly history.";
  } else if (productiveDays.length === 1) {
    bestDay.textContent = fullDateFormatter.format(productiveDays[0].date);
    bestDayCaption.textContent = `${maximum} ${maximum === 1 ? "task" : "tasks"} completed on your top day this week.`;
  } else {
    bestDay.textContent = `${productiveDays.length} days tied`;
    bestDayCaption.textContent = `${maximum} ${maximum === 1 ? "task" : "tasks"} completed on each top day.`;
  }
}

function renderTasks() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const today = toDateString(new Date());
  const visibleTasks = tasks.filter((task) => {
    if (activeFilter === "pending" && task.completed) return false;
    if (activeFilter === "completed" && !task.completed) return false;
    if (activeView === "today" && task.dueDate !== today) return false;
    if (activeView === "upcoming" && (task.completed || !task.dueDate || task.dueDate <= today)) return false;
    return !query || `${task.title} ${task.priority}`.toLocaleLowerCase().includes(query);
  });

  taskList.replaceChildren();

  if (visibleTasks.length === 0) {
    taskList.append(createEmptyState(query));
    return;
  }

  visibleTasks.forEach((task) => taskList.append(createTaskElement(task)));
}

function renderCalendar() {
  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();
  const monthTasks = tasks.filter((task) => task.dueDate && task.dueDate.startsWith(`${year}-${String(month + 1).padStart(2, "0")}-`));
  const tasksByDate = new Map();
  tasks.filter((task) => task.dueDate).forEach((task) => {
    const dayTasks = tasksByDate.get(task.dueDate) || [];
    dayTasks.push(task);
    tasksByDate.set(task.dueDate, dayTasks);
  });

  calendarMonthLabel.textContent = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
  }).format(calendarMonth);
  calendarTaskSummary.textContent = `${monthTasks.length} ${monthTasks.length === 1 ? "task" : "tasks"} this month`;
  calendarGrid.replaceChildren();

  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const today = toDateString(new Date());

  for (let index = 0; index < cellCount; index += 1) {
    const dayNumber = index - firstWeekday + 1;
    const date = new Date(year, month, dayNumber);
    const dateKey = toDateString(date);
    const dayTasks = tasksByDate.get(dateKey) || [];
    const isCurrentMonth = dayNumber > 0 && dayNumber <= daysInMonth;
    const dayButton = document.createElement("button");
    dayButton.className = "calendar-day";
    if (!isCurrentMonth) dayButton.classList.add("is-outside-month");
    if (dateKey === today) dayButton.classList.add("is-today");
    if (dateKey === selectedCalendarDate) dayButton.classList.add("is-selected");
    if (dayTasks.length) dayButton.classList.add("has-tasks");
    dayButton.type = "button";
    dayButton.dataset.calendarDate = dateKey;
    dayButton.setAttribute("aria-pressed", String(dateKey === selectedCalendarDate));
    dayButton.setAttribute(
      "aria-label",
      `${new Intl.DateTimeFormat(undefined, { dateStyle: "full" }).format(date)}${dayTasks.length ? `, ${dayTasks.length} ${dayTasks.length === 1 ? "task" : "tasks"}: ${dayTasks.map((task) => `${task.title}, ${task.priority} priority, ${task.completed ? "completed" : task.dueDate < today ? "overdue" : "pending"}`).join("; ")}` : ""}`
    );

    const dateNumber = document.createElement("span");
    dateNumber.className = "calendar-date-number";
    dateNumber.textContent = String(date.getDate());
    dayButton.append(dateNumber);

    if (dayTasks.length) {
      const previews = document.createElement("span");
      previews.className = "calendar-previews";
      dayTasks.slice(0, 2).forEach((task) => {
        const preview = document.createElement("span");
        const status = task.completed ? "completed" : task.dueDate < today ? "overdue" : "pending";
        preview.className = `calendar-task-preview priority-${task.priority} is-${status}`;

        const priorityDot = document.createElement("i");
        priorityDot.className = "calendar-priority-dot";
        priorityDot.setAttribute("aria-hidden", "true");
        const previewTitle = document.createElement("span");
        previewTitle.className = "calendar-preview-title";
        previewTitle.textContent = task.title;
        const priorityLabel = document.createElement("span");
        priorityLabel.className = "calendar-preview-priority";
        priorityLabel.textContent = task.priority === "medium" ? "Med" : `${task.priority[0].toUpperCase()}${task.priority.slice(1)}`;
        priorityLabel.title = `${priorityLabel.textContent} priority`;
        preview.append(priorityDot, previewTitle, priorityLabel);
        previews.append(preview);
      });

      if (dayTasks.length > 2) {
        const overflow = document.createElement("span");
        overflow.className = "calendar-overflow";
        overflow.textContent = `+${dayTasks.length - 2} more`;
        previews.append(overflow);
      }
      dayButton.append(previews);
    }

    calendarGrid.append(dayButton);
  }

  renderCalendarDay(tasksByDate.get(selectedCalendarDate) || [], today);
}

function renderCalendarDay(dayTasks, today) {
  const [year, month, day] = selectedCalendarDate.split("-").map(Number);
  const selectedDate = new Date(year, month - 1, day);
  calendarDayTitle.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(selectedDate);
  calendarDayCount.textContent = `${dayTasks.length} ${dayTasks.length === 1 ? "task" : "tasks"}`;
  calendarTaskList.replaceChildren();

  if (dayTasks.length === 0) {
    const emptyState = document.createElement("div");
    emptyState.className = "empty-state calendar-empty";
    const icon = document.createElement("span");
    icon.className = "empty-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "✦";
    const title = document.createElement("strong");
    title.textContent = "A little breathing room";
    const description = document.createElement("p");
    description.textContent = "No tasks are due on this day.";
    emptyState.append(icon, title, description);
    calendarTaskList.append(emptyState);
    return;
  }

  dayTasks.forEach((task) => calendarTaskList.append(createTaskElement(task, true)));
}

function createTaskElement(task, showCalendarStatus = false) {
  const item = document.createElement("article");
  item.className = `task-item${task.completed ? " is-completed" : ""}`;
  item.dataset.taskId = task.id;

  const toggleButton = document.createElement("button");
  toggleButton.className = "task-check";
  toggleButton.type = "button";
  toggleButton.dataset.action = "toggle";
  toggleButton.setAttribute("aria-label", task.completed ? "Mark task as pending" : "Mark task as completed");
  toggleButton.setAttribute("aria-pressed", String(task.completed));
  toggleButton.innerHTML = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3.5 8 3 3 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const content = document.createElement("div");
  content.className = "task-content";

  const title = document.createElement("span");
  title.className = "task-title";
  title.textContent = task.title;

  const meta = document.createElement("div");
  meta.className = "task-meta";
  const priority = document.createElement("span");
  priority.className = `priority-badge priority-${task.priority}`;
  priority.textContent = `${task.priority[0].toUpperCase()}${task.priority.slice(1)} priority`;
  meta.append(priority);

  if (task.dueDate) {
    const dueDate = document.createElement("span");
    dueDate.className = "task-date";
    const today = toDateString(new Date());
    if (!task.completed && task.dueDate < today) dueDate.classList.add("is-overdue");
    dueDate.textContent = `Due ${formatDate(task.dueDate)}`;
    meta.append(dueDate);
  } else {
    const addedDate = document.createElement("span");
    addedDate.className = "task-date";
    addedDate.textContent = `Added ${formatDate(task.createdAt)}`;
    meta.append(addedDate);
  }

  if (showCalendarStatus) {
    const status = document.createElement("span");
    const isOverdue = !task.completed && task.dueDate < toDateString(new Date());
    status.className = `calendar-status ${task.completed ? "is-completed" : isOverdue ? "is-overdue" : "is-pending"}`;
    status.textContent = task.completed ? "Completed" : isOverdue ? "Overdue" : "Pending";
    meta.append(status);
  }

  content.append(title, meta);

  const deleteButton = document.createElement("button");
  deleteButton.className = "delete-button";
  deleteButton.type = "button";
  deleteButton.dataset.action = "delete";
  deleteButton.setAttribute("aria-label", `Delete task: ${task.title}`);
  deleteButton.textContent = "×";

  item.append(toggleButton, content, deleteButton);
  return item;
}

function createEmptyState(query) {
  const emptyState = document.createElement("div");
  emptyState.className = "empty-state";

  const icon = document.createElement("span");
  icon.className = "empty-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = activeFilter === "completed" ? "✦" : "✳";

  const title = document.createElement("strong");
  const description = document.createElement("p");

  if (query) {
    title.textContent = "No matching tasks";
    description.textContent = "Try another search or clear the search field.";
  } else if (activeView === "today") {
    title.textContent = "Nothing due today";
    description.textContent = "Tasks with today’s due date will show up here.";
  } else if (activeView === "upcoming") {
    title.textContent = "Nothing coming up";
    description.textContent = "Add a future due date to see a task here.";
  } else if (activeFilter === "completed") {
    title.textContent = "No completed tasks yet";
    description.textContent = "Finished tasks will find a home here.";
  } else if (activeFilter === "pending") {
    title.textContent = "All caught up";
    description.textContent = "You have no pending tasks. Enjoy the breathing room.";
  } else {
    title.textContent = "Your list is a blank canvas";
    description.textContent = "Add your first task above and make today count.";
  }

  emptyState.append(icon, title, description);
  return emptyState;
}

function isDateString(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function isValidTimestamp(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function toDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value) {
  if (!isDateString(value)) return "just now";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(new Date(year, month - 1, day));
}
